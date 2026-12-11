"""Archivos públicos para la revisión loopback, con DEBUG desactivado."""
from django.conf import settings
from django.urls import re_path
from django.views.static import serve
from config.urls import urlpatterns as base

urlpatterns = list(base) + [
    re_path(r'^assets/(?P<path>.*)$', serve, {'document_root': settings.FRONTEND_DIST / 'assets'}),
    re_path(r'^static/(?P<path>.*)$', serve, {'document_root': settings.STATIC_ROOT}),
]
