"""Génération et validation des créneaux (plages horaires)."""
from datetime import datetime, timedelta, time


def parse_time_str(value):
    """Convertit 'HH:MM' ou 'HH:MM:SS' en time."""
    if isinstance(value, time):
        return value
    parts = str(value).strip().split(':')
    h = int(parts[0])
    m = int(parts[1]) if len(parts) > 1 else 0
    return time(h, m)


def time_to_minutes(t):
    return t.hour * 60 + t.minute


def minutes_to_time_str(minutes):
    h = minutes // 60
    m = minutes % 60
    return f'{h:02d}:{m:02d}'


def generer_creneaux_plage(heure_debut, heure_fin, duree_minutes, pause_minutes=0):
    """
    Découpe [heure_debut, heure_fin] en créneaux de duree_minutes,
    séparés par pause_minutes de pause (non réservable) entre chaque consultation.
    Retourne une liste de dicts {heure_debut, heure_fin} (str HH:MM).
    """
    debut = time_to_minutes(parse_time_str(heure_debut))
    fin = time_to_minutes(parse_time_str(heure_fin))
    duree = int(duree_minutes)
    pause = max(0, int(pause_minutes))

    if duree <= 0:
        raise ValueError('La durée par créneau doit être positive.')
    if debut >= fin:
        raise ValueError("L'heure de début doit être avant l'heure de fin.")

    slots = []
    current = debut
    while current + duree <= fin:
        slots.append({
            'heure_debut': minutes_to_time_str(current),
            'heure_fin': minutes_to_time_str(current + duree),
        })
        current += duree + pause

    if not slots:
        raise ValueError('Aucun créneau généré : vérifiez la plage et la durée.')

    return slots


def chevauche(professionnel_id, date_creneau, h_debut, h_fin, exclude_pk=None):
    """True si un créneau existant chevauche l'intervalle."""
    from .models import Creneau

    qs = Creneau.objects.filter(
        professionnel_id=professionnel_id,
        date_creneau=date_creneau,
        heure_debut__lt=h_fin,
        heure_fin__gt=h_debut,
    )
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    return qs.exists()


def debut_semaine(d=None):
    """Lundi de la semaine contenant d (ou aujourd'hui)."""
    from datetime import date as date_cls
    d = d or date_cls.today()
    return d - timedelta(days=d.weekday())


def fin_semaine(d=None):
    return debut_semaine(d) + timedelta(days=6)
