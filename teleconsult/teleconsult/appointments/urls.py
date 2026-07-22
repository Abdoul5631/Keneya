from django.urls import path
from . import views

urlpatterns = [
    # Créneaux
    path('creneaux/',                           views.mes_creneaux,         name='mes_creneaux'),
    path('creneaux/plage/',                     views.creer_plage_creneaux, name='creer_plage_creneaux'),
    path('creneaux/creer/',                     views.creer_creneau,        name='creer_creneau'),
    path('creneaux/<int:pk>/',                  views.modifier_creneau,     name='modifier_creneau'),
    path('creneaux/<int:pk>/detail/',           views.detail_creneau,       name='detail_creneau'),
    path('creneaux/disponibles/<int:professionnel_id>/', views.creneaux_disponibles, name='creneaux_disponibles'),

    # Recherche professionnels disponibles
    path('professionnels-disponibles/',         views.professionnels_disponibles, name='professionnels_disponibles'),

    # Rendez-vous
    path('rdv/',                                views.mes_rendez_vous,      name='mes_rdv'),
    path('rdv/prendre/',                        views.prendre_rendez_vous,  name='prendre_rdv'),
    path('rdv/<int:pk>/',                       views.detail_rendez_vous,   name='detail_rdv'),
    path('rdv/<int:pk>/statut/',                views.changer_statut_rdv,   name='statut_rdv'),
]