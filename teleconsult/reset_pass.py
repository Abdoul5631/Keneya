import os
import sys
import django

# Configurer l'environnement Django
sys.path.append(os.path.join(os.path.dirname(__file__), 'teleconsult'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'teleconsult.settings')
django.setup()

from accounts.models import Utilisateur

email = "toeabdoulhamid@gmail.com"
nouveau_mot_de_passe = "12345678"

try:
    u = Utilisateur.objects.get(email=email)
    u.set_password(nouveau_mot_de_passe)
    u.save()
    print(f"SUCCÈS: Le mot de passe de {email} a été réinitialisé à '{nouveau_mot_de_passe}' et enregistré avec succès en base de données !")
except Exception as e:
    print(f"ERREUR: {e}")
