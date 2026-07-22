from django.conf import settings
from rest_framework import serializers

from .models import CentreSante


class CentreSanteSerializer(serializers.ModelSerializer):
    responsable_nom = serializers.SerializerMethodField()
    responsable_email = serializers.SerializerMethodField()
    responsable_telephone = serializers.SerializerMethodField()
    responsable_statut = serializers.SerializerMethodField()
    nombre_professionnels = serializers.SerializerMethodField()
    document_url = serializers.SerializerMethodField()

    class Meta:
        model = CentreSante
        fields = [
            'id', 'nom', 'localisation', 'ville', 'region', 'telephone', 'email',
            'actif', 'responsable', 'document_validite', 'document_url',
            'statut_validation', 'motif_rejet', 'date_demande',
            'responsable_nom', 'responsable_email', 'responsable_telephone',
            'responsable_statut', 'nombre_professionnels',
        ]
        read_only_fields = [
            'id', 'document_validite', 'statut_validation', 'motif_rejet', 'date_demande',
        ]

    def get_responsable_nom(self, obj):
        if obj.responsable_id:
            return obj.responsable.nom_complet
        return None

    def get_responsable_email(self, obj):
        if obj.responsable_id:
            return obj.responsable.email
        return None

    def get_responsable_telephone(self, obj):
        if obj.responsable_id:
            return obj.responsable.telephone
        return None

    def get_responsable_statut(self, obj):
        if obj.responsable_id:
            return obj.responsable.statut
        return None

    def get_nombre_professionnels(self, obj):
        return obj.professionnels.count()

    def get_document_url(self, obj):
        if not obj.document_validite:
            return None
        request = self.context.get('request')
        path = f"{settings.MEDIA_URL.rstrip('/')}/{obj.document_validite.lstrip('/')}"
        if request:
            return request.build_absolute_uri(path)
        return path
