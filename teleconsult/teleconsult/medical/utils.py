"""Utilitaires dossier médical — RG20 à RG22."""
from datetime import date

from appointments.models import RendezVous
from .models import DossierMedical

UNITE_PAR_TYPE = {
    'TEMPERATURE': '°C',
    'TENSION_SYSTOLIQUE': 'mmHg',
    'TENSION_DIASTOLIQUE': 'mmHg',
    'FREQUENCE_CARDIAQUE': 'bpm',
    'SATURATION_O2': '%',
    'POIDS': 'kg',
    'TAILLE': 'cm',
    'GLYCEMIE': 'g/L',
    'IMC': 'kg/m²',
}

ETATS_SANTE_CHOICES = [
    ('tres_bien', 'Très bien'),
    ('bien', 'Bien'),
    ('moyen', 'Moyen'),
    ('pas_bien', 'Pas bien'),
    ('tres_mal', 'Très mal'),
]


def get_or_create_dossier(patient):
    """RG20 : un seul dossier par patient."""
    dossier, _ = DossierMedical.objects.get_or_create(patient=patient)
    return dossier


def professionnel_a_acces_patient(professionnel, patient_id):
    return RendezVous.objects.filter(
        professionnel=professionnel,
        patient_id=patient_id,
    ).exclude(statut='ANNULE').exists()


def dernier_rdv_pro_patient(professionnel, patient_id):
    return (
        RendezVous.objects.filter(
            professionnel=professionnel,
            patient_id=patient_id,
        )
        .exclude(statut='ANNULE')
        .order_by('-date_creation')
        .first()
    )


def utilisateur_peut_voir_dossier(user, patient_id):
    """PATIENT = son dossier ; PRO = ses patients ; ADMIN/RESPONSABLE = refus."""
    if user.role in ('ADMIN', 'RESPONSABLE'):
        return False
    if user.role == 'PATIENT':
        try:
            return user.profil_patient.id == int(patient_id)
        except Exception:
            return False
    if user.role == 'PROFESSIONNEL':
        try:
            return professionnel_a_acces_patient(
                user.profil_professionnel, patient_id
            )
        except Exception:
            return False
    return False


def prescription_est_active(prescription, ref=None):
    """Prescription active si pas de fin ou fin >= aujourd'hui."""
    ref = ref or date.today()
    fin = prescription.date_fin_traitement
    if not fin:
        return True
    return fin >= ref


def queryset_prescriptions_actives(dossier):
    today = date.today()
    qs = dossier.prescriptions.select_related(
        'professionnel__utilisateur'
    ).order_by('-date_prescription')
    return [p for p in qs if prescription_est_active(p, today)]


def queryset_etats_sante(dossier):
    return dossier.etats_sante.select_related(
        'prescription',
        'prescription__professionnel__utilisateur',
    ).order_by('-date_declaration')


def libelle_saisi_par(constante):
    """Déduit qui a saisi la constante."""
    if constante.rendez_vous_id:
        try:
            pro = constante.rendez_vous.professionnel
            return f"Dr. {pro.utilisateur.nom_complet}"
        except Exception:
            pass
    return 'Moi-même'
