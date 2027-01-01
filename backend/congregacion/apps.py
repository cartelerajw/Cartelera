from django.apps import AppConfig


class CongregacionConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "congregacion"
    verbose_name = "Congregación"

    def ready(self):
        from . import vigencia_participaciones, vigencia_recuperacion  # noqa: F401
