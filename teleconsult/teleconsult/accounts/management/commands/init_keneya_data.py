"""
Crée les comptes de démarrage Keneya (admin + démo optionnelle).
Usage : python manage.py init_keneya_data
"""
from django.core.management.base import BaseCommand
from django.db import connection

from accounts.models import Utilisateur, Patient, ProfessionnelSante
from centres.models import CentreSante


def _table_exists(name):
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT COUNT(*) FROM information_schema.tables "
            "WHERE table_schema = DATABASE() AND table_name = %s",
            [name],
        )
        return cursor.fetchone()[0] > 0


class Command(BaseCommand):
    help = "Crée l'administrateur et des comptes de démo (centre, médecin, patient)."

    def add_arguments(self, parser):
        parser.add_argument(
            '--admin-email',
            default='admin@keneya.bf',
            help="Email de l'administrateur (défaut: admin@keneya.bf)",
        )
        parser.add_argument(
            '--admin-password',
            default='Admin1234!',
            help="Mot de passe admin (défaut: Admin1234!)",
        )
        parser.add_argument(
            '--with-demo',
            action='store_true',
            help='Créer aussi un centre, un médecin et un patient de test',
        )

    def handle(self, *args, **options):
        required = [
            'utilisateur', 'centre_sante', 'patient', 'professionnel_sante',
            'creneau', 'rendez_vous', 'teleconsultation', 'message',
            'dossier_medical', 'constante_vitale', 'prescription', 'etat_sante',
            'paiement', 'evaluation',
        ]
        missing = [t for t in required if not _table_exists(t)]
        if missing:
            self.stdout.write(self.style.ERROR(
                'Tables manquantes : ' + ', '.join(missing)
            ))
            self.stdout.write(
                'Exécutez d\'abord : mysql -u root -p < sql/init_teleconsultation.sql'
            )
            return

        admin_email = options['admin_email']
        admin_password = options['admin_password']

        admin, created = Utilisateur.objects.get_or_create(
            email=admin_email,
            defaults={
                'nom': 'Admin',
                'prenom': 'Keneya',
                'role': 'ADMIN',
                'statut': 'ACTIF',
                'is_staff': True,
                'is_superuser': True,
                'is_active': True,
            },
        )
        if created:
            admin.set_password(admin_password)
            admin.save()
            self.stdout.write(self.style.SUCCESS(
                f'Admin créé : {admin_email} / {admin_password}'
            ))
        else:
            admin.set_password(admin_password)
            admin.role = 'ADMIN'
            admin.statut = 'ACTIF'
            admin.is_staff = True
            admin.is_superuser = True
            admin.is_active = True
            admin.save()
            self.stdout.write(self.style.WARNING(
                f'Admin existant — mot de passe réinitialisé : {admin_email}'
            ))

        if not options['with_demo']:
            self.stdout.write(self.style.SUCCESS('Terminé. Ajoutez --with-demo pour les comptes test.'))
            return

        centre, _ = CentreSante.objects.get_or_create(
            nom='Centre Médical Bobo',
            defaults={
                'localisation': 'Avenue de la Révolution, secteur 4',
                'ville': 'Bobo-Dioulasso',
                'region': 'Hauts-Bassins',
                'telephone': '22670123456',
                'email': 'contact@centre-bobo.bf',
                'actif': True,
                'statut_validation': 'VALIDE',
            },
        )
        self.stdout.write(f'Centre : {centre.nom} (id={centre.id})')

        medecin_user, med_created = Utilisateur.objects.get_or_create(
            email='medecin@keneya.bf',
            defaults={
                'nom': 'Ouédraogo',
                'prenom': 'Fatimata',
                'telephone': '22670987654',
                'role': 'PROFESSIONNEL',
                'statut': 'ACTIF',
            },
        )
        if med_created:
            medecin_user.set_password('Medecin1234!')
            medecin_user.save()

        pro, _ = ProfessionnelSante.objects.get_or_create(
            utilisateur=medecin_user,
            defaults={
                'centre_sante': centre,
                'type_professionnel': 'MEDECIN',
                'specialite': 'Médecine générale',
                'numero_ordre': 'BF-MED-001',
                'tarif_consultation': 5000.00,
                'est_disponible': True,
            },
        )
        self.stdout.write(self.style.SUCCESS(
            f'Médecin : medecin@keneya.bf / Medecin1234! (id pro={pro.id})'
        ))

        patient_user, pat_created = Utilisateur.objects.get_or_create(
            email='patient@keneya.bf',
            defaults={
                'nom': 'Traoré',
                'prenom': 'Ibrahim',
                'telephone': '22676543210',
                'role': 'PATIENT',
                'statut': 'ACTIF',
            },
        )
        if pat_created:
            patient_user.set_password('Patient1234!')
            patient_user.save()

        patient, _ = Patient.objects.get_or_create(
            utilisateur=patient_user,
            defaults={
                'date_naissance': '1995-03-15',
                'sexe': 'M',
                'ville': 'Bobo-Dioulasso',
                'secteur': 'Dafra',
                'groupe_sanguin': 'O+',
            },
        )
        self.stdout.write(self.style.SUCCESS(
            f'Patient : patient@keneya.bf / Patient1234! (id patient={patient.id})'
        ))

        self.stdout.write(self.style.SUCCESS('Données de démo créées avec succès.'))
