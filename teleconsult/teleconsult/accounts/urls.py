from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    # Auth
    path('register/',           views.inscription,          name='inscription'),
    path('login/',              views.connexion,             name='connexion'),
    path('logout/',             views.deconnexion,           name='deconnexion'),
    path('token/refresh/',      TokenRefreshView.as_view(),  name='token_refresh'),

    # Profil
    path('me/',                 views.mon_profil,            name='mon_profil'),
    path('me/password/',        views.changer_mot_de_passe,  name='changer_password'),

    # Professionnels
    path('professionnels/',     views.liste_professionnels,  name='liste_professionnels'),
    path('professionnels/<int:pk>/', views.modifier_professionnel, name='modifier_professionnel'),

    # Admin
    path('utilisateurs/',       views.liste_utilisateurs,    name='liste_utilisateurs'),
    path('utilisateurs/<int:pk>/statut/', views.changer_statut_utilisateur, name='changer_statut'),
]