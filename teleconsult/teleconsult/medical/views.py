from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import Patient
from accounts.patient_utils import get_or_create_patient_profil
from appointments.models import RendezVous
from appointments.serializers import RendezVousSerializer

from .models import Allergie, AntecedentMedical, DossierMedical, EtatSante, Prescription
from .serializers import (
    AllergieSerializer,
    AntecedentMedicalSerializer,
    ConstanteVitaleSerializer,
    DossierMedicalSerializer,
    DossierMedicalUpdateSerializer,
    EtatSanteCreateSerializer,
    EtatSanteSerializer,
    PrescriptionSerializer,
)
from .utils import (
    dernier_rdv_pro_patient,
    get_or_create_dossier,
    queryset_etats_sante,
    utilisateur_peut_voir_dossier,
)


def _dossier_response(dossier):
    return Response(DossierMedicalSerializer(dossier).data)


# ── DOSSIER MÉDICAL ───────────────────────────────────────────────────────────

@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def mon_dossier(request):
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    patient = get_or_create_patient_profil(request.user)
    if not patient:
        return Response(
            {'erreur': 'Profil patient introuvable.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    dossier = get_or_create_dossier(patient)

    if request.method == 'GET':
        return _dossier_response(dossier)

    serializer = DossierMedicalUpdateSerializer(
        dossier, data=request.data, partial=True
    )
    if serializer.is_valid():
        serializer.save()
        return _dossier_response(dossier)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dossier_patient(request, patient_id):
    # RG: ADMIN/RESPONSABLE n'accèdent PAS aux dossiers
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = Patient.objects.select_related('utilisateur').get(pk=patient_id)
    except Patient.DoesNotExist:
        return Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    dossier = get_or_create_dossier(patient)
    return _dossier_response(dossier)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def contexte_patient(request, patient_id):
    """Infos patient + historique RDV pour la page dossier médecin."""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = Patient.objects.select_related('utilisateur').get(pk=patient_id)
    except Patient.DoesNotExist:
        return Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    u = patient.utilisateur
    pro = request.user.profil_professionnel
    rdvs = RendezVous.objects.filter(
        professionnel=pro, patient=patient
    ).exclude(statut='ANNULE').order_by('-date_creation')[:5]
    dernier = rdvs.first()

    return Response({
        'patient': {
            'id': patient.id,
            'nom_complet': u.nom_complet,
            'prenom': u.prenom,
            'nom': u.nom,
            'email': u.email,
            'telephone': u.telephone,
            'date_naissance': patient.date_naissance,
            'sexe': patient.sexe,
            'ville': patient.ville,
            'secteur': patient.secteur,
            'contact_urgence': patient.contact_urgence,
            'tel_urgence': patient.tel_urgence,
            'groupe_sanguin': getattr(
                get_or_create_dossier(patient), 'groupe_sanguin', None
            ),
        },
        'dernier_rdv': RendezVousSerializer(dernier).data if dernier else None,
        'dernier_rdv_id': dernier.id if dernier else None,
        'historique_rdvs': RendezVousSerializer(rdvs, many=True).data,
    })


# ── CONSTANTES VITALES ────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ajouter_constante(request, patient_id):
    # Patient: uniquement son dossier ; Pro: uniquement ses patients ; Admin/Responsable: refus
    if request.user.role not in ('PATIENT', 'PROFESSIONNEL'):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        return Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    dossier = get_or_create_dossier(patient)
    data = request.data.copy()

    if request.user.role == 'PROFESSIONNEL':
        rdv = dernier_rdv_pro_patient(
            request.user.profil_professionnel, patient_id
        )
        if rdv and not data.get('rendez_vous'):
            data['rendez_vous'] = rdv.id

    serializer = ConstanteVitaleSerializer(data=data)
    if serializer.is_valid():
        serializer.save(dossier_medical=dossier)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def historique_constantes(request, patient_id):
    if request.user.role not in ('PATIENT', 'PROFESSIONNEL'):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        return Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    dossier = get_or_create_dossier(patient)
    constantes = dossier.constantes.select_related(
        'rendez_vous__professionnel__utilisateur'
    ).order_by('-date_mesure')
    return Response(ConstanteVitaleSerializer(constantes, many=True).data)


# ── PRESCRIPTIONS ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_prescriptions(request):
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    patient = get_or_create_patient_profil(request.user)
    if not patient:
        return Response([])

    try:
        prescriptions = patient.dossier_medical.prescriptions.order_by(
            '-date_prescription'
        )
    except DossierMedical.DoesNotExist:
        return Response([])

    return Response(PrescriptionSerializer(prescriptions, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def prescriptions_patient(request, patient_id):
    """Prescriptions d'un patient (professionnel uniquement)."""
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        return Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    dossier = get_or_create_dossier(patient)
    try:
        prescriptions = dossier.prescriptions.select_related(
            'professionnel__utilisateur'
        ).order_by('-date_prescription')
    except Exception:
        prescriptions = []
    return Response(PrescriptionSerializer(prescriptions, many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ajouter_prescription(request, patient_id):
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        return Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    dossier = get_or_create_dossier(patient)
    pro = request.user.profil_professionnel
    data = request.data.copy()

    rdv_id = data.get('rendez_vous')
    if not rdv_id:
        rdv = dernier_rdv_pro_patient(pro, patient_id)
        if not rdv:
            return Response(
                {'erreur': 'Aucun rendez-vous trouvé avec ce patient.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        data['rendez_vous'] = rdv.id

    serializer = PrescriptionSerializer(data=data)
    if serializer.is_valid():
        serializer.save(dossier_medical=dossier, professionnel=pro)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ── ÉTAT DE SANTÉ (CU11) ──────────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def etats_sante(request):
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    patient = get_or_create_patient_profil(request.user)
    if not patient:
        return Response({'erreur': 'Profil patient introuvable.'}, status=status.HTTP_400_BAD_REQUEST)

    dossier = get_or_create_dossier(patient)

    if request.method == 'GET':
        try:
            etats = queryset_etats_sante(dossier)
            return Response(EtatSanteSerializer(etats, many=True).data)
        except Exception:
            return Response([])

    serializer = EtatSanteCreateSerializer(
        data=request.data, context={'dossier': dossier}
    )
    if serializer.is_valid():
        try:
            etat = serializer.save(dossier_medical=dossier)
            etat = queryset_etats_sante(dossier).filter(pk=etat.pk).first() or etat
            return Response(EtatSanteSerializer(etat).data, status=status.HTTP_201_CREATED)
        except Exception:
            return Response(
                {
                    'erreur': (
                        'Table etat_sante absente ou colonne prescription_id manquante. '
                        'Exécutez schema_patches.sql.'
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def etats_sante_patient(request, patient_id):
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    dossier = get_or_create_dossier(Patient.objects.get(pk=patient_id))
    try:
        etats = queryset_etats_sante(dossier)
        return Response(EtatSanteSerializer(etats, many=True).data)
    except Exception:
        return Response([])


# ── ALLERGIES ─────────────────────────────────────────────────────────────────

def _get_dossier_for_user(request, patient_id):
    """Retourne (dossier, erreur) — PATIENT ou PROFESSIONNEL (allergies)."""
    if request.user.role not in ('PATIENT', 'PROFESSIONNEL'):
        return None, Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return None, Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        patient = Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        return None, Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return get_or_create_dossier(patient), None


def _get_dossier_for_pro(request, patient_id):
    """Retourne (dossier, erreur) — réservé aux professionnels de santé uniquement."""
    if request.user.role != 'PROFESSIONNEL':
        return None, Response({'erreur': 'Seul un professionnel peut modifier les antécédents.'}, status=status.HTTP_403_FORBIDDEN)
    if not utilisateur_peut_voir_dossier(request.user, patient_id):
        return None, Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        patient = Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        return None, Response({'erreur': 'Patient introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return get_or_create_dossier(patient), None


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ajouter_allergie(request, patient_id):
    dossier, err = _get_dossier_for_user(request, patient_id)
    if err:
        return err
    serializer = AllergieSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save(dossier_medical=dossier)
        return Response(AllergieSerializer(dossier.allergies_list.all(), many=True).data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def supprimer_allergie(request, patient_id, pk):
    dossier, err = _get_dossier_for_user(request, patient_id)
    if err:
        return err
    try:
        allergie = dossier.allergies_list.get(pk=pk)
    except Allergie.DoesNotExist:
        return Response({'erreur': 'Allergie introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    allergie.delete()
    return Response(AllergieSerializer(dossier.allergies_list.all(), many=True).data)


# ── ANTÉCÉDENTS MÉDICAUX ──────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ajouter_antecedent(request, patient_id):
    dossier, err = _get_dossier_for_pro(request, patient_id)
    if err:
        return err
    serializer = AntecedentMedicalSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save(dossier_medical=dossier)
        return Response(AntecedentMedicalSerializer(dossier.antecedents_list.all(), many=True).data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def supprimer_antecedent(request, patient_id, pk):
    dossier, err = _get_dossier_for_pro(request, patient_id)
    if err:
        return err
    try:
        antecedent = dossier.antecedents_list.get(pk=pk)
    except AntecedentMedical.DoesNotExist:
        return Response({'erreur': 'Antécédent introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    antecedent.delete()
    return Response(AntecedentMedicalSerializer(dossier.antecedents_list.all(), many=True).data)
