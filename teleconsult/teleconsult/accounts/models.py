from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

class UtilisateurManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("L'email est obligatoire")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('role', 'ADMIN')
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)


class Utilisateur(AbstractBaseUser, PermissionsMixin):
    ROLES = [
        ('PATIENT', 'Patient'),
        ('PROFESSIONNEL', 'Professionnel de santé'),
        ('ADMIN', 'Administrateur'),
        ('RESPONSABLE', 'Responsable de centre'),
    ]
    STATUTS = [
        ('ACTIF', 'Actif'),
        ('INACTIF', 'Inactif'),
        ('SUSPENDU', 'Suspendu'),
    ]

    id               = models.AutoField(primary_key=True)
    nom              = models.CharField(max_length=100)
    prenom           = models.CharField(max_length=100)
    email            = models.EmailField(max_length=150, unique=True)
    telephone        = models.CharField(max_length=20, blank=True, null=True)
    pays             = models.CharField(max_length=60, default='Burkina Faso')
    role             = models.CharField(max_length=20, choices=ROLES, default='PATIENT')
    statut           = models.CharField(max_length=10, choices=STATUTS, default='ACTIF')
    photo            = models.ImageField(upload_to='photos/', blank=True, null=True)
    date_creation    = models.DateTimeField(auto_now_add=True)
    date_modification = models.DateTimeField(auto_now=True, null=True, blank=True)

    is_staff     = models.BooleanField(default=False)
    is_active    = models.BooleanField(default=True)

    objects = UtilisateurManager()

    USERNAME_FIELD  = 'email'
    REQUIRED_FIELDS = ['nom', 'prenom']

    class Meta:
        managed = False
        db_table = 'utilisateur'
        verbose_name = 'Utilisateur'

    def __str__(self):
        return f"{self.prenom} {self.nom} ({self.role})"

    @property
    def nom_complet(self):
        return f"{self.prenom} {self.nom}"

    @property
    def est_actif(self):
        return self.statut == 'ACTIF'


class Patient(models.Model):
    SEXES = [('M', 'Masculin'), ('F', 'Féminin'), ('A', 'Autre')]
    GROUPES_SANGUINS = [
        ('A+', 'A+'), ('A-', 'A-'), ('B+', 'B+'), ('B-', 'B-'),
        ('AB+', 'AB+'), ('AB-', 'AB-'), ('O+', 'O+'), ('O-', 'O-'),
    ]

    utilisateur         = models.OneToOneField(Utilisateur, on_delete=models.CASCADE, related_name='profil_patient')
    date_naissance      = models.DateField(blank=True, null=True)
    sexe                = models.CharField(max_length=1, choices=SEXES, blank=True, null=True)
    groupe_sanguin      = models.CharField(max_length=3, choices=GROUPES_SANGUINS, blank=True, null=True)
    ville               = models.CharField(max_length=100, blank=True, null=True)
    secteur             = models.CharField(max_length=100, blank=True, null=True)
    contact_urgence     = models.CharField(max_length=100, blank=True, null=True)
    tel_urgence         = models.CharField(max_length=20, blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'patient'
        verbose_name = 'Patient'

    def __str__(self):
        return f"Patient : {self.utilisateur.nom_complet}"


class ProfessionnelSante(models.Model):
    TYPES = [('MEDECIN', 'Médecin'), ('INFIRMIER', 'Infirmier')]

    utilisateur        = models.OneToOneField(Utilisateur, on_delete=models.CASCADE, related_name='profil_professionnel')
    centre_sante       = models.ForeignKey('centres.CentreSante', on_delete=models.SET_NULL, null=True, blank=True, related_name='professionnels')
    type_professionnel = models.CharField(max_length=20, choices=TYPES)
    specialite         = models.CharField(max_length=100, blank=True, null=True)
    numero_ordre       = models.CharField(max_length=50, unique=True, blank=True, null=True)
    tarif_consultation = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    est_disponible     = models.BooleanField(default=True)

    class Meta:
        managed = False
        db_table = 'professionnel_sante'
        verbose_name = 'Professionnel de santé'

    def __str__(self):
        return f"Dr. {self.utilisateur.nom_complet} — {self.specialite}"
