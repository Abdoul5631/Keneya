import os
import sys
import django

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'teleconsult.settings')
django.setup()

from accounts.models import Utilisateur
from accounts.serializers import UtilisateurSerializer

u = Utilisateur.objects.get(email='toeabdoulhamid@gmail.com')
print(UtilisateurSerializer(u).data)
