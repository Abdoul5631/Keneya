from django.db import models


class DossierMedical(models.Model):
    GROUPES_SANGUINS = [
        ('A+','A+'),('A-','A-'),('B+','B+'),('B-','B-'),
        ('AB+','AB+'),('AB-','AB-'),('O+','O+'),('O-','O-'),
    ]

    patient               = models.OneToOneField('accounts.Patient', on_delete=models.CASCADE, related_name='dossier_medical')
    groupe_sanguin        = models.CharField(max_length=3, choices=GROUPES_SANGUINS, blank=True, null=True)
    maladies_chroniques   = models.TextField(blank=True, null=True)
    traitements_en_cours  = models.TextField(blank=True, null=True)
    date_creation         = models.DateTimeField(auto_now_add=True)
    date_modification     = models.DateTimeField(auto_now=True, null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'dossier_medical'

    def __str__(self):
        return f"Dossier de {self.patient}"


class Allergie(models.Model):
    dossier_medical = models.ForeignKey(DossierMedical, on_delete=models.CASCADE, related_name='allergies_list')
    nom             = models.CharField(max_length=255)

    class Meta:
        managed = False
        db_table = 'allergie'
        ordering = ['nom']

    def __str__(self):
        return self.nom


class AntecedentMedical(models.Model):
    dossier_medical = models.ForeignKey(DossierMedical, on_delete=models.CASCADE, related_name='antecedents_list')
    description     = models.TextField()

    class Meta:
        managed = False
        db_table = 'antecedent_medical'

    def __str__(self):
        return self.description[:60]


class ConstanteVitale(models.Model):
    TYPES = [
        ('TEMPERATURE', 'Température'),
        ('TENSION_SYSTOLIQUE', 'Tension systolique'),
        ('TENSION_DIASTOLIQUE', 'Tension diastolique'),
        ('FREQUENCE_CARDIAQUE', 'Fréquence cardiaque'),
        ('SATURATION_O2', 'Saturation O2'),
        ('POIDS', 'Poids'),
        ('TAILLE', 'Taille'),
        ('GLYCEMIE', 'Glycémie'),
        ('IMC', 'IMC'),
    ]

    dossier_medical = models.ForeignKey(DossierMedical, on_delete=models.CASCADE, related_name='constantes')
    rendez_vous     = models.ForeignKey('appointments.RendezVous', on_delete=models.CASCADE, related_name='constantes', null=True, blank=True)
    type_constante  = models.CharField(max_length=25, choices=TYPES)
    valeur          = models.DecimalField(max_digits=7, decimal_places=2)
    unite           = models.CharField(max_length=20)
    date_mesure     = models.DateTimeField(auto_now_add=True)
    note            = models.CharField(max_length=255, blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'constante_vitale'
        ordering = ['-date_mesure']

    def __str__(self):
        return f"{self.type_constante} : {self.valeur} {self.unite}"


class Prescription(models.Model):
    dossier_medical    = models.ForeignKey(DossierMedical, on_delete=models.CASCADE, related_name='prescriptions')
    rendez_vous        = models.ForeignKey('appointments.RendezVous', on_delete=models.CASCADE, related_name='prescriptions')
    professionnel      = models.ForeignKey('accounts.ProfessionnelSante', on_delete=models.CASCADE, related_name='prescriptions')
    medicament         = models.CharField(max_length=255)
    dosage             = models.CharField(max_length=100)
    frequence          = models.CharField(max_length=100)
    instructions_prise = models.TextField(blank=True, null=True)
    date_prescription  = models.DateField(auto_now_add=True)
    date_fin_traitement = models.DateField(blank=True, null=True)
    renouvellement     = models.BooleanField(default=False)

    class Meta:
        managed = False
        db_table = 'prescription'
        ordering = ['-date_prescription']

    def __str__(self):
        return f"{self.medicament} — {self.dossier_medical.patient}"


class Diagnostic(models.Model):
    MALADIES = [
        ('PALUDISME',     'Paludisme'),
        ('IRA',           'Infections Respiratoires Aiguës'),
        ('DIARRHEE',      'Diarrhées'),
        ('HYPERTENSION',  'Hypertension artérielle'),
        ('DIABETE',       'Diabète'),
        ('ANEMIE',        'Anémie'),
        ('MALNUTRITION',  'Malnutrition'),
        ('TUBERCULOSE',   'Tuberculose'),
        ('CHOLERA',       'Choléra'),
        ('MENINGITE',     'Méningite'),
        ('IST',           'Infections sexuellement transmissibles'),
        ('AUTRES',        'Autres'),
    ]

    rendez_vous   = models.ForeignKey('appointments.RendezVous', on_delete=models.CASCADE, related_name='diagnostics')
    professionnel = models.ForeignKey('accounts.ProfessionnelSante', on_delete=models.CASCADE, related_name='diagnostics')
    maladie       = models.CharField(max_length=20, choices=MALADIES)
    note          = models.TextField(blank=True, null=True)
    date_diagnostic = models.DateField(auto_now_add=True)

    class Meta:
        db_table = 'diagnostic'
        ordering = ['-date_diagnostic']

    def __str__(self):
        return f"{self.get_maladie_display()} — {self.rendez_vous}"


class EtatSante(models.Model):
    """Déclaration d'état de santé par le patient (CU11)."""
    ETATS = [
        ('tres_bien', 'Très bien'),
        ('bien', 'Bien'),
        ('moyen', 'Moyen'),
        ('pas_bien', 'Pas bien'),
        ('tres_mal', 'Très mal'),
    ]

    dossier_medical = models.ForeignKey(
        DossierMedical, on_delete=models.CASCADE, related_name='etats_sante'
    )
    prescription = models.ForeignKey(
        Prescription,
        on_delete=models.CASCADE,
        related_name='etats_sante',
        db_column='prescription_id',
    )
    etat = models.CharField(max_length=20, choices=ETATS)
    commentaire = models.TextField(blank=True, null=True)
    date_declaration = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'etat_sante'
        ordering = ['-date_declaration']

    def __str__(self):
        return f"{self.etat} — {self.date_declaration:%d/%m/%Y}"