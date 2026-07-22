import os
import sys
import django

sys.path.append(os.path.dirname(__file__))
sys.path.append(os.path.join(os.path.dirname(__file__), 'teleconsult'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'teleconsult.settings')
django.setup()

from accounts.models import Utilisateur
from centres.models import CentreSante

try:
    bethel = CentreSante.objects.filter(nom__icontains="BETHEL").first()
    if bethel:
        print("Found Bethel:", bethel.id, bethel.nom)
        u = Utilisateur.objects.get(email="toeabdoulhamid@gmail.com")
        u.centre_sante = bethel
        u.save()
        print("User successfully linked to Bethel!")
    else:
        print("Clinique Bethel not found in database!")
except Exception as e:
    print("Error:", e)
