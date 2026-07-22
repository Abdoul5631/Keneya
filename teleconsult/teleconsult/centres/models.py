from django.db import models


class CentreSante(models.Model):
    STATUTS_VALIDATION = [
        ('EN_ATTENTE', 'En attente'),
        ('VALIDE', 'Validé'),
        ('REJETE', 'Rejeté'),
    ]

    nom = models.CharField(max_length=150)
    localisation = models.CharField(max_length=255)
    ville = models.CharField(max_length=100)
    region = models.CharField(max_length=100, blank=True, null=True)
    telephone = models.CharField(max_length=20)
    email = models.EmailField(max_length=150, blank=True, null=True)
    actif = models.BooleanField(default=True)
    responsable = models.ForeignKey(
        'accounts.Utilisateur',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='centres_geres',
        db_column='responsable_id',
    )
    document_validite = models.CharField(max_length=500, blank=True, null=True)
    statut_validation = models.CharField(
        max_length=20,
        choices=STATUTS_VALIDATION,
        default='VALIDE',
    )
    motif_rejet = models.TextField(blank=True, null=True)
    date_demande = models.DateTimeField(auto_now_add=True, null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'centre_sante'

    def __str__(self):
        return f"{self.nom} — {self.ville}"