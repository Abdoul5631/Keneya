from django.conf import settings
from rest_framework import serializers

from .models import Teleconsultation, Message


class TeleconsultationSerializer(serializers.ModelSerializer):
    patient_nom = serializers.CharField(
        source='rendez_vous.patient.utilisateur.nom_complet', read_only=True
    )
    professionnel_nom = serializers.CharField(
        source='rendez_vous.professionnel.utilisateur.nom_complet', read_only=True
    )
    date_rdv = serializers.DateField(source='rendez_vous.date_rdv', read_only=True)
    heure_rdv = serializers.TimeField(source='rendez_vous.heure_rdv', read_only=True)
    video_url = serializers.SerializerMethodField()

    class Meta:
        model = Teleconsultation
        fields = '__all__'
        read_only_fields = ['date_debut', 'date_fin', 'duree_minutes', 'lien_session', 'video_enregistrement']

    def get_video_url(self, obj):
        if not obj.video_enregistrement:
            return None
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(obj.video_enregistrement.url)
        return obj.video_enregistrement.url


class MessageSerializer(serializers.ModelSerializer):
    expediteur_nom = serializers.CharField(
        source='expediteur.nom_complet', read_only=True
    )
    fichier_url = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            'id',
            'teleconsultation',
            'expediteur',
            'expediteur_nom',
            'type_message',
            'contenu',
            'fichier',
            'fichier_url',
            'date_envoi',
            'lu',
        ]
        read_only_fields = ['expediteur', 'date_envoi', 'fichier', 'fichier_url']

    def get_fichier_url(self, obj):
        if not obj.fichier:
            return None
        request = self.context.get('request')
        url = f"{settings.MEDIA_URL}{obj.fichier.lstrip('/')}"
        if request:
            return request.build_absolute_uri(url)
        return url
