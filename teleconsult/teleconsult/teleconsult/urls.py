from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/',        include('accounts.urls')),
    path('api/centres/',     include('centres.urls')),
    path('api/appointments/', include('appointments.urls')),
    path('api/consultations/', include('consultations.urls')),
    path('api/medical/',     include('medical.urls')),
    path('api/payments/',    include('payments.urls')),
    path('api/evaluations/', include('evaluations.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)