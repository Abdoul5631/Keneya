from django.urls import path
from . import views

urlpatterns = [
    path('', views.liste_centres, name='liste_centres'),
    path('creer/', views.creer_centre, name='creer_centre'),
    path('<int:pk>/', views.detail_centre, name='detail_centre'),
    path('<int:pk>/modifier/', views.modifier_centre, name='modifier_centre'),
    path('<int:pk>/valider/', views.valider_centre, name='valider_centre'),
    path('<int:pk>/rejeter/', views.rejeter_centre, name='rejeter_centre'),
]