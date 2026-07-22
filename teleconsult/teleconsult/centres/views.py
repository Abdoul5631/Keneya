from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response

from accounts.models import Utilisateur

from .models import CentreSante
from .serializers import CentreSanteSerializer


def _est_admin(user):
    return user.is_authenticated and getattr(user, 'role', '') == 'ADMIN'


@api_view(['GET'])
@permission_classes([AllowAny])
def liste_centres(request):
    if _est_admin(request.user):
        centres = CentreSante.objects.select_related('responsable').all().order_by('-date_demande', 'nom')
    else:
        centres = CentreSante.objects.filter(
            actif=True,
            statut_validation='VALIDE',
        ).order_by('nom')
    serializer = CentreSanteSerializer(
        centres, many=True, context={'request': request}
    )
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([AllowAny])
def detail_centre(request, pk):
    try:
        if _est_admin(request.user):
            centre = CentreSante.objects.select_related('responsable').get(pk=pk)
        else:
            centre = CentreSante.objects.get(pk=pk, actif=True, statut_validation='VALIDE')
    except CentreSante.DoesNotExist:
        return Response({'erreur': 'Centre introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(CentreSanteSerializer(centre, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def creer_centre(request):
    if not _est_admin(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
    serializer = CentreSanteSerializer(data=data, context={'request': request})
    if serializer.is_valid():
        centre = serializer.save(
            statut_validation='VALIDE',
            actif=data.get('actif', True),
        )
        return Response(
            CentreSanteSerializer(centre, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def modifier_centre(request, pk):
    if getattr(request.user, 'role', '') not in ['ADMIN', 'RESPONSABLE']:
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        centre = CentreSante.objects.get(pk=pk)
    except CentreSante.DoesNotExist:
        return Response({'erreur': 'Centre introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'PUT':
        serializer = CentreSanteSerializer(
            centre, data=request.data, partial=True, context={'request': request}
        )
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    centre.actif = False
    centre.save()
    return Response({'message': 'Centre désactivé.'}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def valider_centre(request, pk):
    """Admin : valide le centre et active le compte responsable."""
    if not _est_admin(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        centre = CentreSante.objects.select_related('responsable').get(pk=pk)
    except CentreSante.DoesNotExist:
        return Response({'erreur': 'Centre introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    if centre.statut_validation == 'VALIDE' and centre.actif:
        return Response({'message': 'Ce centre est déjà validé.'})

    centre.statut_validation = 'VALIDE'
    centre.actif = True
    centre.motif_rejet = None
    centre.save(update_fields=['statut_validation', 'actif', 'motif_rejet'])

    if centre.responsable_id:
        Utilisateur.objects.filter(pk=centre.responsable_id).update(statut='ACTIF')

    return Response({
        'message': 'Centre validé. Le responsable peut se connecter.',
        'centre': CentreSanteSerializer(centre, context={'request': request}).data,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def rejeter_centre(request, pk):
    """Admin : rejette la demande (documents non conformes)."""
    if not _est_admin(request.user):
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    motif = (request.data.get('motif') or '').strip()
    if not motif:
        return Response(
            {'erreur': 'Veuillez indiquer le motif du rejet.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        centre = CentreSante.objects.select_related('responsable').get(pk=pk)
    except CentreSante.DoesNotExist:
        return Response({'erreur': 'Centre introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    centre.statut_validation = 'REJETE'
    centre.actif = False
    centre.motif_rejet = motif
    centre.save(update_fields=['statut_validation', 'actif', 'motif_rejet'])

    if centre.responsable_id:
        Utilisateur.objects.filter(pk=centre.responsable_id).update(statut='SUSPENDU')

    return Response({
        'message': 'Demande rejetée.',
        'centre': CentreSanteSerializer(centre, context={'request': request}).data,
    })
