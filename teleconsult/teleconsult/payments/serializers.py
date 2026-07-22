from rest_framework import serializers
from .models import Paiement
import uuid


class PaiementSerializer(serializers.ModelSerializer):
    rdv_type = serializers.CharField(
        source='rendez_vous.type_rdv', read_only=True
    )
    patient_nom = serializers.CharField(
        source='rendez_vous.patient.utilisateur.nom_complet', read_only=True
    )
    professionnel_nom = serializers.CharField(
        source='rendez_vous.professionnel.utilisateur.nom_complet', read_only=True
    )
    centre_nom = serializers.SerializerMethodField()

    def get_centre_nom(self, obj):
        try:
            return obj.rendez_vous.professionnel.centre_sante.nom
        except Exception:
            return '—'

    class Meta:
        model = Paiement
        fields = '__all__'
        read_only_fields = ['reference_transaction', 'date_paiement', 'statut', 'date_creation']


class InitierPaiementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Paiement
        fields = ['rendez_vous', 'montant', 'mode_paiement']

    def validate(self, attrs):
        rdv = attrs.get('rendez_vous')
        # Vérifier qu'un paiement n'existe pas déjà
        if Paiement.objects.filter(rendez_vous=rdv, statut='EFFECTUE').exists():
            raise serializers.ValidationError(
                "Ce rendez-vous a déjà été payé."
            )
        return attrs

    def create(self, validated_data):
        validated_data['reference_transaction'] = f"KEN-{uuid.uuid4().hex[:10].upper()}"
        if validated_data.get('mode_paiement') == 'GRATUIT':
            validated_data['statut'] = 'EFFECTUE'
        return super().create(validated_data)