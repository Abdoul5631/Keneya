import os
import sys
import django

sys.path.append(os.path.dirname(__file__))
sys.path.append(os.path.join(os.path.dirname(__file__), 'teleconsult'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'teleconsult.settings')
django.setup()

from accounts.models import Utilisateur, ProfessionnelSante
from centres.models import CentreSante

try:
    bethel = CentreSante.objects.filter(nom__icontains="BETHEL").first()
    if bethel:
        u = Utilisateur.objects.get(email="toeabdoulhamid@gmail.com")
        
        # Get or create ProfessionnelSante
        prof, created = ProfessionnelSante.objects.get_or_create(
            utilisateur=u,
            defaults={
                'type_professionnel': 'MEDECIN',
                'specialite': 'Responsable',
                'centre_sante': bethel
            }
        )
        
        # Update if it already existed
        if not created:
            prof.centre_sante = bethel
            prof.save()
            print("Existing ProfessionnelSante updated with Bethel!")
        else:
            print("New ProfessionnelSante created and linked to Bethel!")
            
    else:
        print("Clinique Bethel not found in database!")
except Exception as e:
    print("Error:", e)
