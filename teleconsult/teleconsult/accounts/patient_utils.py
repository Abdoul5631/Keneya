"""Utilitaires profil patient (comptes sans ligne `patient` en base)."""
from datetime import date

from .models import Patient


def get_or_create_patient_profil(user):
    """
    Retourne le profil patient lié à l'utilisateur.
    Crée une fiche minimale si le compte PATIENT n'en a pas encore (anciens comptes).
    """
    if getattr(user, 'role', None) != 'PATIENT':
        return None
    try:
        return user.profil_patient
    except Patient.DoesNotExist:
        return Patient.objects.create(
            utilisateur=user,
            sexe='M',
            date_naissance=date(2000, 1, 1),
        )
