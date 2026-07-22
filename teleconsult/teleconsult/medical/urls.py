from django.urls import path
from . import views
from . import stats_views

urlpatterns = [
    # Dossier médical
    path('dossier/', views.mon_dossier, name='mon_dossier'),
    path('dossier/<int:patient_id>/', views.dossier_patient, name='dossier_patient'),
    path('patient/<int:patient_id>/contexte/', views.contexte_patient, name='contexte_patient'),
    path('constantes/<int:patient_id>/ajouter/', views.ajouter_constante, name='ajouter_constante'),
    path('constantes/<int:patient_id>/', views.historique_constantes, name='historique_constantes'),
    path('prescriptions/', views.mes_prescriptions, name='mes_prescriptions'),
    path('prescriptions/<int:patient_id>/ajouter/', views.ajouter_prescription, name='ajouter_prescription'),
    path('prescriptions/<int:patient_id>/', views.prescriptions_patient, name='prescriptions_patient'),
    path('etats-sante/', views.etats_sante, name='etats_sante'),
    path('etats-sante/<int:patient_id>/', views.etats_sante_patient, name='etats_sante_patient'),

    # Diagnostics
    path('diagnostics/rdv/<int:rdv_id>/', stats_views.diagnostics_rdv, name='diagnostics_rdv'),
    path('diagnostics/<int:pk>/supprimer/', stats_views.supprimer_diagnostic, name='supprimer_diagnostic'),

    # Allergies
    path('allergies/<int:patient_id>/ajouter/', views.ajouter_allergie, name='ajouter_allergie'),
    path('allergies/<int:patient_id>/<int:pk>/supprimer/', views.supprimer_allergie, name='supprimer_allergie'),

    # Antécédents médicaux
    path('antecedents/<int:patient_id>/ajouter/', views.ajouter_antecedent, name='ajouter_antecedent'),
    path('antecedents/<int:patient_id>/<int:pk>/supprimer/', views.supprimer_antecedent, name='supprimer_antecedent'),

    # Statistiques épidémiologiques
    path('stats/resume/', stats_views.stats_resume, name='stats_resume'),
    path('stats/top-maladies/', stats_views.stats_top_maladies, name='stats_top_maladies'),
    path('stats/evolution/', stats_views.stats_evolution, name='stats_evolution'),
    path('stats/par-secteur/', stats_views.stats_par_secteur, name='stats_par_secteur'),
    path('stats/consultations-par-centre/', stats_views.stats_consultations_par_centre, name='stats_consultations_par_centre'),
    path('stats/filtres/', stats_views.stats_filtres, name='stats_filtres'),
]
