from datetime import datetime

from rest_framework import serializers

from .creneau_services import chevauche, parse_time_str
from .models import Creneau, RendezVous

MSG_CRENEAU_RESERVE = (
    "Ce créneau est réservé par un patient. Vous ne pouvez pas le modifier."
)


class CreneauSerializer(serializers.ModelSerializer):
    professionnel_nom = serializers.CharField(
        source='professionnel.utilisateur.nom_complet', read_only=True
    )
    patient_nom = serializers.SerializerMethodField()
    patient_telephone = serializers.SerializerMethodField()
    rdv_id = serializers.SerializerMethodField()
    rdv_statut = serializers.SerializerMethodField()
    rdv_type = serializers.SerializerMethodField()
    duree_minutes = serializers.SerializerMethodField()

    class Meta:
        model = Creneau
        fields = '__all__'
        read_only_fields = ['date_creation']

    def get_duree_minutes(self, obj):
        debut = datetime.combine(obj.date_creneau, obj.heure_debut)
        fin = datetime.combine(obj.date_creneau, obj.heure_fin)
        return int((fin - debut).total_seconds() / 60)

    def _get_rdv(self, obj):
        if obj.statut != 'RESERVE':
            return None
        try:
            return obj.rendez_vous
        except RendezVous.DoesNotExist:
            return None

    def get_patient_nom(self, obj):
        rdv = self._get_rdv(obj)
        return rdv.patient.utilisateur.nom_complet if rdv else None

    def get_patient_telephone(self, obj):
        rdv = self._get_rdv(obj)
        return rdv.patient.utilisateur.telephone if rdv else None

    def get_rdv_id(self, obj):
        rdv = self._get_rdv(obj)
        return rdv.id if rdv else None

    def get_rdv_statut(self, obj):
        rdv = self._get_rdv(obj)
        return rdv.statut if rdv else None

    def get_rdv_type(self, obj):
        rdv = self._get_rdv(obj)
        return rdv.type_rdv if rdv else None

    def validate(self, attrs):
        instance = self.instance
        statut = attrs.get('statut', getattr(instance, 'statut', None) if instance else 'DISPONIBLE')

        if instance and instance.statut == 'RESERVE':
            champs_modifies = set(attrs.keys()) - {'note'}
            if champs_modifies - {'statut'} or attrs.get('statut') != 'RESERVE':
                raise serializers.ValidationError({'erreur': MSG_CRENEAU_RESERVE})

        date_creneau = attrs.get('date_creneau', getattr(instance, 'date_creneau', None))
        heure_debut = attrs.get('heure_debut', getattr(instance, 'heure_debut', None))
        heure_fin = attrs.get('heure_fin', getattr(instance, 'heure_fin', None))
        professionnel = attrs.get('professionnel', getattr(instance, 'professionnel', None))

        if heure_debut and heure_fin:
            debut = datetime.combine(date_creneau, parse_time_str(heure_debut))
            fin = datetime.combine(date_creneau, parse_time_str(heure_fin))
            if debut >= fin:
                raise serializers.ValidationError(
                    "L'heure de début doit être avant l'heure de fin."
                )

        if instance and statut == 'BLOQUE' and instance.statut == 'DISPONIBLE':
            return attrs
        if instance and statut == 'DISPONIBLE' and instance.statut == 'BLOQUE':
            return attrs

        if professionnel and date_creneau and heure_debut and heure_fin:
            if chevauche(
                professionnel.id if hasattr(professionnel, 'id') else professionnel,
                date_creneau,
                parse_time_str(heure_debut),
                parse_time_str(heure_fin),
                exclude_pk=instance.pk if instance else None,
            ):
                raise serializers.ValidationError(
                    "Ce créneau chevauche un créneau existant."
                )

        if statut in ('BLOQUE', 'DISPONIBLE') and instance and instance.statut == 'RESERVE':
            raise serializers.ValidationError({'erreur': MSG_CRENEAU_RESERVE})

        return attrs


class PlageCreneauxSerializer(serializers.Serializer):
    date_creneau = serializers.DateField()
    heure_debut = serializers.TimeField()
    heure_fin = serializers.TimeField()
    duree_minutes = serializers.IntegerField(min_value=5, max_value=240)
    pause_minutes = serializers.IntegerField(min_value=0, max_value=60, default=0, required=False)
    recurrence = serializers.ChoiceField(
        choices=[c[0] for c in Creneau.RECURRENCES],
        default='AUCUNE',
        required=False,
    )
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')

    def validate_date_creneau(self, value):
        from datetime import date
        if value < date.today():
            raise serializers.ValidationError("Impossible de créer un créneau pour une date passée.")
        return value

    def validate(self, attrs):
        from datetime import date, datetime
        d = attrs.get('date_creneau')
        h_debut = attrs.get('heure_debut')
        if d == date.today() and h_debut is not None:
            if h_debut <= datetime.now().time():
                raise serializers.ValidationError(
                    {'heure_debut': "L'heure de début est déjà passée pour aujourd'hui."}
                )
        return attrs


class RendezVousSerializer(serializers.ModelSerializer):
    patient_nom = serializers.CharField(
        source='patient.utilisateur.nom_complet', read_only=True
    )
    professionnel_nom = serializers.CharField(
        source='professionnel.utilisateur.nom_complet', read_only=True
    )
    centre_nom = serializers.SerializerMethodField()
    specialite = serializers.CharField(
        source='professionnel.specialite', read_only=True
    )
    teleconsultation_id = serializers.SerializerMethodField()
    creneau_detail = CreneauSerializer(source='creneau', read_only=True)

    class Meta:
        model = RendezVous
        fields = '__all__'
        read_only_fields = ['statut', 'date_creation', 'date_modification']

    def get_centre_nom(self, obj):
        centre = getattr(obj.professionnel, 'centre_sante', None)
        return centre.nom if centre else None

    def get_teleconsultation_id(self, obj):
        try:
            from consultations.models import Teleconsultation

            return Teleconsultation.objects.filter(
                rendez_vous_id=obj.pk
            ).values_list('id', flat=True).first()
        except Exception:
            return None


class RendezVousCreerSerializer(serializers.ModelSerializer):
    class Meta:
        model = RendezVous
        fields = ['professionnel', 'creneau', 'type_rdv', 'motif']

    def validate(self, attrs):
        type_rdv = attrs.get('type_rdv')
        creneau = attrs.get('creneau')

        if not creneau:
            raise serializers.ValidationError(
                "Un créneau est obligatoire pour ce type de rendez-vous."
            )
        if creneau and creneau.statut != 'DISPONIBLE':
            raise serializers.ValidationError(
                "Ce créneau n'est plus disponible."
            )
        return attrs

    def create(self, validated_data):
        creneau = validated_data.get('creneau')
        if creneau:
            validated_data['date_rdv'] = creneau.date_creneau
            validated_data['heure_rdv'] = creneau.heure_debut
        return super().create(validated_data)
