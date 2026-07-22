from django.db import models


class Teleconsultation(models.Model):
    STATUTS = [
        ('PLANIFIEE', 'Planifiée'),
        ('EN_ATTENTE', 'En attente'),
        ('EN_COURS', 'En cours'),
        ('TERMINEE', 'Terminée'),
        ('ANNULEE', 'Annulée'),
    ]

    rendez_vous   = models.OneToOneField('appointments.RendezVous', on_delete=models.CASCADE, related_name='teleconsultation')
    lien_session  = models.URLField(max_length=255, blank=True, null=True)
    statut        = models.CharField(max_length=15, choices=STATUTS, default='PLANIFIEE')
    date_debut    = models.DateTimeField(blank=True, null=True)
    date_fin      = models.DateTimeField(blank=True, null=True)
    duree_minutes = models.SmallIntegerField(blank=True, null=True)
    compte_rendu          = models.TextField(blank=True, null=True)
    video_enregistrement  = models.FileField(upload_to='enregistrements/', blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'teleconsultation'

    def __str__(self):
        return f"Téléconsultation RDV#{self.rendez_vous_id} [{self.statut}]"


class Message(models.Model):
    TYPES = [
        ('TEXTE', 'Texte'),
        ('AUDIO', 'Audio'),
        ('VIDEO', 'Vidéo'),
    ]

    teleconsultation = models.ForeignKey(Teleconsultation, on_delete=models.CASCADE, related_name='messages')
    expediteur       = models.ForeignKey('accounts.Utilisateur', on_delete=models.CASCADE, related_name='messages_envoyes')
    type_message     = models.CharField(max_length=10, choices=TYPES, default='TEXTE')
    contenu          = models.TextField(blank=True, default='')
    fichier          = models.CharField(max_length=500, blank=True, null=True)
    date_envoi       = models.DateTimeField(auto_now_add=True)
    lu               = models.BooleanField(default=False)

    class Meta:
        managed = False
        db_table = 'message'
        ordering = ['date_envoi']

    def __str__(self):
        return f"Message de {self.expediteur} [{self.date_envoi:%d/%m %H:%M}]"