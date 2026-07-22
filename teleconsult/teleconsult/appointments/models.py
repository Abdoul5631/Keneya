from django.db import models


class Creneau(models.Model):
    STATUTS = [
        ('DISPONIBLE', 'Disponible'),
        ('RESERVE', 'Réservé'),
        ('BLOQUE', 'Bloqué'),
    ]
    RECURRENCES = [
        ('AUCUNE', 'Aucune'),
        ('QUOTIDIEN', 'Quotidien'),
        ('HEBDOMADAIRE', 'Hebdomadaire'),
        ('MENSUEL', 'Mensuel'),
    ]

    professionnel = models.ForeignKey('accounts.ProfessionnelSante', on_delete=models.CASCADE, related_name='creneaux')
    date_creneau  = models.DateField()
    heure_debut   = models.TimeField()
    heure_fin     = models.TimeField()
    statut        = models.CharField(max_length=15, choices=STATUTS, default='DISPONIBLE')
    recurrence    = models.CharField(max_length=15, choices=RECURRENCES, default='AUCUNE')
    note          = models.CharField(max_length=255, blank=True, null=True)
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'creneau'
        ordering = ['date_creneau', 'heure_debut']

    def __str__(self):
        return f"{self.professionnel} | {self.date_creneau} {self.heure_debut}→{self.heure_fin}"


class RendezVous(models.Model):
    TYPES = [
        ('PRESENTIEL', 'Présentiel'),
        ('TELECONSULTATION', 'Téléconsultation'),
    ]
    STATUTS = [
        ('EN_ATTENTE', 'En attente'),
        ('CONFIRME', 'Confirmé'),
        ('ANNULE', 'Annulé'),
        ('TERMINE', 'Terminé'),
    ]
    PRIORITES = [
        ('NORMALE', 'Normale'),
        ('HAUTE', 'Haute'),
        ('URGENTE', 'Urgente'),
    ]

    patient           = models.ForeignKey('accounts.Patient', on_delete=models.CASCADE, related_name='rendez_vous')
    professionnel     = models.ForeignKey('accounts.ProfessionnelSante', on_delete=models.CASCADE, related_name='rendez_vous')
    creneau           = models.OneToOneField(Creneau, on_delete=models.SET_NULL, null=True, blank=True, related_name='rendez_vous')
    motif             = models.TextField()
    date_rdv          = models.DateField()
    heure_rdv         = models.TimeField()
    type_rdv          = models.CharField(max_length=20, choices=TYPES)
    statut            = models.CharField(max_length=15, choices=STATUTS, default='CONFIRME')
    priorite          = models.CharField(max_length=10, choices=PRIORITES, default='NORMALE')
    notes_professionnel = models.TextField(blank=True, null=True)
    date_creation     = models.DateTimeField(auto_now_add=True)
    date_modification = models.DateTimeField(auto_now=True, null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'rendez_vous'
        ordering = ['-date_creation']

    def __str__(self):
        return f"RDV {self.type_rdv} — {self.patient} avec {self.professionnel}"