from rest_framework.permissions import BasePermission


class EstPatient(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'PATIENT'


class EstProfessionnel(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'PROFESSIONNEL'


class EstResponsable(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'RESPONSABLE'


class EstAdmin(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'ADMIN'


class EstProfessionnelOuAdmin(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ['PROFESSIONNEL', 'ADMIN']


class EstAuthentifie(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated