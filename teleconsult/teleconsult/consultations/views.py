from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.utils import timezone
import uuid
import logging
from .models import Teleconsultation, Message
from .serializers import TeleconsultationSerializer, MessageSerializer
from .message_utils import (
    enregistrer_fichier_message,
    utilisateur_peut_acceder_tc,
    valider_fichier_message,
)
from appointments.models import RendezVous

logger = logging.getLogger(__name__)


# ── TÉLÉCONSULTATION ──────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def creer_teleconsultation(request, rdv_id):
    """Créer une session de téléconsultation pour un RDV"""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        rdv = RendezVous.objects.get(pk=rdv_id, type_rdv='TELECONSULTATION')
    except RendezVous.DoesNotExist:
        return Response({'erreur': 'RDV introuvable ou non téléconsultation.'}, status=status.HTTP_404_NOT_FOUND)

    if hasattr(rdv, 'teleconsultation'):
        return Response({'erreur': 'Une session existe déjà pour ce RDV.'}, status=status.HTTP_400_BAD_REQUEST)

    # Générer un lien de session unique (Jitsi)
    lien = f"https://meet.jit.si/keneya-{uuid.uuid4().hex[:16]}"

    teleconsult = Teleconsultation.objects.create(
        rendez_vous=rdv,
        lien_session=lien,
        statut='PLANIFIEE'
    )
    rdv.statut = 'CONFIRME'
    rdv.save()

    return Response(TeleconsultationSerializer(teleconsult, context={'request': request}).data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def teleconsultation_par_rdv(request, rdv_id):
    """Téléconsultation liée à un rendez-vous."""
    try:
        tc = Teleconsultation.objects.get(rendez_vous_id=rdv_id)
    except Teleconsultation.DoesNotExist:
        return Response({'erreur': 'Aucune téléconsultation pour ce RDV.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(TeleconsultationSerializer(tc, context={'request': request}).data)


def _utilisateur_est_participant_rdv(user, rdv):
    if user.role == 'PATIENT':
        return rdv.patient.utilisateur_id == user.id
    if user.role == 'PROFESSIONNEL':
        return rdv.professionnel.utilisateur_id == user.id
    return user.role == 'ADMIN'


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def rejoindre_teleconsultation(request, rdv_id):
    """
    Prépare ou récupère la session téléconsultation pour un RDV.
    Patient et professionnel du RDV peuvent appeler cet endpoint.
    """
    try:
        rdv = RendezVous.objects.select_related(
            'patient__utilisateur',
            'professionnel__utilisateur',
        ).get(pk=rdv_id, type_rdv='TELECONSULTATION')
    except RendezVous.DoesNotExist:
        return Response(
            {'erreur': 'RDV introuvable ou non téléconsultation.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    # Ensure the RDV has linked patient and professionnel objects
    if not getattr(rdv, 'patient', None) or not getattr(rdv, 'professionnel', None):
        return Response(
            {'erreur': 'RDV incomplet : patient ou professionnel manquant.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Verify that the requesting user is a participant of the RDV
    try:
        if not _utilisateur_est_participant_rdv(request.user, rdv):
            return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    except Exception as e:
        # Log unexpected attribute errors
        import traceback, os
        logger.exception('Erreur lors de la validation du participant RDV')
        # Write full traceback to a log file for later inspection
        from django.conf import settings
        error_path = os.path.join(settings.BASE_DIR, 'error_log.txt')
        with open(error_path, 'a', encoding='utf-8') as f:
            f.write('--- Participant validation error ---\n')
            f.write(traceback.format_exc())
            f.write('\n')
        return Response({'erreur': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    if rdv.statut == 'ANNULE':
        return Response({'erreur': 'Ce rendez-vous est annulé.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        tc = rdv.teleconsultation
    except Teleconsultation.DoesNotExist:
        lien = f"https://meet.jit.si/keneya-{uuid.uuid4().hex[:16]}"
        tc = Teleconsultation.objects.create(
            rendez_vous=rdv,
            lien_session=lien,
            statut='PLANIFIEE',
        )
        if rdv.statut == 'EN_ATTENTE':
            rdv.statut = 'CONFIRME'
            rdv.save(update_fields=['statut'])
            logger.debug(f'RendezVous {rdv.id} confirmé et téléconsultation créée ID {tc.id}')

    except Exception as e:
        # Log the unexpected error for debugging
        import traceback, os
        logger.exception('Erreur inattendue lors de rejoindre_teleconsultation')
        # Write full traceback to a log file for later inspection using BASE_DIR
        from django.conf import settings
        error_path = os.path.join(settings.BASE_DIR, 'error_log.txt')
        with open(error_path, 'a', encoding='utf-8') as f:
            f.write('--- rejoindre_teleconsultation error ---\n')
            f.write(traceback.format_exc())
            f.write('\n')
        return Response({'erreur': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    return Response({
        'message': 'Session prête.',
        'teleconsultation': TeleconsultationSerializer(tc, context={'request': request}).data,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def detail_teleconsultation(request, pk):
    """
    Détail d'une téléconsultation.
    E1 — Accès refusé si l'utilisateur n'est pas participant du RDV lié.
    """
    try:
        tc = Teleconsultation.objects.select_related(
            'rendez_vous__patient__utilisateur',
            'rendez_vous__professionnel__utilisateur',
        ).get(pk=pk)
    except Teleconsultation.DoesNotExist:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    # E1 — Vérifier que l'acteur est bien associé à ce RDV
    if not utilisateur_peut_acceder_tc(request.user, tc):
        return Response(
            {'erreur': 'Accès refusé. Vous n\'êtes pas participant de cette consultation.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    # Étape 2 — La consultation doit exister et ne pas être annulée
    if tc.statut == 'ANNULEE':
        return Response(
            {'erreur': 'Cette téléconsultation a été annulée.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response(TeleconsultationSerializer(tc, context={'request': request}).data)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def demarrer_teleconsultation(request, pk):
    """Démarrer la session"""
    try:
        tc = Teleconsultation.objects.get(pk=pk)
    except Teleconsultation.DoesNotExist:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    tc.statut = 'EN_COURS'
    tc.date_debut = timezone.now()
    tc.save()

    tc.rendez_vous.statut = 'CONFIRME'
    tc.rendez_vous.save()

    return Response({
        'message': 'Session démarrée.',
        'teleconsultation': TeleconsultationSerializer(tc, context={'request': request}).data
    })


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def terminer_teleconsultation(request, pk):
    """Terminer la session et calculer la durée"""
    try:
        tc = Teleconsultation.objects.get(pk=pk)
    except Teleconsultation.DoesNotExist:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    tc.statut = 'TERMINEE'
    tc.date_fin = timezone.now()
    compte_rendu = request.data.get('compte_rendu')
    if compte_rendu:
        tc.compte_rendu = compte_rendu

    if tc.date_debut:
        delta = tc.date_fin - tc.date_debut
        tc.duree_minutes = int(delta.total_seconds() / 60)

    tc.save()

    tc.rendez_vous.statut = 'TERMINE'
    tc.rendez_vous.save()

    return Response({
        'message': f'Session terminée. Durée : {tc.duree_minutes} minutes.',
        'teleconsultation': TeleconsultationSerializer(tc, context={'request': request}).data
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_teleconsultations(request):
    """Liste des téléconsultations de l'utilisateur connecté"""
    user = request.user
    if user.role == 'PATIENT':
        tcs = Teleconsultation.objects.filter(
            rendez_vous__patient=user.profil_patient
        ).order_by('-rendez_vous__date_creation')
    elif user.role == 'PROFESSIONNEL':
        tcs = Teleconsultation.objects.filter(
            rendez_vous__professionnel=user.profil_professionnel
        ).order_by('-rendez_vous__date_creation')
    else:
        tcs = Teleconsultation.objects.all().order_by('-rendez_vous__date_creation')
    return Response(TeleconsultationSerializer(tcs, many=True, context={'request': request}).data)


# ── ENREGISTREMENT VIDÉO ─────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def servir_video(request, pk):
    """Sert le fichier vidéo d'une téléconsultation (authentifié)."""
    try:
        tc = Teleconsultation.objects.get(pk=pk)
    except Teleconsultation.DoesNotExist:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if not utilisateur_peut_acceder_tc(request.user, tc):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    if not tc.video_enregistrement:
        return Response({'erreur': 'Aucun enregistrement vidéo.'}, status=status.HTTP_404_NOT_FOUND)

    from django.http import FileResponse
    f = tc.video_enregistrement.open('rb')
    response = FileResponse(f, content_type='video/webm')
    response['Content-Disposition'] = f'inline; filename="consultation-{pk}.webm"'
    response['Accept-Ranges'] = 'bytes'
    return response


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_video(request, pk):
    """Sauvegarde l'enregistrement vidéo d'une téléconsultation (professionnel uniquement)."""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        tc = Teleconsultation.objects.get(pk=pk)
    except Teleconsultation.DoesNotExist:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if not utilisateur_peut_acceder_tc(request.user, tc):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    fichier = request.FILES.get('video')
    if not fichier:
        return Response({'erreur': 'Aucun fichier vidéo reçu.'}, status=status.HTTP_400_BAD_REQUEST)

    if tc.video_enregistrement:
        tc.video_enregistrement.delete(save=False)

    tc.video_enregistrement = fichier
    tc.save(update_fields=['video_enregistrement'])

    return Response({
        'message': 'Enregistrement sauvegardé.',
        'video_url': request.build_absolute_uri(tc.video_enregistrement.url),
    }, status=status.HTTP_201_CREATED)


# ── MESSAGES ──────────────────────────────────────────────────────────────────

def _get_teleconsultation_ou_404(tc_id):
    try:
        return Teleconsultation.objects.select_related(
            'rendez_vous__patient__utilisateur',
            'rendez_vous__professionnel__utilisateur',
        ).get(pk=tc_id)
    except Teleconsultation.DoesNotExist:
        return None


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def liste_messages(request, tc_id):
    """Liste des messages d'une téléconsultation"""
    tc = _get_teleconsultation_ou_404(tc_id)
    if not tc:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    if not utilisateur_peut_acceder_tc(request.user, tc):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    messages = Message.objects.filter(
        teleconsultation_id=tc_id
    ).select_related('expediteur').order_by('date_envoi')
    return Response(
        MessageSerializer(messages, many=True, context={'request': request}).data
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def envoyer_message(request, tc_id):
    """Envoyer un message texte, audio ou vidéo dans une téléconsultation."""
    tc = _get_teleconsultation_ou_404(tc_id)
    if not tc:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    if not utilisateur_peut_acceder_tc(request.user, tc):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    if tc.statut not in ['PLANIFIEE', 'EN_ATTENTE', 'EN_COURS']:
        return Response({'erreur': 'Session terminée.'}, status=status.HTTP_400_BAD_REQUEST)

    type_message = (request.data.get('type_message') or 'TEXTE').upper()
    if type_message not in ('TEXTE', 'AUDIO', 'VIDEO'):
        return Response(
            {'erreur': 'type_message invalide (TEXTE, AUDIO, VIDEO).'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    contenu = (request.data.get('contenu') or '').strip()
    fichier = request.FILES.get('fichier')
    chemin_fichier = None

    if type_message == 'TEXTE':
        if not contenu:
            return Response(
                {'erreur': 'Le contenu du message est obligatoire.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        erreur_fichier = valider_fichier_message(type_message, fichier)
        if erreur_fichier:
            return Response({'erreur': erreur_fichier}, status=status.HTTP_400_BAD_REQUEST)
        chemin_fichier = enregistrer_fichier_message(fichier, tc_id)
        if not contenu:
            contenu = 'Message audio' if type_message == 'AUDIO' else 'Message vidéo'

    message = Message.objects.create(
        teleconsultation=tc,
        expediteur=request.user,
        type_message=type_message,
        contenu=contenu,
        fichier=chemin_fichier,
    )
    return Response(
        MessageSerializer(message, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def marquer_lu(request, tc_id):
    """Marquer tous les messages comme lus"""
    tc = _get_teleconsultation_ou_404(tc_id)
    if not tc:
        return Response({'erreur': 'Téléconsultation introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    if not utilisateur_peut_acceder_tc(request.user, tc):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    Message.objects.filter(
        teleconsultation_id=tc_id,
        lu=False
    ).exclude(expediteur=request.user).update(lu=True)
    return Response({'message': 'Messages marqués comme lus.'})
