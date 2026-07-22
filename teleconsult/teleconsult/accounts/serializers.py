from django.core.files.storage import default_storage
from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import Utilisateur, Patient, ProfessionnelSante
from centres.models import CentreSante


class UtilisateurSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Utilisateur
        fields = ['id', 'nom', 'prenom', 'email', 'telephone', 'role', 'statut', 'pays', 'photo', 'date_creation']
        read_only_fields = ['id', 'date_creation']


class InscriptionSerializer(serializers.ModelSerializer):
    password           = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm   = serializers.CharField(write_only=True)
    type_professionnel = serializers.CharField(write_only=True, required=False, default='MEDECIN')
    specialite         = serializers.CharField(write_only=True, required=False, default='Médecine générale')
    date_naissance     = serializers.DateField(write_only=True, required=False, default='2000-01-01')
    sexe               = serializers.CharField(write_only=True, required=False, default='M')
    ville              = serializers.CharField(write_only=True, required=False, default='')
    secteur            = serializers.CharField(write_only=True, required=False, default='')
    centre_nom         = serializers.CharField(write_only=True, required=False, allow_blank=True, default='')
    centre_telephone   = serializers.CharField(write_only=True, required=False, allow_blank=True, default='')
    centre_email       = serializers.EmailField(write_only=True, required=False, allow_blank=True, default='')
    centre_localisation = serializers.CharField(write_only=True, required=False, allow_blank=True, default='')
    document_validite  = serializers.FileField(write_only=True, required=False)
    tarif_consultation = serializers.DecimalField(max_digits=10, decimal_places=2, write_only=True, required=False, default=0.0)
    centre_sante_id    = serializers.IntegerField(write_only=True, required=False, allow_null=True)

    class Meta:
        model  = Utilisateur
        fields = [
            'nom', 'prenom', 'email', 'telephone', 'role',
            'password', 'password_confirm',
            'type_professionnel', 'specialite',
            'date_naissance', 'sexe', 'ville', 'secteur',
            'centre_nom', 'centre_telephone', 'centre_email', 'centre_localisation', 'document_validite',
            'tarif_consultation', 'centre_sante_id'
        ]

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({"password": "Les mots de passe ne correspondent pas."})
        if attrs.get('role') == 'ADMIN':
            raise serializers.ValidationError({"role": "Impossible de créer un compte ADMIN via l'API."})
        if attrs.get('role') == 'RESPONSABLE':
            errors = {}
            if not (attrs.get('nom') or '').strip():
                errors['nom'] = "Le nom du responsable est obligatoire."
            if not (attrs.get('prenom') or '').strip():
                errors['prenom'] = "Le prénom du responsable est obligatoire."
            if not attrs.get('centre_nom'):
                errors['centre_nom'] = "Le nom du centre est obligatoire."
            if not attrs.get('centre_telephone'):
                errors['centre_telephone'] = "Le numero du responsable est obligatoire."
            if not attrs.get('centre_email'):
                errors['centre_email'] = "L'adresse mail du centre est obligatoire."
            if not attrs.get('centre_localisation'):
                errors['centre_localisation'] = "L'adresse du centre est obligatoire."
            if 'document_validite' not in attrs:
                errors['document_validite'] = "Le document de validite est obligatoire."
            if errors:
                raise serializers.ValidationError(errors)
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        password           = validated_data.pop('password')
        type_professionnel = validated_data.pop('type_professionnel', 'MEDECIN')
        specialite         = validated_data.pop('specialite', 'Médecine générale')
        date_naissance     = validated_data.pop('date_naissance', '2000-01-01')
        sexe               = validated_data.pop('sexe', 'M')
        ville              = validated_data.pop('ville', '')
        secteur            = validated_data.pop('secteur', '')
        centre_nom         = validated_data.pop('centre_nom', '')
        centre_telephone   = validated_data.pop('centre_telephone', '')
        centre_email       = validated_data.pop('centre_email', '')
        centre_localisation = validated_data.pop('centre_localisation', '')
        document_validite = validated_data.pop('document_validite', None)
        tarif_consultation = validated_data.pop('tarif_consultation', 0.0)
        centre_sante_id    = validated_data.pop('centre_sante_id', None)

        user = Utilisateur(**validated_data)
        user.set_password(password)
        user.save()

        if user.role == 'PATIENT':
            patient = Patient.objects.create(
                utilisateur=user,
                date_naissance=date_naissance,
                sexe=sexe,
                ville=ville,
                secteur=secteur
            )
            from medical.utils import get_or_create_dossier
            get_or_create_dossier(patient)
        elif user.role in ['PROFESSIONNEL', 'RESPONSABLE']:
            pro = ProfessionnelSante.objects.create(
                utilisateur=user,
                type_professionnel=type_professionnel,
                specialite=specialite,
                tarif_consultation=tarif_consultation,
                centre_sante_id=centre_sante_id
            )
            if user.role == 'RESPONSABLE':
                doc_path = None
                if document_validite:
                    safe_name = document_validite.name.replace(' ', '_')
                    doc_path = default_storage.save(
                        f'documents_validite/{user.id}_{safe_name}',
                        document_validite,
                    )
                centre = CentreSante.objects.create(
                    nom=centre_nom,
                    localisation=centre_localisation,
                    ville=ville or 'Non renseignee',
                    telephone=centre_telephone,
                    email=centre_email,
                    actif=False,
                    responsable=user,
                    document_validite=doc_path,
                    statut_validation='EN_ATTENTE',
                )
                pro.centre_sante = centre
                pro.save(update_fields=['centre_sante_id'])
                user.statut = 'INACTIF'
                user.save(update_fields=['statut'])
        return user


class PatientSerializer(serializers.ModelSerializer):
    utilisateur = UtilisateurSerializer(read_only=True)

    class Meta:
        model  = Patient
        fields = '__all__'


class ProfessionnelSerializer(serializers.ModelSerializer):
    utilisateur = UtilisateurSerializer(read_only=True)

    class Meta:
        model  = ProfessionnelSante
        fields = '__all__'


class ModifierProfilSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Utilisateur
        fields = ['nom', 'prenom', 'telephone', 'photo']


class ChangerMotDePasseSerializer(serializers.Serializer):
    ancien_password  = serializers.CharField(write_only=True)
    nouveau_password = serializers.CharField(write_only=True, validators=[validate_password])
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs['nouveau_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({"nouveau_password": "Les mots de passe ne correspondent pas."})
        return attrs

    def validate_ancien_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Ancien mot de passe incorrect.")
        return value
