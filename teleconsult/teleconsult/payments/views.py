import logging
import uuid

from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response

from accounts.patient_utils import get_or_create_patient_profil
from appointments.models import RendezVous

from .ligdicash import LigdiCashError, initier_paiement as ldc_initier, verifier_statut as ldc_verifier
from .models import Paiement
from .serializers import PaiementSerializer, InitierPaiementSerializer

logger = logging.getLogger(__name__)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initier_paiement(request):
    """Initier un paiement pour un RDV"""
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    serializer = InitierPaiementSerializer(data=request.data)
    if serializer.is_valid():
        paiement = serializer.save()
        rdv = paiement.rendez_vous
        if paiement.statut == 'EFFECTUE' or paiement.mode_paiement == 'GRATUIT':
            rdv.statut = 'CONFIRME'
            rdv.save(update_fields=['statut'])
        return Response({
            'message': 'Paiement initié avec succès.',
            'paiement': PaiementSerializer(paiement).data,
            'rdv_statut': rdv.statut,
        }, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def valider_paiement(request, pk):
    """Valider un paiement (Admin ou Responsable)"""
    if request.user.role not in ['ADMIN', 'RESPONSABLE']:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        paiement = Paiement.objects.get(pk=pk)
    except Paiement.DoesNotExist:
        return Response({'erreur': 'Paiement introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if paiement.statut == 'EFFECTUE':
        return Response({'erreur': 'Paiement déjà validé.'}, status=status.HTTP_400_BAD_REQUEST)

    paiement.statut = 'EFFECTUE'
    paiement.date_paiement = timezone.now()
    paiement.save()

    return Response({
        'message': 'Paiement validé.',
        'paiement': PaiementSerializer(paiement).data
    })


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def rembourser_paiement(request, pk):
    """Rembourser un paiement"""
    if request.user.role not in ['ADMIN', 'RESPONSABLE']:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        paiement = Paiement.objects.get(pk=pk)
    except Paiement.DoesNotExist:
        return Response({'erreur': 'Paiement introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if paiement.statut != 'EFFECTUE':
        return Response(
            {'erreur': 'Seul un paiement validé peut être remboursé.'},
            status=status.HTTP_400_BAD_REQUEST
        )
    paiement.statut = 'REMBOURSE'
    paiement.save()
    return Response({'message': 'Paiement remboursé.', 'paiement': PaiementSerializer(paiement).data})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_paiements(request):
    """Historique des paiements du patient connecté"""
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    from accounts.patient_utils import get_or_create_patient_profil

    patient = get_or_create_patient_profil(request.user)
    if not patient:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    paiements = Paiement.objects.filter(
        rendez_vous__patient=patient
    ).order_by('-date_paiement')
    return Response(PaiementSerializer(paiements, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def tous_paiements(request):
    """Paiements filtrés selon le rôle : ADMIN → tout, RESPONSABLE → son centre, PROFESSIONNEL → ses RDVs."""
    role = request.user.role

    if role == 'ADMIN':
        paiements = Paiement.objects.all().order_by('-date_creation')

    elif role == 'RESPONSABLE':
        try:
            from centres.models import CentreSante
            centre_ids = CentreSante.objects.filter(
                responsable=request.user
            ).values_list('id', flat=True)
            paiements = Paiement.objects.filter(
                rendez_vous__professionnel__centre_sante_id__in=centre_ids
            ).order_by('-date_creation')
        except Exception:
            paiements = Paiement.objects.none()

    elif role == 'PROFESSIONNEL':
        try:
            pro = request.user.profil_professionnel
            paiements = Paiement.objects.filter(
                rendez_vous__professionnel=pro
            ).order_by('-date_creation')
        except Exception:
            paiements = Paiement.objects.none()

    else:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    return Response(PaiementSerializer(paiements, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def detail_paiement(request, pk):
    """Détail d'un paiement"""
    try:
        paiement = Paiement.objects.get(pk=pk)
    except Paiement.DoesNotExist:
        return Response({'erreur': 'Paiement introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(PaiementSerializer(paiement).data)


# ── LIGDICASH ─────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initier_paiement_ligdicash(request):
    """
    Crée un paiement LigdiCash pour un RDV.
    Body: { rendez_vous: int, montant: int }
    Retourne: { redirect_url, paiement_id }
    """
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    rdv_id  = request.data.get('rendez_vous')
    montant = request.data.get('montant')

    if not rdv_id or not montant:
        return Response({'erreur': 'rendez_vous et montant sont requis.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        rdv = RendezVous.objects.select_related(
            'patient__utilisateur', 'professionnel__utilisateur'
        ).get(pk=rdv_id)
    except RendezVous.DoesNotExist:
        return Response({'erreur': 'RDV introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    # Vérifier que le RDV appartient à ce patient
    patient = get_or_create_patient_profil(request.user)
    if not patient or rdv.patient_id != patient.id:
        return Response({'erreur': 'Ce RDV ne vous appartient pas.'}, status=status.HTTP_403_FORBIDDEN)

    # Vérifier qu'il n'est pas déjà payé
    if Paiement.objects.filter(rendez_vous=rdv, statut='EFFECTUE').exists():
        return Response({'erreur': 'Ce rendez-vous est déjà payé.'}, status=status.HTTP_400_BAD_REQUEST)

    # Créer ou récupérer le paiement EN_ATTENTE
    paiement, created = Paiement.objects.get_or_create(
        rendez_vous=rdv,
        defaults={
            'montant':       montant,
            'mode_paiement': 'MOBILE_MONEY',
            'statut':        'EN_ATTENTE',
            'reference_transaction': f'KEN-{uuid.uuid4().hex[:10].upper()}',
        }
    )
    if not created and paiement.statut == 'ANNULE':
        # Réinitialiser si annulé précédemment
        paiement.statut = 'EN_ATTENTE'
        paiement.montant = montant
        paiement.reference_transaction = f'KEN-{uuid.uuid4().hex[:10].upper()}'
        paiement.save(update_fields=['statut', 'montant', 'reference_transaction'])

    # Appeler LigdiCash
    description = (
        f"RDV avec {rdv.professionnel.utilisateur.nom_complet} "
        f"le {rdv.date_rdv} à {str(rdv.heure_rdv)[:5]}"
    )
    try:
        result = ldc_initier(
            montant=montant,
            description=description,
            customer_email=request.user.email,
            paiement_id=paiement.id,
            request=request,
        )
    except LigdiCashError as e:
        logger.error("LigdiCash initiation error: %s", e)
        return Response({'erreur': str(e)}, status=status.HTTP_502_BAD_GATEWAY)
    except Exception as e:
        logger.exception("Erreur inattendue lors de l'initiation LigdiCash")
        return Response({'erreur': f'Erreur serveur : {e}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # Stocker le token LigdiCash dans reference_transaction (seulement si non vide)
    ldc_token = result.get('token') or ''
    if ldc_token:
        try:
            paiement.reference_transaction = ldc_token
            paiement.save(update_fields=['reference_transaction'])
        except Exception as e:
            logger.error("Impossible de sauvegarder le token LigdiCash: %s", e)

    return Response({
        'redirect_url': result['redirect_url'],
        'paiement_id':  paiement.id,
        'token':        result['token'],
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def verifier_paiement(request, pk):
    """
    Vérifie le statut d'un paiement auprès de LigdiCash.
    Permet au frontend de poller après la redirection.
    """
    try:
        paiement = Paiement.objects.select_related('rendez_vous').get(pk=pk)
    except Paiement.DoesNotExist:
        return Response({'erreur': 'Paiement introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    # Le paiement est déjà confirmé (via webhook) → retourner directement
    if paiement.statut == 'EFFECTUE':
        return Response({'statut': 'EFFECTUE', 'paiement': PaiementSerializer(paiement).data})

    # Interroger LigdiCash si on a un token
    token = paiement.reference_transaction
    if token and token.startswith('KEN-'):
        # Token interne (pas encore de token LigdiCash)
        return Response({'statut': paiement.statut, 'paiement': PaiementSerializer(paiement).data})

    if token:
        try:
            nouveau_statut = ldc_verifier(token)
            if nouveau_statut != paiement.statut:
                paiement.statut = nouveau_statut
                if nouveau_statut == 'EFFECTUE':
                    paiement.date_paiement = timezone.now()
                    paiement.rendez_vous.statut = 'CONFIRME'
                    paiement.rendez_vous.save(update_fields=['statut'])
                paiement.save(update_fields=['statut', 'date_paiement'])
        except LigdiCashError as e:
            logger.warning("Vérification LigdiCash échouée: %s", e)

    return Response({'statut': paiement.statut, 'paiement': PaiementSerializer(paiement).data})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def confirmer_paiement_professionnel(request, pk):
    """
    Permet à un professionnel/admin/responsable de confirmer manuellement un paiement
    quand LigdiCash a envoyé une confirmation directe (SMS/email) mais
    que l'API LigdiCash ne répond pas correctement.
    """
    if request.user.role not in ['ADMIN', 'RESPONSABLE', 'PROFESSIONNEL']:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        paiement = Paiement.objects.select_related(
            'rendez_vous__professionnel__utilisateur'
        ).get(pk=pk)
    except Paiement.DoesNotExist:
        return Response({'erreur': 'Paiement introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if paiement.statut == 'EFFECTUE':
        return Response({'statut': 'EFFECTUE', 'paiement': PaiementSerializer(paiement).data})

    paiement.statut = 'EFFECTUE'
    paiement.date_paiement = timezone.now()
    paiement.save(update_fields=['statut', 'date_paiement'])

    rdv = paiement.rendez_vous
    if rdv.statut != 'CONFIRME':
        rdv.statut = 'CONFIRME'
        rdv.save(update_fields=['statut'])

    logger.info("Paiement %s confirmé manuellement par %s.", paiement.id, request.user.email)
    return Response({'statut': 'EFFECTUE', 'paiement': PaiementSerializer(paiement).data})


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def callback_ligdicash(request):
    """
    Webhook LigdiCash — appelé par LigdiCash quand un paiement est confirmé.
    URL configurée dans notify_url lors de l'initiation.
    """
    data   = request.data
    # LigdiCash peut envoyer le token sous plusieurs noms
    token  = (data.get('token') or data.get('invoiceToken')
              or data.get('invoice_token') or data.get('transaction_id') or '')
    statut = str(data.get('status') or data.get('response_text') or '').lower()

    logger.info("LigdiCash callback reçu — token=%s status=%s", token, statut)

    if not token:
        return Response({'erreur': 'Token manquant.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        paiement = Paiement.objects.select_related('rendez_vous').get(
            reference_transaction=token
        )
    except Paiement.DoesNotExist:
        logger.warning("Callback LigdiCash: paiement introuvable pour token=%s", token)
        # Retourner 200 pour éviter les re-tentatives LigdiCash
        return Response({'message': 'Paiement non trouvé.'})

    if statut in ('success', 'completed', 'effectue', 'paid'):
        if paiement.statut != 'EFFECTUE':
            paiement.statut       = 'EFFECTUE'
            paiement.date_paiement = timezone.now()
            paiement.save(update_fields=['statut', 'date_paiement'])

            # Confirmer le RDV automatiquement
            rdv = paiement.rendez_vous
            if rdv.statut == 'EN_ATTENTE':
                rdv.statut = 'CONFIRME'
                rdv.save(update_fields=['statut'])

            logger.info("Paiement %s confirmé via webhook LigdiCash.", paiement.id)

    elif statut in ('cancel', 'cancelled', 'annule', 'failed'):
        paiement.statut = 'ANNULE'
        paiement.save(update_fields=['statut'])
        logger.info("Paiement %s annulé via webhook LigdiCash.", paiement.id)

    return Response({'message': 'OK'})