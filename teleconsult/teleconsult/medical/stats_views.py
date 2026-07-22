"""Vues statistiques épidémiologiques — accessible ADMIN et RESPONSABLE."""
from datetime import date, timedelta

from django.db.models import Count, Q
from django.db.models.functions import TruncMonth, TruncWeek
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import Patient
from appointments.models import RendezVous
from centres.models import CentreSante

from .models import AntecedentMedical, Diagnostic
from .serializers import DiagnosticSerializer
from .utils import get_or_create_dossier

MALADIES_CHRONIQUES = {
    'HYPERTENSION': 'Hypertension artérielle',
    'DIABETE':      'Diabète',
    'TUBERCULOSE':  'Tuberculose',
    'ANEMIE':       'Anémie',
    'MALNUTRITION': 'Malnutrition',
    'IST':          'Infection sexuellement transmissible (IST)',
}


def _auto_antecedent(patient, maladie):
    """Crée automatiquement un antécédent pour les maladies chroniques si absent."""
    label = MALADIES_CHRONIQUES.get(maladie)
    if not label:
        return
    try:
        dossier = get_or_create_dossier(patient)
        if not dossier.antecedents_list.filter(description=label).exists():
            AntecedentMedical.objects.create(dossier_medical=dossier, description=label)
    except Exception:
        pass


def _check_admin_or_responsable(user):
    return user.role in ('ADMIN', 'RESPONSABLE')


def _parse_dates(request):
    """Retourne (date_debut, date_fin) depuis les query params, défaut = année courante."""
    today = date.today()
    try:
        date_debut = date.fromisoformat(request.query_params.get('date_debut', ''))
    except ValueError:
        date_debut = today.replace(day=1, month=1)
    try:
        date_fin = date.fromisoformat(request.query_params.get('date_fin', ''))
    except ValueError:
        date_fin = today
    return date_debut, date_fin


def _filtres_geo(request):
    """Retourne (secteur, ville, pays) depuis les query params."""
    return (
        request.query_params.get('secteur', '').strip(),
        request.query_params.get('ville', '').strip(),
        request.query_params.get('pays', '').strip(),
    )


def _appliquer_geo(qs, secteur, ville, pays):
    """Applique les filtres géographiques à un queryset de Diagnostic."""
    if secteur:
        qs = qs.filter(rendez_vous__patient__secteur__iexact=secteur)
    if ville:
        qs = qs.filter(rendez_vous__patient__ville__iexact=ville)
    if pays:
        qs = qs.filter(rendez_vous__patient__utilisateur__pays__iexact=pays)
    return qs


# ── DIAGNOSTIC CRUD ───────────────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def diagnostics_rdv(request, rdv_id):
    """GET: liste des diagnostics d'un RDV. POST: ajouter un diagnostic (professionnel)."""
    try:
        rdv = RendezVous.objects.select_related(
            'professionnel__utilisateur', 'patient__utilisateur'
        ).get(pk=rdv_id)
    except RendezVous.DoesNotExist:
        return Response({'erreur': 'RDV introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        if request.user.role not in ('PROFESSIONNEL', 'ADMIN', 'RESPONSABLE'):
            # Le patient peut aussi voir ses propres diagnostics
            if request.user.role == 'PATIENT':
                try:
                    if rdv.patient.utilisateur_id != request.user.id:
                        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
                except Exception:
                    return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
        diags = Diagnostic.objects.filter(rendez_vous=rdv).select_related('professionnel__utilisateur')
        return Response(DiagnosticSerializer(diags, many=True).data)

    # POST — seul le professionnel du RDV peut créer un diagnostic
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Seul un professionnel peut saisir un diagnostic.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        pro = request.user.profil_professionnel
    except Exception:
        return Response({'erreur': 'Profil professionnel introuvable.'}, status=status.HTTP_400_BAD_REQUEST)

    if rdv.professionnel_id != pro.id:
        return Response({'erreur': 'Ce RDV ne vous appartient pas.'}, status=status.HTTP_403_FORBIDDEN)

    serializer = DiagnosticSerializer(data=request.data)
    if serializer.is_valid():
        diagnostic = serializer.save(rendez_vous=rdv, professionnel=pro)
        _auto_antecedent(rdv.patient, diagnostic.maladie)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def supprimer_diagnostic(request, pk):
    """Supprimer un diagnostic (professionnel auteur uniquement)."""
    try:
        diag = Diagnostic.objects.select_related('professionnel__utilisateur').get(pk=pk)
    except Diagnostic.DoesNotExist:
        return Response({'erreur': 'Diagnostic introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if request.user.role != 'PROFESSIONNEL' or diag.professionnel.utilisateur_id != request.user.id:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    diag.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


# ── STATISTIQUES ──────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stats_top_maladies(request):
    """Top maladies sur une période, filtrables par secteur/ville/pays."""
    if not _check_admin_or_responsable(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    date_debut, date_fin = _parse_dates(request)
    secteur, ville, pays = _filtres_geo(request)

    qs = Diagnostic.objects.filter(date_diagnostic__range=[date_debut, date_fin])
    qs = _appliquer_geo(qs, secteur, ville, pays)

    if request.user.role == 'RESPONSABLE' and request.query_params.get('vue_globale') != '1':
        try:
            centre_ids = CentreSante.objects.filter(responsable=request.user).values_list('id', flat=True)
            qs = qs.filter(professionnel__centre_sante_id__in=centre_ids)
        except Exception:
            pass

    data = (
        qs.values('maladie')
          .annotate(count=Count('id'))
          .order_by('-count')
    )

    labels = dict(Diagnostic.MALADIES)
    result = [
        {'maladie': row['maladie'], 'label': labels.get(row['maladie'], row['maladie']), 'count': row['count']}
        for row in data
    ]
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stats_evolution(request):
    """Évolution temporelle du nombre de diagnostics par mois."""
    if not _check_admin_or_responsable(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    date_debut, date_fin = _parse_dates(request)
    maladie = request.query_params.get('maladie', '').strip()
    secteur, ville, pays = _filtres_geo(request)

    qs = Diagnostic.objects.filter(date_diagnostic__range=[date_debut, date_fin])
    if maladie:
        qs = qs.filter(maladie=maladie)
    qs = _appliquer_geo(qs, secteur, ville, pays)

    if request.user.role == 'RESPONSABLE' and request.query_params.get('vue_globale') != '1':
        try:
            centre_ids = CentreSante.objects.filter(responsable=request.user).values_list('id', flat=True)
            qs = qs.filter(professionnel__centre_sante_id__in=centre_ids)
        except Exception:
            pass

    data = (
        qs.annotate(mois=TruncMonth('date_diagnostic'))
          .values('mois')
          .annotate(count=Count('id'))
          .order_by('mois')
    )

    result = [
        {'periode': row['mois'].strftime('%Y-%m'), 'count': row['count']}
        for row in data if row['mois']
    ]
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stats_par_secteur(request):
    """
    Concentration des maladies groupée par zone géographique.
    grouper=secteur (défaut) | ville | pays
    Filtrables par secteur, ville, pays, maladie.
    """
    if not _check_admin_or_responsable(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    date_debut, date_fin = _parse_dates(request)
    maladie = request.query_params.get('maladie', '').strip()
    grouper = request.query_params.get('grouper', 'secteur').strip()  # secteur | ville | pays
    secteur, ville, pays = _filtres_geo(request)

    qs = Diagnostic.objects.filter(date_diagnostic__range=[date_debut, date_fin])
    if maladie:
        qs = qs.filter(maladie=maladie)
    qs = _appliquer_geo(qs, secteur, ville, pays)

    if request.user.role == 'RESPONSABLE' and request.query_params.get('vue_globale') != '1':
        try:
            centre_ids = CentreSante.objects.filter(responsable=request.user).values_list('id', flat=True)
            qs = qs.filter(professionnel__centre_sante_id__in=centre_ids)
        except Exception:
            pass

    # Champ de groupement selon le paramètre
    CHAMP_GEO = {
        'secteur': 'rendez_vous__patient__secteur',
        'ville':   'rendez_vous__patient__ville',
        'pays':    'rendez_vous__patient__utilisateur__pays',
    }
    champ = CHAMP_GEO.get(grouper, 'rendez_vous__patient__secteur')

    data = (
        qs.values(champ, 'maladie')
          .annotate(count=Count('id'))
          .order_by('-count')
    )

    labels = dict(Diagnostic.MALADIES)
    result = [
        {
            'secteur': row[champ] or 'Non renseigné',   # clé toujours "secteur" pour le frontend
            'maladie': row['maladie'],
            'label':   labels.get(row['maladie'], row['maladie']),
            'count':   row['count'],
        }
        for row in data
    ]
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stats_consultations_par_centre(request):
    """Nombre de RDV terminés groupé par centre et type de RDV."""
    if not _check_admin_or_responsable(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    date_debut, date_fin = _parse_dates(request)

    qs = RendezVous.objects.filter(
        date_rdv__range=[date_debut, date_fin],
        statut='TERMINE',
    ).select_related('professionnel__centre_sante')

    if request.user.role == 'RESPONSABLE' and request.query_params.get('vue_globale') != '1':
        try:
            centre_ids = CentreSante.objects.filter(responsable=request.user).values_list('id', flat=True)
            qs = qs.filter(professionnel__centre_sante_id__in=centre_ids)
        except Exception:
            pass

    data = (
        qs.values('professionnel__centre_sante__nom', 'type_rdv')
          .annotate(count=Count('id'))
          .order_by('professionnel__centre_sante__nom', 'type_rdv')
    )

    # Pivot: {centre: {PRESENTIEL: n, TELECONSULTATION: n, total: n}}
    pivot = {}
    for row in data:
        centre = row['professionnel__centre_sante__nom'] or 'Sans centre'
        if centre not in pivot:
            pivot[centre] = {'centre': centre, 'PRESENTIEL': 0, 'TELECONSULTATION': 0, 'total': 0}
        type_rdv = row['type_rdv']
        if type_rdv in ('PRESENTIEL', 'TELECONSULTATION'):
            pivot[centre][type_rdv] = row['count']
        pivot[centre]['total'] += row['count']

    return Response(sorted(pivot.values(), key=lambda x: -x['total']))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stats_filtres(request):
    """Options de filtres disponibles (secteurs, villes, pays, maladies)."""
    if not _check_admin_or_responsable(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    secteurs = (
        Patient.objects.exclude(secteur__isnull=True).exclude(secteur='')
        .values_list('secteur', flat=True).distinct().order_by('secteur')
    )
    villes = (
        Patient.objects.exclude(ville__isnull=True).exclude(ville='')
        .values_list('ville', flat=True).distinct().order_by('ville')
    )
    # Pour le Burkina Faso le pays est souvent le même, mais on l'expose quand même
    from accounts.models import Utilisateur
    pays_list = (
        Utilisateur.objects.filter(role='PATIENT')
        .exclude(pays__isnull=True).exclude(pays='')
        .values_list('pays', flat=True).distinct().order_by('pays')
    )

    return Response({
        'secteurs': list(secteurs),
        'villes':   list(villes),
        'pays':     list(pays_list),
        'maladies': [{'value': k, 'label': v} for k, v in Diagnostic.MALADIES],
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stats_resume(request):
    """Chiffres clés : total diagnostics, total consultations, maladie dominante, zone la plus touchée."""
    if not _check_admin_or_responsable(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    date_debut, date_fin = _parse_dates(request)
    secteur, ville, pays = _filtres_geo(request)

    diag_qs = Diagnostic.objects.filter(date_diagnostic__range=[date_debut, date_fin])
    diag_qs = _appliquer_geo(diag_qs, secteur, ville, pays)

    rdv_qs = RendezVous.objects.filter(date_rdv__range=[date_debut, date_fin], statut='TERMINE')
    if ville:
        rdv_qs = rdv_qs.filter(patient__ville__iexact=ville)
    if secteur:
        rdv_qs = rdv_qs.filter(patient__secteur__iexact=secteur)

    if request.user.role == 'RESPONSABLE' and request.query_params.get('vue_globale') != '1':
        try:
            centre_ids = CentreSante.objects.filter(responsable=request.user).values_list('id', flat=True)
            diag_qs = diag_qs.filter(professionnel__centre_sante_id__in=centre_ids)
            rdv_qs  = rdv_qs.filter(professionnel__centre_sante_id__in=centre_ids)
        except Exception:
            pass

    total_diagnostics   = diag_qs.count()
    total_consultations = rdv_qs.count()

    top_maladie = diag_qs.values('maladie').annotate(c=Count('id')).order_by('-c').first()

    # Zone la plus touchée : ville si filtre secteur absent, sinon secteur
    if not ville:
        top_zone = (
            diag_qs.exclude(rendez_vous__patient__ville__isnull=True)
                   .exclude(rendez_vous__patient__ville='')
                   .values('rendez_vous__patient__ville')
                   .annotate(c=Count('id')).order_by('-c').first()
        )
        zone_label = top_zone['rendez_vous__patient__ville'] if top_zone else '—'
    else:
        top_zone = (
            diag_qs.exclude(rendez_vous__patient__secteur__isnull=True)
                   .exclude(rendez_vous__patient__secteur='')
                   .values('rendez_vous__patient__secteur')
                   .annotate(c=Count('id')).order_by('-c').first()
        )
        zone_label = top_zone['rendez_vous__patient__secteur'] if top_zone else '—'

    labels = dict(Diagnostic.MALADIES)
    return Response({
        'total_diagnostics':   total_diagnostics,
        'total_consultations': total_consultations,
        'maladie_dominante':   labels.get(top_maladie['maladie'], '') if top_maladie else '—',
        'secteur_top':         zone_label,
    })
