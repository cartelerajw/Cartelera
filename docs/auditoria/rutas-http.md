# Inventario completo del resolvedor HTTP

170 patrones de URL, incluidas rutas Django Admin, aliases y assets de DEBUG. Los patrones dinámicos cubren múltiples recursos. Se complementa con la matriz de reglas por familia; los métodos de Admin se determinan por su vista/operación, no por una clase DRF. HEAD/OPTIONS se indican según la vista; no implican permiso de escritura.

| Patrón | Vista | Métodos declarados de clase |
|---|---|---|
| `` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `panel/` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `api/editores/reuniones/` | `config.editor_reuniones.view` | options, get, post |
| `api/editores/reuniones/guia/` | `config.importar_guia.view` | options, post |
| `api/personas/<int:pk>/asignaciones/` | `config.historial_asignaciones.view` | options, get |
| `api/editores/reuniones/previsualizar/` | `config.editor_reuniones.view` | options, post |
| `api/editores/reuniones/<int:pk>/` | `config.editor_reuniones.view` | options, get, put |
| `api/editores/predicacion/` | `config.editor_predicacion.view` | options, get, post |
| `api/panel/` | `config.panel.view` | options, get |
| `api/panel/<str:nombre>/` | `config.panel.view` | options, get, post |
| `api/panel/<str:nombre>/<int:pk>/` | `config.panel.view` | options, put |
| `admin/` | `django.contrib.admin.sites.index` | Admin/función: ver reglas por operación |
| `admin/login/` | `django.contrib.admin.sites.login` | Admin/función: ver reglas por operación |
| `admin/logout/` | `django.contrib.admin.sites.logout` | Admin/función: ver reglas por operación |
| `admin/password_change/` | `django.contrib.admin.sites.password_change` | Admin/función: ver reglas por operación |
| `admin/password_change/done/` | `django.contrib.admin.sites.password_change_done` | Admin/función: ver reglas por operación |
| `admin/autocomplete/` | `django.contrib.admin.sites.autocomplete_view` | Admin/función: ver reglas por operación |
| `admin/jsi18n/` | `django.contrib.admin.sites.i18n_javascript` | Admin/función: ver reglas por operación |
| `admin/r/<path:content_type_id>/<path:object_id>/` | `django.contrib.contenttypes.views.shortcut` | Admin/función: ver reglas por operación |
| `admin/auth/group/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/auth/group/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/auth/group/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/auth/group/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/auth/group/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/auth/group/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/auth/user/<id>/password/` | `django.contrib.auth.admin.user_change_password` | Admin/función: ver reglas por operación |
| `admin/auth/user/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/auth/user/add/` | `django.contrib.auth.admin.add_view` | Admin/función: ver reglas por operación |
| `admin/auth/user/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/auth/user/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/auth/user/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/auth/user/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/congregacion/persona/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/persona/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/persona/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/persona/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/persona/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/persona/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/congregacion/grupo/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/grupo/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/grupo/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/grupo/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/grupo/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/grupo/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/congregacion/precursor/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/precursor/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/precursor/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/precursor/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/precursor/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/congregacion/precursor/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/reuniones/reunion/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/reunion/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/reunion/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/reunion/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/reunion/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/reunion/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/reuniones/parte/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/parte/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/parte/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/parte/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/parte/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/parte/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/reuniones/apoyo/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/apoyo/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/apoyo/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/apoyo/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/apoyo/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/reuniones/apoyo/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/lugar/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/lugar/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/lugar/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/lugar/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/lugar/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/lugar/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/territorio/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/territorio/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/territorio/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/territorio/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/territorio/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/territorio/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/manzana/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/manzana/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/manzana/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/manzana/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/manzana/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/manzana/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/telefonomanzana/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/telefonomanzana/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/telefonomanzana/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/telefonomanzana/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/telefonomanzana/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/telefonomanzana/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/salida/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/salida/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/salida/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/salida/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/salida/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/salida/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/turnoexhibidor/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/turnoexhibidor/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/turnoexhibidor/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/turnoexhibidor/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/turnoexhibidor/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/turnoexhibidor/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/trabajoterritorial/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/trabajoterritorial/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/trabajoterritorial/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/trabajoterritorial/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/trabajoterritorial/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/trabajoterritorial/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/campania/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/campania/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/campania/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/campania/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/campania/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/campania/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/predicacion/restriccionvisita/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/restriccionvisita/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/restriccionvisita/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/restriccionvisita/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/restriccionvisita/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/predicacion/restriccionvisita/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/organizacion/limpieza/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/limpieza/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/limpieza/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/limpieza/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/limpieza/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/limpieza/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/organizacion/responsabilidad/` | `django.contrib.admin.options.changelist_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/responsabilidad/add/` | `django.contrib.admin.options.add_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/responsabilidad/<path:object_id>/history/` | `django.contrib.admin.options.history_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/responsabilidad/<path:object_id>/delete/` | `django.contrib.admin.options.delete_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/responsabilidad/<path:object_id>/change/` | `django.contrib.admin.options.change_view` | Admin/función: ver reglas por operación |
| `admin/organizacion/responsabilidad/<path:object_id>/` | `django.views.generic.base.view` | get, post, put, patch, delete, head, options, trace |
| `admin/^(?P<app_label>auth\|congregacion\|reuniones\|predicacion\|organizacion)/$` | `django.contrib.admin.sites.app_index` | Admin/función: ver reglas por operación |
| `admin/(?P<url>.*)$` | `django.contrib.admin.sites.catch_all_view` | Admin/función: ver reglas por operación |
| `cuenta/ingresar/` | `django.contrib.auth.views.view` | get, post, put, patch, delete, head, options, trace |
| `cuenta/salir/` | `django.contrib.auth.views.view` | post, options |
| `api/estado/` | `config.views.view` | options, get |
| `api/sesion/` | `config.views.view` | options, get |
| `api/comprobacion/` | `config.views.view` | options, get, post |
| `api/salidas/` | `config.cartelera.view` | options, get |
| `api/salidas/<int:pk>/telefonos/` | `predicacion.telefonos.view` | options, get |
| `api/salidas/pdf/` | `config.pdf_programa.view` | options, get |
| `api/borradores/` | `config.cartelera.view` | options, get |
| `api/exhibidores/` | `config.cartelera.view` | options, get |
| `api/reuniones/` | `config.cartelera.view` | options, get |
| `api/reuniones/siguiente/` | `config.cartelera.view` | options, get |
| `api/limpieza/` | `config.cartelera.view` | options, get |
| `api/grupos/` | `config.cartelera.view` | options, get |
| `api/precursores/` | `config.cartelera.view` | options, get |
| `api/responsabilidades/` | `config.cartelera.view` | options, get |
| `api/territorios/` | `config.cartelera.view` | options, get |
| `api/territorios/actividad/` | `config.mapa.view` | options, get |
| `api/mi-ficha/` | `config.cartelera.view` | options, get |
| `api/permisos/` | `config.permisos.view` | options, get |
| `api/privado/<str:conjunto>/<int:pk>/` | `config.cartelera.view` | options, get |
| `predicacion.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `vida-y-ministerio.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `reunion-publica.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `limpieza.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `publicadores.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `precursores.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `responsabilidades.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `conductores.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `exhibidores.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `datos-publicadores.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `territorios/` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `territorios/index.html` | `config.views.inicio` | Admin/función: ver reglas por operación |
| `^assets/(?P<path>.*)$` | `django.views.static.serve` | Admin/función: ver reglas por operación |
