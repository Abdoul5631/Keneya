from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import Utilisateur, Patient, ProfessionnelSante


@admin.register(Utilisateur)
class UtilisateurAdmin(UserAdmin):
    list_display  = ['email', 'nom', 'prenom', 'role', 'statut', 'date_creation']
    list_filter   = ['role', 'statut']
    search_fields = ['email', 'nom', 'prenom']
    ordering      = ['-date_creation']
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Informations', {'fields': ('nom', 'prenom', 'telephone', 'pays', 'role', 'statut', 'photo')}),
        ('Permissions', {'fields': ('is_staff', 'is_superuser')}),
    )
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'nom', 'prenom', 'role', 'password1', 'password2'),
        }),
    )


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display  = ['utilisateur', 'sexe', 'groupe_sanguin']
    search_fields = ['utilisateur__nom', 'utilisateur__email']


@admin.register(ProfessionnelSante)
class ProfessionnelAdmin(admin.ModelAdmin):
    list_display  = ['utilisateur', 'type_professionnel', 'specialite', 'centre_sante']
    list_filter   = ['type_professionnel']
    search_fields = ['utilisateur__nom', 'specialite']