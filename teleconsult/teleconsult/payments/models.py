from django.db import models


class Paiement(models.Model):
    STATUTS = [
        ('EN_ATTENTE', 'En attente'),
        ('EFFECTUE', 'Effectué'),
        ('ECHEC', 'Échoué'),
        ('REMBOURSE', 'Remboursé'),
        ('ANNULE', 'Annulé'),
    ]
    MODES = [
        ('MOBILE_MONEY', 'Mobile Money'),
        ('CARTE', 'Carte bancaire'),
        ('ESPECES', 'Espèces'),
        ('GRATUIT', 'Gratuit'),
    ]

    rendez_vous          = models.OneToOneField('appointments.RendezVous', on_delete=models.CASCADE, related_name='paiement')
    montant              = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    date_paiement        = models.DateTimeField(blank=True, null=True)
    statut               = models.CharField(max_length=15, choices=STATUTS, default='EN_ATTENTE')
    mode_paiement        = models.CharField(max_length=15, choices=MODES)
    reference_transaction = models.CharField(max_length=512, blank=True, null=True)
    date_creation        = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'paiement'
        ordering = ['-date_creation']

    def __str__(self):
        return f"Paiement {self.montant} FCFA [{self.statut}]"