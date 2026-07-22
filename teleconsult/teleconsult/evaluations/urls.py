from django.urls import path
from . import views

urlpatterns = [
    # Évaluations RDV (existant)
    path('',                                      views.mes_evaluations,            name='mes_evaluations'),
    path('creer/',                                views.creer_evaluation,           name='creer_evaluation'),
    path('professionnel/<int:professionnel_id>/', views.evaluations_professionnel,  name='evaluations_professionnel'),
    path('<int:pk>/supprimer/',                   views.supprimer_evaluation,       name='supprimer_evaluation'),

    # Évaluations prescription
    path('prescriptions/a-evaluer/',              views.prescriptions_a_evaluer,         name='prescriptions_a_evaluer'),
    path('prescriptions/evaluer/',                views.evaluer_prescription,             name='evaluer_prescription'),
    path('prescriptions/mes-evaluations/',        views.mes_evaluations_prescriptions,   name='mes_evaluations_prescriptions'),
    path('prescriptions/mes-retours/',            views.mes_evaluations_recues,          name='mes_evaluations_recues'),
    path('prescriptions/stats-admin/',            views.stats_notes_professionnels,      name='stats_notes_professionnels'),
]
