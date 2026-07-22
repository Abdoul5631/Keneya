from datetime import date

from rest_framework import serializers

from .models import Evaluation, EvaluationPrescription
from medical.models import Prescription


class EvaluationSerializer(serializers.ModelSerializer):
    patient_nom = serializers.CharField(source='patient.utilisateur.nom_complet', read_only=True)
    professionnel_nom = serializers.CharField(
        source='rendez_vous.professionnel.utilisateur.nom_complet', read_only=True
    )

    class Meta:
        model = Evaluation
        fields = '__all__'
        read_only_fields = ['patient', 'date_evaluation']

    def validate_note(self, value):
        if not (1 <= value <= 5):
            raise serializers.ValidationError("La note doit être entre 1 et 5.")
        return value

    def validate(self, attrs):
        rdv = attrs.get('rendez_vous')
        if rdv and rdv.statut != 'TERMINE':
            raise serializers.ValidationError(
                "Vous ne pouvez évaluer qu'un rendez-vous terminé."
            )
        if rdv and Evaluation.objects.filter(rendez_vous=rdv).exists():
            raise serializers.ValidationError("Ce rendez-vous a déjà été évalué.")
        return attrs


class PrescriptionAEvaluerSerializer(serializers.ModelSerializer):
    """Prescription dont le traitement est terminé, pas encore évaluée."""
    professionnel_nom        = serializers.CharField(source='professionnel.utilisateur.nom_complet', read_only=True)
    professionnel_specialite = serializers.CharField(source='professionnel.specialite', read_only=True)
    professionnel_id         = serializers.IntegerField(source='professionnel.id', read_only=True)

    class Meta:
        model = Prescription
        fields = [
            'id', 'medicament', 'dosage', 'frequence', 'instructions_prise',
            'date_prescription', 'date_fin_traitement',
            'professionnel_nom', 'professionnel_specialite', 'professionnel_id',
        ]


class EvaluationPrescriptionSerializer(serializers.ModelSerializer):
    professionnel_nom        = serializers.CharField(
        source='prescription.professionnel.utilisateur.nom_complet', read_only=True
    )
    professionnel_specialite = serializers.CharField(
        source='prescription.professionnel.specialite', read_only=True
    )
    medicament           = serializers.CharField(source='prescription.medicament', read_only=True)
    date_fin_traitement  = serializers.DateField(source='prescription.date_fin_traitement', read_only=True)
    patient_nom          = serializers.CharField(source='patient.utilisateur.nom_complet', read_only=True)
    efficacite_label     = serializers.CharField(source='get_efficacite_traitement_display', read_only=True)

    class Meta:
        model = EvaluationPrescription
        fields = [
            'id', 'prescription', 'patient', 'note_medecin', 'efficacite_traitement',
            'efficacite_label', 'commentaire', 'date_evaluation',
            'professionnel_nom', 'professionnel_specialite', 'medicament',
            'date_fin_traitement', 'patient_nom',
        ]
        read_only_fields = ['patient', 'date_evaluation']

    def validate_note_medecin(self, value):
        if not (1 <= value <= 5):
            raise serializers.ValidationError("La note doit être entre 1 et 5.")
        return value

    def validate(self, attrs):
        prescription = attrs.get('prescription')
        if prescription:
            if prescription.date_fin_traitement is None:
                raise serializers.ValidationError("Cette prescription n'a pas de date de fin de traitement.")
            if prescription.date_fin_traitement >= date.today():
                raise serializers.ValidationError("Le traitement n'est pas encore terminé.")
            if EvaluationPrescription.objects.filter(prescription=prescription).exists():
                raise serializers.ValidationError("Cette prescription a déjà été évaluée.")
        return attrs
