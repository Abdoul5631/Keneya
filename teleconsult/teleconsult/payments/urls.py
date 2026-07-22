from django.urls import path
from . import views

urlpatterns = [
    path('',                            views.mes_paiements,              name='mes_paiements'),
    path('tous/',                       views.tous_paiements,             name='tous_paiements'),
    path('initier/',                    views.initier_paiement,           name='initier_paiement'),
    path('<int:pk>/',                   views.detail_paiement,            name='detail_paiement'),
    path('<int:pk>/valider/',           views.valider_paiement,           name='valider_paiement'),
    path('<int:pk>/rembourser/',        views.rembourser_paiement,        name='rembourser_paiement'),
    path('<int:pk>/verifier/',          views.verifier_paiement,          name='verifier_paiement'),
    path('<int:pk>/confirmer/',         views.confirmer_paiement_professionnel, name='confirmer_paiement_professionnel'),

    # LigdiCash
    path('ligdicash/initier/',          views.initier_paiement_ligdicash, name='ligdicash_initier'),
    path('ligdicash/callback/',         views.callback_ligdicash,         name='ligdicash_callback'),
]
