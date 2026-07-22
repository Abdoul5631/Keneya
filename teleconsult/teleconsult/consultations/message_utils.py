"""Utilitaires messages téléconsultation (texte, audio, vidéo)."""
import os
import uuid

from django.core.files.storage import default_storage

AUDIO_EXTENSIONS = {'.webm', '.ogg', '.mp3', '.wav', '.m4a', '.mpeg'}
VIDEO_EXTENSIONS = {'.mp4', '.webm', '.mov', '.mkv'}
MAX_AUDIO_BYTES = 10 * 1024 * 1024
MAX_VIDEO_BYTES = 50 * 1024 * 1024


def utilisateur_peut_acceder_tc(user, tc):
    """Patient ou professionnel lié au RDV (admin inclus)."""
    if getattr(user, 'role', '') == 'ADMIN':
        return True
    rdv = tc.rendez_vous
    if user.role == 'PATIENT':
        try:
            return rdv.patient.utilisateur_id == user.id
        except Exception:
            return False
    if user.role == 'PROFESSIONNEL':
        try:
            return rdv.professionnel.utilisateur_id == user.id
        except Exception:
            return False
    return False


def _extension(nom):
    return os.path.splitext(nom or '')[1].lower()


def valider_fichier_message(type_message, fichier):
    if not fichier:
        return 'Fichier requis pour ce type de message.'

    ext = _extension(fichier.name)
    taille = fichier.size

    if type_message == 'AUDIO':
        if ext not in AUDIO_EXTENSIONS:
            return f'Format audio non supporté ({ext or "inconnu"}).'
        if taille > MAX_AUDIO_BYTES:
            return 'Fichier audio trop volumineux (max 10 Mo).'
        return None

    if type_message == 'VIDEO':
        if ext not in VIDEO_EXTENSIONS:
            return f'Format vidéo non supporté ({ext or "inconnu"}).'
        if taille > MAX_VIDEO_BYTES:
            return 'Fichier vidéo trop volumineux (max 50 Mo).'
        return None

    return 'Type de message invalide.'


def enregistrer_fichier_message(fichier, tc_id):
    ext = _extension(fichier.name) or '.bin'
    chemin = f"messages/tc_{tc_id}/{uuid.uuid4().hex}{ext}"
    return default_storage.save(chemin, fichier)
