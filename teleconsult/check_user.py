import os
import sys
import django

sys.path.append(os.path.dirname(__file__))
# Pour que teleconsult soit trouvable si c'est le sous-dossier, ou le dossier parent... Wait, reset_pass.py does:
# sys.path.append(os.path.join(os.path.dirname(__file__), 'teleconsult'))
# actually I don't even need to append teleconsult to sys.path if I'm in the base dir. Wait, I will just copy what reset_pass.py did:
# Ah, reset_pass.py did: sys.path.append(os.path.join(os.path.dirname(__file__), 'teleconsult')) BUT it still failed? Wait, reset_pass.py succeeded! 
sys.path.append(os.path.join(os.path.dirname(__file__), 'teleconsult'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'teleconsult.settings')
django.setup()

from accounts.models import Utilisateur
try:
    u = Utilisateur.objects.get(email="toeabdoulhamid@gmail.com")
    print("User role:", u.role)
    print("User centre_sante:", getattr(u, 'centre_sante_id', None))
except Exception as e:
    print("Error:", e)
