# Patrones HTTP inventariados — 18/11/2026

171 patrones extraídos del resolvedor actual en configuración local. Los métodos de clases son los declarados, no una autorización. Ver [reglas y pruebas por familia](seguridad-http.md).

| Patrón | Vista | Métodos declarados |
|---|---|---|
| `/` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/panel/` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/api/editores/reuniones/` | `config.editor_reuniones.view` | post, get, options |
| `/api/editores/reuniones/guia/` | `config.importar_guia.view` | post, options |
| `/api/personas/<int:pk>/asignaciones/` | `config.historial_asignaciones.view` | options, get |
| `/api/editores/reuniones/previsualizar/` | `config.editor_reuniones.view` | post, options |
| `/api/editores/reuniones/<int:pk>/` | `config.editor_reuniones.view` | put, get, options |
| `/api/editores/predicacion/` | `config.editor_predicacion.view` | post, get, options |
| `/api/panel/` | `config.panel.view` | options, get |
| `/api/panel/<str:nombre>/` | `config.panel.view` | post, get, options |
| `/api/panel/<str:nombre>/<int:pk>/` | `config.panel.view` | put, options |
| `/admin/` | `django.contrib.admin.sites.index` | Función/Admin: consultar reglas por operación |
| `/admin/login/` | `django.contrib.admin.sites.login` | Función/Admin: consultar reglas por operación |
| `/admin/logout/` | `django.contrib.admin.sites.logout` | Función/Admin: consultar reglas por operación |
| `/admin/password_change/` | `congregacion.admin.password_change_coordinado` | Función/Admin: consultar reglas por operación |
| `/admin/password_change/done/` | `django.contrib.admin.sites.password_change_done` | Función/Admin: consultar reglas por operación |
| `/admin/autocomplete/` | `django.contrib.admin.sites.autocomplete_view` | Función/Admin: consultar reglas por operación |
| `/admin/jsi18n/` | `django.contrib.admin.sites.i18n_javascript` | Función/Admin: consultar reglas por operación |
| `/admin/r/<path:content_type_id>/<path:object_id>/` | `django.contrib.contenttypes.views.shortcut` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/persona/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/persona/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/persona/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/persona/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/persona/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/persona/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/congregacion/grupo/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/grupo/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/grupo/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/grupo/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/grupo/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/grupo/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/congregacion/precursor/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/precursor/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/precursor/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/precursor/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/precursor/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/congregacion/precursor/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/auth/user/<id>/password/` | `congregacion.admin.user_change_password` | Función/Admin: consultar reglas por operación |
| `/admin/auth/user/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/user/add/` | `django.contrib.auth.admin.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/user/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/user/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/user/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/user/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/auth/group/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/group/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/group/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/group/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/group/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/auth/group/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/reuniones/reunion/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/reunion/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/reunion/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/reunion/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/reunion/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/reunion/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/reuniones/parte/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/parte/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/parte/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/parte/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/parte/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/parte/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/reuniones/apoyo/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/apoyo/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/apoyo/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/apoyo/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/apoyo/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/reuniones/apoyo/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/lugar/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/lugar/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/lugar/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/lugar/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/lugar/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/lugar/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/territorio/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/territorio/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/territorio/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/territorio/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/territorio/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/territorio/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/manzana/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/manzana/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/manzana/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/manzana/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/manzana/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/manzana/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/telefonomanzana/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/telefonomanzana/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/telefonomanzana/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/telefonomanzana/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/telefonomanzana/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/telefonomanzana/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/salida/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/salida/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/salida/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/salida/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/salida/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/salida/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/turnoexhibidor/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/turnoexhibidor/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/turnoexhibidor/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/turnoexhibidor/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/turnoexhibidor/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/turnoexhibidor/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/trabajoterritorial/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/trabajoterritorial/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/trabajoterritorial/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/trabajoterritorial/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/trabajoterritorial/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/trabajoterritorial/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/campania/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/campania/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/campania/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/campania/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/campania/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/campania/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/predicacion/restriccionvisita/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/restriccionvisita/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/restriccionvisita/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/restriccionvisita/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/restriccionvisita/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/predicacion/restriccionvisita/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/organizacion/limpieza/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/limpieza/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/limpieza/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/limpieza/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/limpieza/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/limpieza/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/organizacion/responsabilidad/` | `config.admin_integridad.changelist_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/responsabilidad/add/` | `django.contrib.admin.options.add_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/responsabilidad/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/responsabilidad/<path:object_id>/delete/` | `config.admin_integridad.delete_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/responsabilidad/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Función/Admin: consultar reglas por operación |
| `/admin/organizacion/responsabilidad/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `/admin/^(?P<app_label>congregacion\|auth\|reuniones\|predicacion\|organizacion)/$` | `django.contrib.admin.sites.app_index` | Función/Admin: consultar reglas por operación |
| `/admin/(?P<url>.*)$` | `django.contrib.admin.sites.catch_all_view` | Función/Admin: consultar reglas por operación |
| `/cuenta/ingresar/` | `django.contrib.auth.views.view` | get, post, put, patch, delete, head, options, trace |
| `/cuenta/salir/` | `django.contrib.auth.views.view` | post, options |
| `/api/estado/` | `config.views.view` | options, get |
| `/api/sesion/` | `config.views.view` | options, get |
| `/api/comprobacion/` | `config.views.view` | post, get, options |
| `/api/salidas/` | `config.cartelera.view` | options, get |
| `/api/salidas/<int:pk>/telefonos/` | `predicacion.telefonos.view` | options, get |
| `/api/salidas/pdf/` | `config.pdf_programa.view` | options, get |
| `/api/borradores/` | `config.cartelera.view` | options, get |
| `/api/exhibidores/` | `config.cartelera.view` | options, get |
| `/api/reuniones/` | `config.cartelera.view` | options, get |
| `/api/reuniones/siguiente/` | `config.cartelera.view` | options, get |
| `/api/limpieza/` | `config.cartelera.view` | options, get |
| `/api/grupos/` | `config.cartelera.view` | options, get |
| `/api/precursores/` | `config.cartelera.view` | options, get |
| `/api/responsabilidades/` | `config.cartelera.view` | options, get |
| `/api/territorios/` | `config.cartelera.view` | options, get |
| `/api/territorios/actividad/` | `config.mapa.view` | options, get |
| `/api/mi-ficha/` | `config.cartelera.view` | options, get |
| `/api/permisos/` | `config.permisos.view` | options, get |
| `/api/privado/<str:conjunto>/<int:pk>/` | `config.cartelera.view` | options, get |
| `/predicacion.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/vida-y-ministerio.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/reunion-publica.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/limpieza.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/publicadores.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/precursores.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/responsabilidades.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/conductores.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/exhibidores.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/datos-publicadores.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/territorios/` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/territorios/index.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/territorios/mapa.html` | `config.views.inicio` | Función/Admin: consultar reglas por operación |
| `/^assets/(?P<path>.*)$` | `django.views.static.serve` | Función/Admin: consultar reglas por operación |
