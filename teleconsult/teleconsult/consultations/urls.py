from django.urls import path
from . import views

urlpatterns = [
    # Téléconsultation
    path('',                            views.mes_teleconsultations,        name='mes_teleconsultations'),
    path('rdv/<int:rdv_id>/',           views.teleconsultation_par_rdv,     name='teleconsultation_par_rdv'),
    path('rdv/<int:rdv_id>/rejoindre/', views.rejoindre_teleconsultation,   name='rejoindre_teleconsultation'),
    path('creer/<int:rdv_id>/',         views.creer_teleconsultation,       name='creer_teleconsultation'),
    path('<int:pk>/',                   views.detail_teleconsultation,      name='detail_teleconsultation'),
    path('<int:pk>/demarrer/',          views.demarrer_teleconsultation,    name='demarrer_teleconsultation'),
    path('<int:pk>/terminer/',          views.terminer_teleconsultation,    name='terminer_teleconsultation'),
    path('<int:pk>/upload-video/',      views.upload_video,                 name='upload_video'),
    path('<int:pk>/video/',             views.servir_video,                 name='servir_video'),

    # Messages
    path('<int:tc_id>/messages/',       views.liste_messages,               name='liste_messages'),
    path('<int:tc_id>/messages/envoyer/', views.envoyer_message,            name='envoyer_message'),
    path('<int:tc_id>/messages/lus/',   views.marquer_lu,                   name='marquer_lu'),
]