# Entrega 1: privacidad de Predicación e integridad de Django Admin

19/10/2026, America/Montevideo. Correcciones limitadas a **SEC-01 y DAT-01**, autorizadas por el usuario después de la auditoría. No se implementaron los hallazgos de robustez, rendimiento ni estética. Vida y Ministerio sigue pendiente de validación operativa; no se declara producción.

## Evidencia confirmada antes de modificar

Fuentes contrastadas: [informe integral](auditoria/informe-integral-2026-10-19.md), [matriz de seguridad](auditoria/matriz-seguridad.md) e [inventario de campos](auditoria/campos-publicos.md).

- **SEC-01:** `config/editor_predicacion.py` construía el documento con todos los CAMPOS y solo exigía view de salida/persona/lugar/territorio. Panel y SalidaAdmin también entregaban acceso virtual, contactos y notas privadas sin consultar el permiso privado. El endpoint privado dedicado sí lo exigía, de modo que existían vías alternativas. Las fichas relacionadas de lugares/territorios/trabajos/restricciones podían exponer los campos restringidos por sus permisos de modelo.
- **DAT-01:** los formularios de Django Admin guardaban un documento completo sin la versión leída al abrirlo. El segundo formulario podía restaurar valores anteriores silenciosamente. La versión If-Match del panel no alcanzaba a Admin; además había que incluir relaciones/inlines y coordinar la comparación con la escritura.

La reproducción y todas las regresiones usan personas, cuentas y secretos ficticios en bases aisladas. No se utilizó contenido privado operativo para probar exposición.

## Corrección de privacidad

La política de `predicacion/privacidad.py` centraliza el permiso existente **predicacion.consultar_informacion_privada** y los campos correspondientes. No crea permisos ni los concede a usuarios. Tener view/add/change de una salida sigue siendo distinto de poder consultar/modificar sus campos privados.

| Superficie | Comportamiento corregido |
|---|---|
| Editor semanal GET y respuestas de guardado | Omite notas_privadas, telefono_conductor, telefono_auxiliar y acceso_virtual sin permiso. El catálogo informa puede_privado para la interfaz. |
| Escritura semanal | Envío explícito de un campo privado sin permiso devuelve403, incluso vacío o idéntico. Omitirlo conserva el existente; en alta permanece su valor vacío predeterminado. Usuarios privados autorizados pueden editar, omitir o borrar explícitamente con sus permisos operativos habituales. |
| Versión del documento | Sigue cubriendo los privados aunque se omitan del DTO. Se entrega como HMAC, sin permitir probar un secreto mediante un hash sin clave. Cambio oculto concurrente causa409. |
| Panel | Formularios, iniciales y registros omiten campos privados; rechaza envíos explícitos no autorizados y conserva la información omitida. Versiones cubren los valores ocultos con HMAC. No permite buscar por campos privados sin permiso. |
| Admin | Oculta campos privados y rechaza POST forjado sin autorización. También bloquea filtros URL hacia privados, incluidos los de modelos relacionados (por ejemplo lugar__direccion). Restricciones, cuyo contenido esencial es privado, requieren permiso privado además de los permisos de tarea; no se muestran como catálogo abierto. |
| React | Oculta Información restringida y omite sus cuatro campos al enviar si la cuenta carece de autorización; la comprobación vinculante sigue en Django. No se cambiaron estilos. |

Lugares: dirección/enlace; territorios: enlaces privados; trabajos: notas privadas; restricciones: dirección/notas. Los nombres públicos y los campos de consulta aprobados siguen públicos. **Salida.notas continúa siendo pública** en cartelera, API, previa y PDF: SEC-02 no se cambió en esta entrega.

**Teléfonos por manzana sin cambios:** el permiso privado general, staff y superusuario no eluden la regla del conductor asignado activo, salida telefónica publicada y día correspondiente en Montevideo. No se incorporaron números a DTO públicos, formularios semanales, historial o PDF.

La auditoría de los guardados conserva su mecanismo actual. No se guardan los valores privados en mensajes de auditoría ni errores. El acceso privado a un publicado sigue siendo legítimo para quien ya tiene el permiso; no concede permisos de escritura ni lectura de borradores por sí solo.

## Corrección de concurrencia

`config/admin_integridad.py` incorpora un campo oculto **version_admin**, con una huella HMAC del registro, sus M2M y relaciones inversas; en reunión incluye también los puestos de las partes. No añade columnas, tablas ni un sistema de versiones paralelas. La auditoría no se incluye como si fuera contenido editable del registro.

Al enviar un formulario, antes de guardar se compara la versión recibida con la actual. Si falta, fue alterada o quedó obsoleta, el formulario es inválido: no se guardan el padre, inlines, relaciones ni auditoría de una operación que no ocurrió. Se devuelve el formulario ligado a los datos enviados con un mensaje comprensible. **No se actualiza silenciosamente el token obsoleto ni se fusionan valores.** El responsable puede revisar/copiar lo que preparó y abrir la versión actual en otra pestaña.

La comparación y el guardado comparten un mutex transaccional PostgreSQL (`pg_advisory_xact_lock`) con panel y editores. Se mantienen los bloqueos existentes de reuniones/salidas; el orden común evita que una escritura se interponga entre verificar y guardar. Admin coordina también sus eliminaciones y acciones POST para que no se interpongan en esos guardados. Esto no transforma una acción explícita de eliminación en una edición versionada.

Se conectó a los Admin de las cuatro apps de negocio, sus inlines y los formularios estándar de UserAdmin/GroupAdmin, conservando sus permisos/validaciones originales. También se coordinan las vistas dedicadas de cambio de contraseña, y el POST de Admin bloquea la fila del objeto. Las confirmaciones de eliminación de modelos con campos privados requieren permiso privado para no mostrar relaciones restringidas. La vinculación de cuenta de Persona sigue exigiendo auth.change_user. No se otorgó delete general ni se cambiaron grupos funcionales.

## Archivos y rutas

| Archivos | Motivo |
|---|---|
| `backend/predicacion/privacidad.py` (nuevo) | Política privada compartida, sin modificar teléfonos. |
| `backend/predicacion/admin_privacidad.py` (nuevo) | Lecturas/formularios/filtros/POST privados de Admin. |
| `backend/config/admin_integridad.py` (nuevo) | Token opaco, snapshot de relaciones y rechazo anterior a la escritura. |
| `backend/config/editor_predicacion.py` | DTO filtrado, escrituras/omisión y versión privada; coordinación transaccional. |
| `backend/config/panel.py` | Filtrado privado, versiones, búsqueda y mutex compartido. |
| `backend/{congregacion,organizacion,predicacion,reuniones}/admin.py` | Conectar controles sin retirar funciones existentes. |
| `frontend/src/components/EditorPredicacion.tsx` | Presentación y envío de campos privados según capacidad del servidor. |
| `backend/config/test_p0_seguridad.py` (nuevo) | Diecisiete regresiones P0. |
| `backend/config/test_{panel,cartelera,privacidad_reuniones,puestos_requeridos}.py` | Adaptar fixtures legítimos a campos privados autorizados y tokens de formularios realmente abiertos; no dar permisos operativos. |

Rutas afectadas: `/api/editores/predicacion/`, `/api/panel/<tarea>/`, `/api/panel/<tarea>/<id>/` y formularios/consultas de `/admin/` de los modelos afectados. Los endpoints públicos, privados dedicados y teléfonos mantienen su contrato. No se añadieron endpoints.

## Pruebas nuevas y resultados

Diecisiete pruebas nuevas, en `config/test_p0_seguridad.py`:

1. Lectura de editor/panel/Admin con y sin permiso privado.
2. Envío explícito vacío/idéntico/nuevo rechazado y omisión conservada.
3. Usuario privado modifica, omite y borra explícitamente.
4. Panel, Admin y filtros relacionados no eluden autorización.
5. Cambio privado invalida versión y previa no lo devuelve.
6. Admin conserva privados omitidos y catálogos no los filtran.
7. API pública y texto extraído del PDF sin secretos; notas públicas conservadas.
8. Lector sin staff y perfil sin permisos no adquieren acceso privado.
9. Dos sesiones Admin: segundo guardado obsoleto rechazado, datos enviados conservados, auditoría sin escritura parcial.
10. Token omitido o manipulado no guarda.
11. Cambio desde panel invalida el formulario abierto en Admin.
12. Altas de integrantes y cambios M2M invalidan el formulario; no se guarda parcialmente el padre.
13. Cambio de clasificación o participante de un puesto invalida reunión/parte.
14. Formulario estándar de cuenta rechaza una versión obsoleta.
15. Dos conexiones PostgreSQL reales: una transacción escribe y retiene el mutex; el segundo guardado espera y después rechaza el snapshot viejo, sin borrar el cambio confirmado.
16. Confirmación de eliminación sin permiso privado rechazada, sin revelar relaciones ni eliminar registros.
17. Cambio dedicado de contraseña ficticia invalida el formulario de cuenta previo; no puede restaurar la contraseña anterior.

Resultados ejecutados:

| Comprobación | Resultado |
|---|---|
| Suite Django completa | **156/156 OK**, base del runner aislada; incluye regresiones C01/A02 y teléfonos. Última suite completa27,539s. |
| PDF P0 ampliado | Prueba específica aprobada después de incorporar la extracción textual con pypdfium2 ya instalado. Notas públicas presentes, secretos ausentes. |
| Matriz repetida | **657 peticiones / nueve perfiles**, cero exposición de marcadores privados a perfiles negativos, sin500 en esa batería. Teléfonos únicamente para conductor de hoy. |
| TypeScript/Vite | Compilación aprobada; no dependencias nuevas. |
| Frontend | Calendario1/1 y formularios4/4 OK. |
| Esquema | `makemigrations --check --dry-run`: sin cambios; `migrate --check`: sin pendientes, usando la base de auditoría. **No se crearon ni aplicaron migraciones.** |
| Navegador | Editor Predicación sin permiso: controles y campos privados ausentes. Admin: conflicto visible, texto enviado intacto y dato del otro responsable conservado en la base ficticia. |

Los primeros ensayos revelaron fixtures antiguos que enviaban campos privados sin autorización o POST Admin sin la versión del GET. Se actualizaron a los contratos nuevos y se repitió la suite; no se desactivaron las validaciones para mantenerlos verdes.

Evidencia local ignorada por Git: `output/playwright/p0-suite-definitiva.log`, `p0-matriz-resumen.json`, `p0-matriz.log`, `p0-ui-privacidad.log`, `p0-admin-navegador.log` y capturas P0 con datos ficticios. La matriz histórica del informe de auditoría se conserva como evidencia anterior: sus exposiciones describen el defecto original, no el estado corregido.

## Datos operativos y límites

No se ejecutaron importaciones, conciliaciones ni cambios sobre registros/cuentas/permisos operativos. La suite usó la base de tests de Django; la matriz y el navegador la base exclusiva `cartelera_auditoria_20261019`. Los únicos permisos añadidos durante pruebas pertenecen a usuarios ficticios dentro de esas bases. No se publicaron programas reales ni se inspeccionaron secretos operativos para probar exposición.

No hay cambios de esquema, dependencias, CSS, portada, límites PDF, alias de mapa ni consultas N+1. No se desplegó, configuró Oracle, hizo commit o push. El entorno ficticio se retira al cerrar la entrega y se conserva solo evidencia privada ignorada.

Cierre realizado: base y cuentas ficticias retiradas, credencial eliminada, navegador y servicios18001/15174 cerrados. Django local8000 se reinició para cargar las correcciones conjuntamente con React. No se ejecutaron migraciones ni comandos de datos sobre la base operativa.

Riesgos residuales:

- El mutex serializa escrituras administrativas y los snapshots de formularios: prioriza integridad en esta aplicación de poco tráfico. Puede producir esperas si crece mucho la concurrencia. No se agregó infraestructura para resolver un problema todavía no demostrado.
- Snapshots de relaciones son conservadores: cambios relacionados pueden exigir revisar/reabrir aunque el usuario editara otro campo. No existe fusión automática ni recuperación de cambios si se fuerza el cierre del navegador.
- Los tokens del editor/panel y formularios abiertos antes de la actualización deben reabrirse. Un token obsoleto no autoriza reintentar sobre una versión nueva sin revisar.
- La protección de formularios no sustituye las validaciones de operaciones externas que escriban directamente por SQL/ORM saltándose los servicios. Las acciones explícitas de eliminación y el cambio dedicado de contraseña conservan su semántica estándar y se coordinan transaccionalmente, sin prometer versionado paralelo de esos flujos.
- El riesgo semántico de texto sensible en campos públicos (SEC-02) y los hallazgos P1/P2 siguen pendientes de aprobación; la suite no es una certificación completa de seguridad o usabilidad.

## Seguimiento

| Hallazgo | Estado después de esta entrega |
|---|---|
| SEC-01 | **Corregido y verificado para las rutas inventariadas y escenarios evaluados.** Sin permisos concedidos automáticamente. |
| DAT-01 | **Corregido y verificado en formularios de edición, relaciones y concurrencia real de conexiones.** Sin escrituras parciales ni fusión. |
| API-01, PERF-01, COMP-01, PROD-01 | Pendientes. No se abordaron en P0. |
| SEC-02, SEC-03 y demás riesgos | Pendientes de decisión/trabajo autorizado, sin cambiar política pública ni protección de acceso en esta entrega. |
| EST-01/02/03 | Pospuestos; no estilos ni rediseño. |

**Siguiente paso:** revisión del usuario de esta entrega. Esperar autorización antes de abordar robustez, rendimiento, alias, límites PDF o estética. No reanudar la validación operativa como si esta entrega la aprobara automáticamente.
