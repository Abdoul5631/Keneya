from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator


class Evaluation(models.Model):
    rendez_vous    = models.OneToOneField('appointments.RendezVous', on_delete=models.CASCADE, related_name='evaluation')
    patient        = models.ForeignKey('accounts.Patient', on_delete=models.CASCADE, related_name='evaluations')
    note           = models.SmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    commentaire    = models.TextField(blank=True, null=True)
    date_evaluation = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'evaluation'

    def __str__(self):
        return f"Éval {self.note}/5 — {self.patient}"


class EvaluationPrescription(models.Model):
    """
    Évaluation d'une prescription par le patient une fois le traitement terminé.

    SQL à exécuter dans MySQL :
        CREATE TABLE `evaluation_prescription` (
          `id` int NOT NULL AUTO_INCREMENT,
          `prescription_id` int NOT NULL,
          `patient_id` int NOT NULL,
          `note_medecin` tinyint NOT NULL,
          `efficacite_traitement` varchar(20) NOT NULL,
          `commentaire` longtext,
          `date_evaluation` datetime(6) NOT NULL,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uk_eval_prescription` (`prescription_id`),
          KEY `idx_eval_patient` (`patient_id`),
          CONSTRAINT `fk_eval_presc` FOREIGN KEY (`prescription_id`) REFERENCES `prescription` (`id`) ON DELETE CASCADE,
          CONSTRAINT `fk_eval_pat`   FOREIGN KEY (`patient_id`)     REFERENCES `patient` (`id`)      ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    """

    EFFICACITES = [
        ('TRES_BIEN',          'Très bien — Guérison complète'),
        ('BIEN',               'Bien — Amélioration notable'),
        ('MOYEN',              'Moyen — Amélioration partielle'),
        ('PAS_BIEN',           "Pas bien — Peu d'effet"),
        ('EFFETS_SECONDAIRES', 'Effets secondaires gênants'),
    ]

    prescription          = models.OneToOneField('medical.Prescription', on_delete=models.CASCADE, related_name='evaluation_prescription')
    patient               = models.ForeignKey('accounts.Patient', on_delete=models.CASCADE, related_name='evaluations_prescriptions')
    note_medecin          = models.SmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    efficacite_traitement = models.CharField(max_length=20, choices=EFFICACITES)
    commentaire           = models.TextField(blank=True, null=True)
    date_evaluation       = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'evaluation_prescription'

    def __str__(self):
        return f"Éval {self.note_medecin}/5 — {self.prescription}"