from datetime import date, datetime

from django.db.models import Q

from django.db import transaction
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import ProfessionnelSante
from accounts.patient_utils import get_or_create_patient_profil
from .creneau_services import (
    debut_semaine,
    fin_semaine,
    generer_creneaux_plage,
    chevauche,
    parse_time_str,
)
from .models import Creneau, RendezVous
from .serializers import (
    CreneauSerializer,
    MSG_CRENEAU_RESERVE,
    PlageCreneauxSerializer,
    RendezVousSerializer,
    RendezVousCreerSerializer,
)


# ── CRÉNEAUX ──────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_creneaux(request):
    """Liste des créneaux du professionnel (filtre semaine optionnel)."""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    qs = Creneau.objects.filter(
        professionnel=request.user.profil_professionnel
    )

    semaine = request.query_params.get('semaine')
    if semaine:
        try:
            ref = date.fromisoformat(semaine)
            debut = debut_semaine(ref)
            fin = fin_semaine(ref)
            qs = qs.filter(date_creneau__gte=debut, date_creneau__lte=fin)
        except ValueError:
            return Response({'erreur': 'Date de semaine invalide (AAAA-MM-JJ).'}, status=400)

    # Exclure les créneaux DISPONIBLE dont la date/heure est passée
    today    = date.today()
    now_time = datetime.now().time()
    qs = qs.filter(
        Q(statut__in=['RESERVE', 'BLOQUE']) |
        Q(statut='DISPONIBLE', date_creneau__gt=today) |
        Q(statut='DISPONIBLE', date_creneau=today, heure_debut__gt=now_time)
    )

    qs = qs.select_related(
        'professionnel__utilisateur'
    ).order_by('date_creneau', 'heure_debut')

    return Response(CreneauSerializer(qs, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def detail_creneau(request, pk):
    """Détail d'un créneau (avec infos patient si RESERVE)."""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        creneau = Creneau.objects.get(
            pk=pk, professionnel=request.user.profil_professionnel
        )
    except Creneau.DoesNotExist:
        return Response({'erreur': 'Créneau introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(CreneauSerializer(creneau).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def creneaux_disponibles(request, professionnel_id):
    """Créneaux DISPONIBLES uniquement (patients — prise de RDV)."""
    today    = date.today()
    now_time = datetime.now().time()
    creneaux = Creneau.objects.filter(
        professionnel_id=professionnel_id,
        statut='DISPONIBLE',
    ).filter(
        Q(date_creneau__gt=today) |
        Q(date_creneau=today, heure_debut__gt=now_time)
    ).order_by('date_creneau', 'heure_debut')
    return Response(CreneauSerializer(creneaux, many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def creer_plage_creneaux(request):
    """Génère plusieurs créneaux DISPONIBLES à partir d'une plage horaire."""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    serializer = PlageCreneauxSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    data = serializer.validated_data
    pro = request.user.profil_professionnel

    try:
        slots = generer_creneaux_plage(
            data['heure_debut'],
            data['heure_fin'],
            data['duree_minutes'],
            data.get('pause_minutes', 0),
        )
    except ValueError as e:
        return Response({'erreur': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    conflits = []
    a_creer = []
    for slot in slots:
        h_debut = parse_time_str(slot['heure_debut'])
        h_fin = parse_time_str(slot['heure_fin'])
        if chevauche(pro.id, data['date_creneau'], h_debut, h_fin):
            conflits.append(f"{slot['heure_debut']}-{slot['heure_fin']}")
        else:
            a_creer.append(slot)

    if not a_creer:
        return Response({
            'erreur': 'Tous les créneaux de cette plage chevauchent des créneaux existants.',
            'conflits': conflits,
        }, status=status.HTTP_400_BAD_REQUEST)

    crees = []
    with transaction.atomic():
        for slot in a_creer:
            c = Creneau.objects.create(
                professionnel=pro,
                date_creneau=data['date_creneau'],
                heure_debut=parse_time_str(slot['heure_debut']),
                heure_fin=parse_time_str(slot['heure_fin']),
                statut='DISPONIBLE',
                recurrence=data.get('recurrence', 'AUCUNE'),
                note=data.get('note', '') or '',
            )
            crees.append(c)

    return Response({
        'message': f'{len(crees)} créneau(x) créé(s).',
        'creneaux': CreneauSerializer(crees, many=True).data,
        'conflits_ignores': conflits,
        'apercu_total': len(slots),
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def creer_creneau(request):
    """Créer un créneau unique (professionnel)."""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    # Rejeter les dates passées
    date_str = request.data.get('date_creneau', '')
    try:
        d = date.fromisoformat(str(date_str))
        today = date.today()
        if d < today:
            return Response(
                {'erreur': 'Impossible de créer un créneau pour une date passée.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if d == today:
            heure_str = str(request.data.get('heure_debut', ''))[:5]
            if heure_str:
                h, m = map(int, heure_str.split(':'))
                from datetime import time as time_cls
                if time_cls(h, m) <= datetime.now().time():
                    return Response(
                        {'erreur': "L'heure de début est déjà passée pour aujourd'hui."},
                        status=status.HTTP_400_BAD_REQUEST
                    )
    except (ValueError, AttributeError):
        pass

    data = request.data.copy()
    data['professionnel'] = request.user.profil_professionnel.id
    if 'statut' not in data:
        data['statut'] = 'DISPONIBLE'
    serializer = CreneauSerializer(data=data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def modifier_creneau(request, pk):
    """
    PUT : bloquer / débloquer (statut) ou modifier note (DISPONIBLE/BLOQUE uniquement).
    DELETE : supprimer si DISPONIBLE ou BLOQUE.
    """
    try:
        creneau = Creneau.objects.get(
            pk=pk, professionnel=request.user.profil_professionnel
        )
    except (Creneau.DoesNotExist, ProfessionnelSante.DoesNotExist):
        return Response({'erreur': 'Créneau introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        if creneau.statut == 'RESERVE':
            return Response({'erreur': MSG_CRENEAU_RESERVE}, status=status.HTTP_400_BAD_REQUEST)
        creneau.delete()
        return Response({'message': 'Créneau supprimé.'}, status=status.HTTP_200_OK)

    if creneau.statut == 'RESERVE':
        return Response({'erreur': MSG_CRENEAU_RESERVE}, status=status.HTTP_400_BAD_REQUEST)

    nouveau_statut = request.data.get('statut')
    if nouveau_statut in ('BLOQUE', 'DISPONIBLE'):
        if creneau.statut == 'RESERVE':
            return Response({'erreur': MSG_CRENEAU_RESERVE}, status=status.HTTP_400_BAD_REQUEST)
        creneau.statut = nouveau_statut
        if 'note' in request.data:
            creneau.note = request.data.get('note') or ''
        creneau.save()
        return Response(CreneauSerializer(creneau).data)

    champs_horaires = {'date_creneau', 'heure_debut', 'heure_fin'}
    if champs_horaires & set(request.data.keys()):
        return Response({
            'erreur': 'Modification des horaires interdite pour ce statut. Supprimez et recréez le créneau.'
        }, status=status.HTTP_400_BAD_REQUEST)

    serializer = CreneauSerializer(creneau, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    erreur = serializer.errors
    if isinstance(erreur, dict) and 'erreur' not in erreur:
        flat = str(erreur)
        if 'réservé' in flat.lower():
            return Response({'erreur': MSG_CRENEAU_RESERVE}, status=status.HTTP_400_BAD_REQUEST)
    return Response(erreur, status=status.HTTP_400_BAD_REQUEST)


# ── RECHERCHE PROFESSIONNELS DISPONIBLES ─────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def professionnels_disponibles(request):
    """
    Professionnels ayant au moins un créneau DISPONIBLE pendant l'intervalle demandé.
    Query params : centre_id, date, heure_debut, heure_fin
    Retourne chaque professionnel avec son premier créneau disponible.
    """
    centre_id = request.query_params.get('centre_id')
    date_str = request.query_params.get('date')
    heure_debut_str = request.query_params.get('heure_debut')
    heure_fin_str = request.query_params.get('heure_fin')

    if not all([centre_id, date_str, heure_debut_str, heure_fin_str]):
        return Response(
            {'erreur': 'Paramètres requis : centre_id, date, heure_debut, heure_fin.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        date_rdv = date.fromisoformat(date_str)
        heure_debut = parse_time_str(heure_debut_str)
        heure_fin = parse_time_str(heure_fin_str)
    except (ValueError, TypeError):
        return Response({'erreur': 'Format invalide. Date : AAAA-MM-JJ, Heure : HH:MM.'}, status=400)

    if heure_debut >= heure_fin:
        return Response({'erreur': "L'heure de début doit être avant l'heure de fin."}, status=400)

    creneaux = (
        Creneau.objects.filter(
            statut='DISPONIBLE',
            date_creneau=date_rdv,
            heure_debut__gte=heure_debut,
            heure_fin__lte=heure_fin,
            professionnel__centre_sante_id=centre_id,
            professionnel__est_disponible=True,
        )
        .select_related('professionnel__utilisateur', 'professionnel__centre_sante')
        .order_by('professionnel_id', 'heure_debut')
    )

    pros_map = {}
    for creneau in creneaux:
        pro = creneau.professionnel
        if pro.id not in pros_map:
            u = pro.utilisateur
            pros_map[pro.id] = {
                'id': pro.id,
                'nom': u.nom,
                'prenom': u.prenom,
                'nom_complet': f"{u.prenom} {u.nom}",
                'type_professionnel': pro.type_professionnel,
                'specialite': pro.specialite or 'Généraliste',
                'tarif_consultation': str(pro.tarif_consultation),
                'creneau_id': creneau.id,
                'creneau_heure_debut': str(creneau.heure_debut)[:5],
                'creneau_heure_fin': str(creneau.heure_fin)[:5],
            }

    return Response(list(pros_map.values()))


# ── RENDEZ-VOUS ───────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_rendez_vous(request):
    """Liste des RDV selon le rôle de l'utilisateur."""
    user = request.user
    if user.role == 'PATIENT':
        patient = get_or_create_patient_profil(user)
        rdvs = RendezVous.objects.filter(
            patient=patient
        ).order_by('-date_creation') if patient else RendezVous.objects.none()
    elif user.role == 'PROFESSIONNEL':
        rdvs = RendezVous.objects.filter(
            professionnel=user.profil_professionnel
        ).order_by('-date_creation')
    elif user.role == 'RESPONSABLE':
        try:
            centre_id = user.profil_professionnel.centre_sante_id
            rdvs = RendezVous.objects.filter(
                professionnel__centre_sante_id=centre_id
            ).order_by('-date_creation')
        except Exception:
            rdvs = RendezVous.objects.none()
    else:
        rdvs = RendezVous.objects.all().order_by('-date_creation')
    return Response(RendezVousSerializer(rdvs, many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def prendre_rendez_vous(request):
    """Prise de RDV patient — RG8 : créneau DISPONIBLE → RESERVE."""
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Seul un patient peut prendre un RDV.'}, status=status.HTTP_403_FORBIDDEN)

    patient = get_or_create_patient_profil(request.user)
    if not patient:
        return Response(
            {'erreur': 'Seul un patient peut prendre un RDV.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = RendezVousCreerSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        rdv = serializer.save(patient=patient)

        if rdv.creneau_id:
            creneau = Creneau.objects.select_for_update().get(pk=rdv.creneau_id)
            if creneau.statut != 'DISPONIBLE':
                return Response(
                    {'erreur': "Ce créneau n'est plus disponible."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            creneau.statut = 'RESERVE'
            creneau.save(update_fields=['statut'])
            tarif = float(rdv.professionnel.tarif_consultation or 0)
            rdv.statut = 'CONFIRME' if tarif <= 0 else 'EN_ATTENTE'
            rdv.save(update_fields=['statut'])

    return Response(
        RendezVousSerializer(rdv).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def detail_rendez_vous(request, pk):
    """Détail d'un rendez-vous."""
    try:
        rdv = RendezVous.objects.get(pk=pk)
    except RendezVous.DoesNotExist:
        return Response({'erreur': 'RDV introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(RendezVousSerializer(rdv).data)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def changer_statut_rdv(request, pk):
    """Confirmer / Annuler / Terminer — annulation libère le créneau (DISPONIBLE)."""
    try:
        rdv = RendezVous.objects.get(pk=pk)
    except RendezVous.DoesNotExist:
        return Response({'erreur': 'RDV introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    nouveau_statut = request.data.get('statut')
    statuts_valides = ['CONFIRME', 'ANNULE', 'TERMINE', 'EN_ATTENTE']

    if nouveau_statut not in statuts_valides:
        return Response(
            {'erreur': f'Statut invalide. Valeurs possibles : {statuts_valides}'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        if nouveau_statut == 'ANNULE' and rdv.creneau_id:
            creneau = Creneau.objects.select_for_update().get(pk=rdv.creneau_id)
            creneau.statut = 'DISPONIBLE'
            creneau.save(update_fields=['statut'])

        if nouveau_statut == 'CONFIRME' and rdv.creneau_id:
            creneau = Creneau.objects.select_for_update().get(pk=rdv.creneau_id)
            if creneau.statut == 'DISPONIBLE':
                creneau.statut = 'RESERVE'
                creneau.save(update_fields=['statut'])

        rdv.statut = nouveau_statut
        rdv.save(update_fields=['statut'])

    return Response({
        'message': f'Statut mis à jour : {nouveau_statut}',
        'rdv': RendezVousSerializer(rdv).data,
    })
