from rest_framework import serializers

from .models import Allergie, AntecedentMedical, Diagnostic, DossierMedical, ConstanteVitale, Prescription, EtatSante
from .utils import UNITE_PAR_TYPE, libelle_saisi_par


class AllergieSerializer(serializers.ModelSerializer):
    class Meta:
        model = Allergie
        fields = ['id', 'nom']


class AntecedentMedicalSerializer(serializers.ModelSerializer):
    class Meta:
        model = AntecedentMedical
        fields = ['id', 'description']


class DiagnosticSerializer(serializers.ModelSerializer):
    maladie_label = serializers.CharField(source='get_maladie_display', read_only=True)
    professionnel_nom = serializers.CharField(
        source='professionnel.utilisateur.nom_complet', read_only=True
    )

    class Meta:
        model = Diagnostic
        fields = ['id', 'rendez_vous', 'professionnel', 'professionnel_nom',
                  'maladie', 'maladie_label', 'note', 'date_diagnostic']
        read_only_fields = ['id', 'rendez_vous', 'professionnel', 'date_diagnostic', 'maladie_label', 'professionnel_nom']


class ConstanteVitaleSerializer(serializers.ModelSerializer):
    saisi_par = serializers.SerializerMethodField()

    class Meta:
        model = ConstanteVitale
        fields = [
            'id', 'type_constante', 'valeur', 'unite', 'date_mesure',
            'note', 'rendez_vous', 'dossier_medical', 'saisi_par',
        ]
        read_only_fields = ['id', 'dossier_medical', 'date_mesure', 'saisi_par']

    def get_saisi_par(self, obj):
        return libelle_saisi_par(obj)

    def validate(self, attrs):
        type_c = attrs.get('type_constante') or (
            self.instance.type_constante if self.instance else None
        )
        if type_c and not attrs.get('unite'):
            attrs['unite'] = UNITE_PAR_TYPE.get(type_c, '')
        if not attrs.get('unite'):
            raise serializers.ValidationError({'unite': 'Unité requise.'})
        return attrs


class PrescriptionSerializer(serializers.ModelSerializer):
    professionnel_nom = serializers.CharField(
        source='professionnel.utilisateur.nom_complet', read_only=True
    )
    medecin = serializers.CharField(
        source='professionnel.utilisateur.nom_complet', read_only=True
    )

    class Meta:
        model = Prescription
        fields = [
            'id', 'medicament', 'dosage', 'frequence', 'instructions_prise',
            'date_prescription', 'date_fin_traitement', 'renouvellement',
            'rendez_vous', 'professionnel', 'professionnel_nom', 'medecin',
            'dossier_medical',
        ]
        read_only_fields = ['id', 'professionnel', 'date_prescription', 'dossier_medical']


class EtatSanteSerializer(serializers.ModelSerializer):
    emoji = serializers.SerializerMethodField()
    etat_label = serializers.SerializerMethodField()
    prescription_id = serializers.IntegerField(source='prescription.id', read_only=True)
    medicament = serializers.CharField(source='prescription.medicament', read_only=True)
    dosage = serializers.CharField(source='prescription.dosage', read_only=True)
    medecin = serializers.SerializerMethodField()

    class Meta:
        model = EtatSante
        fields = [
            'id', 'prescription_id', 'medicament', 'dosage', 'medecin',
            'etat', 'etat_label', 'commentaire', 'date_declaration', 'emoji',
        ]
        read_only_fields = ['id', 'date_declaration']

    def get_emoji(self, obj):
        return {
            'tres_bien': '😊',
            'bien': '🙂',
            'moyen': '😐',
            'pas_bien': '😔',
            'tres_mal': '😰',
        }.get(obj.etat, '😐')

    def get_etat_label(self, obj):
        return dict(EtatSante.ETATS).get(obj.etat, obj.etat)

    def get_medecin(self, obj):
        try:
            return obj.prescription.professionnel.utilisateur.nom_complet
        except Exception:
            return None


class DossierMedicalSerializer(serializers.ModelSerializer):
    patient_nom = serializers.CharField(
        source='patient.utilisateur.nom_complet', read_only=True
    )
    patient_date_naissance = serializers.DateField(
        source='patient.date_naissance', read_only=True
    )
    patient_sexe = serializers.CharField(
        source='patient.sexe', read_only=True
    )
    patient_ville = serializers.CharField(
        source='patient.ville', read_only=True
    )
    patient_secteur = serializers.CharField(
        source='patient.secteur', read_only=True
    )
    patient_telephone = serializers.CharField(
        source='patient.utilisateur.telephone', read_only=True
    )
    patient_contact_urgence = serializers.CharField(
        source='patient.contact_urgence', read_only=True
    )
    patient_tel_urgence = serializers.CharField(
        source='patient.tel_urgence', read_only=True
    )
    constantes = ConstanteVitaleSerializer(many=True, read_only=True)
    prescriptions = PrescriptionSerializer(many=True, read_only=True)
    etats_sante = EtatSanteSerializer(many=True, read_only=True)
    allergies_list = serializers.SerializerMethodField()
    antecedents_list = serializers.SerializerMethodField()

    def get_allergies_list(self, obj):
        try:
            return AllergieSerializer(obj.allergies_list.all(), many=True).data
        except Exception:
            return []

    def get_antecedents_list(self, obj):
        try:
            return AntecedentMedicalSerializer(obj.antecedents_list.all(), many=True).data
        except Exception:
            return []

    class Meta:
        model = DossierMedical
        fields = [
            'id', 'patient', 'patient_nom', 'groupe_sanguin', 'maladies_chroniques',
            'traitements_en_cours',
            'date_creation', 'date_modification', 'constantes', 'prescriptions',
            'etats_sante', 'allergies_list', 'antecedents_list',
            'patient_date_naissance', 'patient_sexe', 'patient_ville', 'patient_secteur',
            'patient_telephone', 'patient_contact_urgence', 'patient_tel_urgence',
        ]
        read_only_fields = ['id', 'patient', 'date_creation', 'date_modification']


class DossierMedicalUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DossierMedical
        fields = ['groupe_sanguin', 'maladies_chroniques', 'traitements_en_cours']


class EtatSanteCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = EtatSante
        fields = ['prescription', 'etat', 'commentaire']

    def validate_etat(self, value):
        valid = {c[0] for c in EtatSante.ETATS}
        if value not in valid:
            raise serializers.ValidationError('État de santé invalide.')
        return value

    def validate_prescription(self, value):
        from .utils import prescription_est_active

        dossier = self.context.get('dossier')
        if dossier and value.dossier_medical_id != dossier.id:
            raise serializers.ValidationError(
                'Cette prescription ne fait pas partie de votre dossier.'
            )
        if not prescription_est_active(value):
            raise serializers.ValidationError(
                'La déclaration doit être liée à une prescription active.'
            )
        return value
