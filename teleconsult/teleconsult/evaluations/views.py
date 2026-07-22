from datetime import date

from django.db.models import Avg, Count
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response

from accounts.models import ProfessionnelSante
from medical.models import Prescription

from .models import Evaluation, EvaluationPrescription
from .serializers import (
    EvaluationSerializer,
    EvaluationPrescriptionSerializer,
    PrescriptionAEvaluerSerializer,
)


# ── ÉVALUATIONS RDV (existant) ────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def creer_evaluation(request):
    """Créer une évaluation après un RDV terminé."""
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Seul un patient peut évaluer.'}, status=status.HTTP_403_FORBIDDEN)

    serializer = EvaluationSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save(patient=request.user.profil_patient)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([AllowAny])
def evaluations_professionnel(request, professionnel_id):
    """Évaluations RDV d'un professionnel avec sa moyenne."""
    evaluations = Evaluation.objects.filter(
        rendez_vous__professionnel_id=professionnel_id
    ).order_by('-date_evaluation')

    moyenne = evaluations.aggregate(Avg('note'))['note__avg']

    return Response({
        'professionnel_id': professionnel_id,
        'moyenne': round(moyenne, 1) if moyenne else None,
        'nombre_evaluations': evaluations.count(),
        'evaluations': EvaluationSerializer(evaluations, many=True).data,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_evaluations(request):
    """Évaluations RDV données par le patient connecté."""
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    evaluations = Evaluation.objects.filter(
        patient=request.user.profil_patient
    ).order_by('-date_evaluation')
    return Response(EvaluationSerializer(evaluations, many=True).data)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def supprimer_evaluation(request, pk):
    """Supprimer une évaluation (auteur ou admin)."""
    try:
        evaluation = Evaluation.objects.get(pk=pk)
    except Evaluation.DoesNotExist:
        return Response({'erreur': 'Évaluation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if request.user.role != 'ADMIN' and evaluation.patient != request.user.profil_patient:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    evaluation.delete()
    return Response({'message': 'Évaluation supprimée.'}, status=status.HTTP_200_OK)


# ── ÉVALUATIONS PRESCRIPTION ──────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def prescriptions_a_evaluer(request):
    """
    Prescriptions dont le traitement est terminé (date_fin_traitement < today)
    et qui n'ont pas encore été évaluées par le patient.
    """
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = request.user.profil_patient
    except Exception:
        return Response({'erreur': 'Profil patient introuvable.'}, status=status.HTTP_400_BAD_REQUEST)

    prescriptions = (
        Prescription.objects
        .filter(
            dossier_medical__patient=patient,
            date_fin_traitement__isnull=False,
            date_fin_traitement__lt=date.today(),
            evaluation_prescription__isnull=True,
        )
        .select_related('professionnel__utilisateur')
        .order_by('-date_fin_traitement')
    )

    return Response(PrescriptionAEvaluerSerializer(prescriptions, many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def evaluer_prescription(request):
    """
    Créer une évaluation pour une prescription terminée.
    Body: { prescription, note_medecin (1-5), efficacite_traitement, commentaire }
    """
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = request.user.profil_patient
    except Exception:
        return Response({'erreur': 'Profil patient introuvable.'}, status=status.HTTP_400_BAD_REQUEST)

    prescription_id = request.data.get('prescription')
    if not prescription_id:
        return Response({'erreur': 'Le champ prescription est requis.'}, status=status.HTTP_400_BAD_REQUEST)

    # S'assurer que la prescription appartient au patient
    try:
        Prescription.objects.get(pk=prescription_id, dossier_medical__patient=patient)
    except Prescription.DoesNotExist:
        return Response({'erreur': 'Prescription introuvable ou accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    serializer = EvaluationPrescriptionSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save(patient=patient)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_evaluations_prescriptions(request):
    """Historique des évaluations de prescriptions du patient connecté."""
    if request.user.role != 'PATIENT':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        patient = request.user.profil_patient
    except Exception:
        return Response({'erreur': 'Profil patient introuvable.'}, status=status.HTTP_400_BAD_REQUEST)

    evaluations = (
        EvaluationPrescription.objects
        .filter(patient=patient)
        .select_related('prescription__professionnel__utilisateur')
        .order_by('-date_evaluation')
    )
    return Response(EvaluationPrescriptionSerializer(evaluations, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_evaluations_recues(request):
    """
    Évaluations reçues par le professionnel connecté (basées sur les rendez-vous) :
    note moyenne + liste des retours patients.
    """
    if request.user.role != 'PROFESSIONNEL':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        professionnel = request.user.profil_professionnel
    except Exception:
        return Response({'erreur': 'Profil professionnel introuvable.'}, status=status.HTTP_400_BAD_REQUEST)

    evaluations = (
        Evaluation.objects
        .filter(rendez_vous__professionnel=professionnel)
        .select_related('patient__utilisateur', 'rendez_vous')
        .order_by('-date_evaluation')
    )

    agg = evaluations.aggregate(moyenne=Avg('note'), total=Count('id'))
    moyenne = agg['moyenne']

    evals_data = []
    for e in evaluations:
        try:
            patient_nom = e.patient.utilisateur.nom + ' ' + e.patient.utilisateur.prenom
        except Exception:
            patient_nom = 'Patient inconnu'
        evals_data.append({
            'id': e.id,
            'note_medecin': e.note,
            'commentaire': e.commentaire,
            'date_evaluation': e.date_evaluation,
            'patient_nom': patient_nom,
        })

    return Response({
        'moyenne': round(moyenne, 1) if moyenne else None,
        'nombre_evaluations': agg['total'],
        'evaluations': evals_data,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stats_notes_professionnels(request):
    """
    Note moyenne de chaque professionnel calculée sur les évaluations de prescriptions.
    ADMIN → tous les professionnels.
    RESPONSABLE → seulement les professionnels de son centre.
    """
    if request.user.role not in ('ADMIN', 'RESPONSABLE'):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    # Récupérer les IDs de professionnels autorisés pour le RESPONSABLE
    pro_ids_filter = None
    if request.user.role == 'RESPONSABLE':
        try:
            from centres.models import CentreSante
            centre_ids = list(
                CentreSante.objects.filter(responsable=request.user).values_list('id', flat=True)
            )
            pro_ids_filter = list(
                ProfessionnelSante.objects.filter(centre_sante_id__in=centre_ids).values_list('id', flat=True)
            )
        except Exception:
            pro_ids_filter = []

    stats = (
        Evaluation.objects
        .values('rendez_vous__professionnel')
        .annotate(note_moyenne=Avg('note'), nombre_evaluations=Count('id'))
        .order_by('-note_moyenne')
    )

    if pro_ids_filter is not None:
        stats = [r for r in stats if r['rendez_vous__professionnel'] in pro_ids_filter]
    else:
        stats = list(stats)

    result = []
    for row in stats:
        pro_id = row['rendez_vous__professionnel']
        try:
            pro = ProfessionnelSante.objects.select_related('utilisateur').get(pk=pro_id)
            nom_complet = pro.utilisateur.nom + ' ' + pro.utilisateur.prenom
            result.append({
                'professionnel_id': pro_id,
                'nom_complet': nom_complet,
                'specialite': pro.specialite or '',
                'type_professionnel': pro.type_professionnel,
                'note_moyenne': round(row['note_moyenne'], 1),
                'nombre_evaluations': row['nombre_evaluations'],
            })
        except ProfessionnelSante.DoesNotExist:
            pass

    return Response(result)
