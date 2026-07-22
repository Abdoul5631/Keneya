from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate

from .models import Utilisateur, Patient, ProfessionnelSante
from .patient_utils import get_or_create_patient_profil
from .serializers import (
    InscriptionSerializer, UtilisateurSerializer,
    PatientSerializer, ProfessionnelSerializer,
    ModifierProfilSerializer, ChangerMotDePasseSerializer
)


@api_view(['POST'])
@permission_classes([AllowAny])
def inscription(request):
    serializer = InscriptionSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response({
            'message': 'Compte créé avec succès.',
            'utilisateur': UtilisateurSerializer(user).data,
            'tokens': {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }
        }, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
def connexion(request):
    email    = request.data.get('email')
    password = request.data.get('password')

    if not email or not password:
        return Response(
            {'erreur': 'Email et mot de passe requis.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    user = authenticate(request, username=email, password=password)

    if user is None:
        return Response(
            {'erreur': 'Email ou mot de passe incorrect.'},
            status=status.HTTP_401_UNAUTHORIZED
        )

    if user.statut != 'ACTIF':
        if user.role == 'RESPONSABLE' and user.statut == 'INACTIF':
            return Response(
                {
                    'erreur': (
                        'Votre inscription centre est en attente de validation par '
                        "l'administrateur. Vous recevrez l'accès après vérification "
                        'de vos documents.'
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        if user.role == 'RESPONSABLE' and user.statut == 'SUSPENDU':
            return Response(
                {
                    'erreur': (
                        'Votre demande d\'inscription a été rejetée. '
                        'Contactez l\'administrateur pour plus d\'informations.'
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(
            {'erreur': 'Compte désactivé. Contactez l\'administrateur.'},
            status=status.HTTP_403_FORBIDDEN
        )

    refresh = RefreshToken.for_user(user)

    profil = None
    if user.role == 'PATIENT':
        profil = PatientSerializer(get_or_create_patient_profil(user)).data
    elif user.role in ['PROFESSIONNEL', 'RESPONSABLE']:
        try:
            profil = ProfessionnelSerializer(user.profil_professionnel).data
        except Exception:
            pass

    return Response({
        'message': f'Bienvenue {user.prenom} !',
        'utilisateur': UtilisateurSerializer(user).data,
        'profil': profil,
        'tokens': {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def deconnexion(request):
    try:
        refresh_token = request.data.get('refresh')
        token = RefreshToken(refresh_token)
        token.blacklist()
        return Response({'message': 'Déconnexion réussie.'}, status=status.HTTP_200_OK)
    except Exception:
        return Response({'erreur': 'Token invalide.'}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def mon_profil(request):
    user = request.user

    if request.method == 'GET':
        data = UtilisateurSerializer(user).data
        if user.role == 'PATIENT':
            data['profil'] = PatientSerializer(get_or_create_patient_profil(user)).data
        elif user.role in ['PROFESSIONNEL', 'RESPONSABLE']:
            try:
                data['profil'] = ProfessionnelSerializer(user.profil_professionnel).data
            except Exception:
                data['profil'] = None
        return Response(data)

    elif request.method == 'PUT':
        serializer = ModifierProfilSerializer(user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response({
                'message': 'Profil mis à jour.',
                'utilisateur': UtilisateurSerializer(user).data
            })
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def changer_mot_de_passe(request):
    serializer = ChangerMotDePasseSerializer(data=request.data, context={'request': request})
    if serializer.is_valid():
        request.user.set_password(serializer.validated_data['nouveau_password'])
        request.user.save()
        return Response({'message': 'Mot de passe modifié avec succès.'})
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def liste_utilisateurs(request):
    if request.user.role != 'ADMIN':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        users = Utilisateur.objects.all().order_by('-date_creation')
        return Response(UtilisateurSerializer(users, many=True).data)

    serializer = InscriptionSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        return Response(
            {
                'message': 'Utilisateur créé avec succès.',
                'utilisateur': UtilisateurSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def changer_statut_utilisateur(request, pk):
    if request.user.role != 'ADMIN':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    try:
        user = Utilisateur.objects.get(pk=pk)
    except Utilisateur.DoesNotExist:
        return Response({'erreur': 'Utilisateur introuvable.'}, status=status.HTTP_404_NOT_FOUND)

    statut = request.data.get('statut')
    if statut not in ['ACTIF', 'INACTIF', 'SUSPENDU']:
        return Response({'erreur': 'Statut invalide.'}, status=status.HTTP_400_BAD_REQUEST)

    user.statut = statut
    user.save()
    return Response({'message': f'Statut mis à jour : {statut}'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def liste_professionnels(request):
    """Liste des professionnels de santé (filtrable par centre)."""
    if request.user.role == 'ADMIN':
        qs = ProfessionnelSante.objects.select_related('utilisateur', 'centre_sante').all()
    elif request.user.role == 'PATIENT':
        qs = ProfessionnelSante.objects.select_related(
            'utilisateur', 'centre_sante'
        ).filter(
            utilisateur__statut='ACTIF',
            est_disponible=True,
            centre_sante__isnull=False,
        )
    else:
        qs = ProfessionnelSante.objects.select_related(
            'utilisateur', 'centre_sante'
        ).filter(utilisateur__statut='ACTIF')

    centre_id = request.query_params.get('centre')
    if centre_id:
        qs = qs.filter(centre_sante_id=centre_id)

    data = []
    for pro in qs:
        u = pro.utilisateur
        display_type = 'RESPONSABLE' if u.role == 'RESPONSABLE' else pro.type_professionnel
        specialite = pro.specialite
        if u.role == 'RESPONSABLE' and not specialite:
            specialite = 'Responsable de centre'
        data.append({
            'id': pro.id,
            'utilisateur_id': u.id,
            'nom': u.nom,
            'prenom': u.prenom,
            'nom_complet': u.nom_complet,
            'email': u.email,
            'telephone': u.telephone,
            'specialite': specialite,
            'type': display_type,
            'type_professionnel': display_type,
            'role': u.role,
            'centre_id': pro.centre_sante_id,
            'centre': pro.centre_sante.nom if pro.centre_sante else None,
            'tarif': float(pro.tarif_consultation),
            'tarif_consultation': pro.tarif_consultation,
            'statut': u.statut,
            'est_disponible': pro.est_disponible,
        })
    return Response(data)


@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def modifier_professionnel(request, pk):
    if request.user.role != 'ADMIN':
        return Response({'erreur': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)
    
    try:
        pro = ProfessionnelSante.objects.select_related('utilisateur').get(pk=pk)
    except ProfessionnelSante.DoesNotExist:
        return Response({'erreur': 'Professionnel introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        
    u = pro.utilisateur
    
    # Update user fields
    if 'nom' in request.data:
        u.nom = request.data['nom']
    if 'prenom' in request.data:
        u.prenom = request.data['prenom']
    if 'email' in request.data:
        u.email = request.data['email']
    if 'telephone' in request.data:
        u.telephone = request.data['telephone']
    u.save()
    
    # Update professional fields
    if 'specialite' in request.data:
        pro.specialite = request.data['specialite']
    if 'type' in request.data and u.role != 'RESPONSABLE':
        pro.type_professionnel = request.data['type']
    if 'numero_ordre' in request.data:
        pro.numero_ordre = request.data['numero_ordre']
    if 'centre_id' in request.data:
        pro.centre_sante_id = request.data['centre_id'] if request.data['centre_id'] else None
    if 'tarif' in request.data:
        pro.tarif_consultation = request.data['tarif']
    pro.save()
    
    return Response({'message': 'Professionnel mis à jour avec succès.'})