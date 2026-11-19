# Seguridad HTTP — cierre local

Fuente: resolvedor Django actual y matriz sobre `cartelera_cierre_20261118`. Se inventariaron **171 patrones**, no 171 recursos individuales; cada ID/modelo puede producir muchas URLs. El [anexo de patrones](rutas-http.md) conserva vista y métodos declarados. Para funciones/Admin sin clase explícita, los métodos se determinan por operación, no se inventan a partir del prefijo.

Matriz ejecutada el 18/11 y repetida el 19/11: **810 peticiones con 15 perfiles en cada ejecución**; no se suman como 1.620 casos independientes. Anónimo y las 14 cuentas ficticias de fixtures: sin permisos, lectura, editores de Reuniones/Predicación, Catálogos, Organización, consulta privada, dos conductores, Admin lectura y dos superusuarios. Staff y superusuario se distinguieron de permisos por tarea. No se modificaron permisos operativos.

## Reglas por familia

| Ruta / operación | Lectura | Escritura / validación | Información y publicación |
|---|---|---|---|
| `/`, `/panel/`, aliases `.html` y territorios | HTML accesible; panel sin datos no concede permisos | Sin escritura de dominio | React obtiene capacidades del servidor; sin controles de edición anónimos |
| `/api/estado/`, `/api/sesion/` | Estado mínimo e identidad propia | Sin escritura de negocio | No contraseñas ni contactos públicos |
| `/api/permisos/` | Sesión activa | No concede permisos | Capacidades, no autorización frontend |
| `/api/comprobacion/` | Staff activo | POST con CSRF; sesión de prueba | No modifica dominio |
| `/cuenta/ingresar/`, `/cuenta/salir/` | Login público; logout no es GET de escritura | Django sesiones/CSRF; logout POST | Credenciales reales nunca en evidencias |
| `/api/salidas/`, `/api/salidas/pdf/` | Públicas, excluyen borradores | Sin escritura | Fecha/hora/modalidad, nombres, lugar/dirección presencial, territorios, notas **públicas**, cancelación visible |
| `/api/borradores/` | Sesión + view_salida | Sin escritura | No concede privados dedicados |
| `/api/reuniones/`, `/api/reuniones/siguiente/` | Públicas; siguiente publicada; sin borradores públicos | Sin escritura | Temas/texto/referencias/notas públicas, partes y nombres; sin acceso virtual |
| `/api/exhibidores/` | API pública, sin borradores | Sin escritura | Página pública React suspendida; ocultarla no elimina el endpoint existente |
| `/api/limpieza/`, `/api/grupos/`, `/api/precursores/`, `/api/responsabilidades/` | Públicas según estado/actividad del registro | Sin escritura | Nombres/funciones/grupos y notas públicas; no contactos personales |
| `/api/territorios/` | Pública, activos | Sin escritura | Código, color, geometría y manzanas públicas; no números, restricciones ni enlaces privados |
| `/api/territorios/actividad/` | Sesión y permisos de territorio/salida/trabajo; campaña con su permiso | Sin escritura | Distingue asignación planificada y trabajo registrado; no convertir publicación en trabajo terminado |
| `/api/mi-ficha/` | Persona activa vinculada a su cuenta | Sin escritura | Ficha básica/grupo/asignaciones propios; no acceso a otra ficha por un ID suministrado |
| `/api/privado/<conjunto>/<id>/` | Permiso privado específico; borrador además requiere permiso de lectura del módulo | Sin escritura | Acceso virtual, contactos, notas privadas, enlace/restricciones/trabajos según conjunto |
| `/api/salidas/<id>/telefonos/` | Solo conductor vinculado activo, salida telefónica publicada del día en Montevideo y territorio activo | Sin escritura | Números activos; ni staff, superusuario ni permiso privado general otorgan acceso por sí solos |
| `/api/personas/<id>/asignaciones/` | Permisos de edición/lectura exigidos por historial | Sin escritura | Asignaciones, roles y contexto permitido; sin teléfonos o accesos privados |
| `/api/editores/reuniones/`, `<id>/` | Capacidades del módulo y catálogos; borradores restringidos | POST/PUT con sesión, CSRF, permisos, versión y transacción | Publicación A02 en Django; corrección confirmada en interfaz; no retirada automática |
| `/api/editores/reuniones/guia/` | No lectura pública del archivo | POST autorizado; límites/tipo/compatibilidad | No OCR universal ni inventar contenidos faltantes |
| `/api/editores/reuniones/previsualizar/` | No pública como operación | POST autorizado/CSRF; valida sin persistir | DTO de vista pública, sin acceso virtual |
| `/api/editores/predicacion/` | Permisos de módulo/catálogos; filtra privados según capacidad | POST transaccional del período; versión y publicación | Conductor pendiente permitido en borrador, requerido al publicar; no escritura independiente por fila |
| `/api/panel/`, `<tarea>/`, `<tarea>/<id>/` | Lectura por tarea; restricción de administración/capacidad de editar catálogo | POST/PUT: add/change + catálogos relacionados + CSRF + If-Match; sin DELETE API | 18 tareas; campos privados protegidos; publicación de reunión también valida A02 |
| `/admin/` y operaciones de modelos | Staff activo **y** view/change del modelo | add/change/delete específicos, CSRF y guardas propias; no permisos generales concedidos en este cierre | Configuración avanzada; privados y números no se habilitan por ser staff; historial y autocompletados con permisos |
| `/assets/`, `/static/` | Archivos públicos según servidor; assets DEBUG solo en local | No guardan dominio | No servir `.env`, dumps ni carpeta privada |

## Resultados y alcance

- 810 solicitudes: respuestas GET por perfil y escrituras sin CSRF rechazadas. No hubo 500 ni marcadores privados en las APIs públicas examinadas.
- El 18/11, dos combinaciones conductor/salida devolvieron teléfonos: ambas correspondían a su asignación publicada **ese día**. El 19/11, solo una combinación fue autorizada, correspondiente al nuevo día; las del 18 dejaron de ser accesibles. Los otros perfiles y las salidas de otros días/borrador no los obtuvieron. No se presupuso que solo pudiera haber un conductor autorizado en toda la base.
- Los 18 catálogos tuvieron creación, PUT válido, lectura posterior y 409 obsoleto; cuenta sin permisos recibió 403 en POST y PUT. Esto complementa, no sustituye, las validaciones de cada campo y relaciones en las pruebas Django.
- Pruebas backend incluyen privacidad de Predicación y acceso virtual, alternativas Django Admin, concurrencia y protección de privados en formularios obsoletos. Las 174 pruebas se ejecutaron en PostgreSQL separado.
- Los fallos de red y de formato conservan cambios locales. Se probó pérdida de respuesta después de commit: retry obsoleto 409, sin sobrescritura silenciosa.
- El PDF público fue extraído y renderizado: dirección presencial presente; marcadores ficticios de privado/contacto/número ausentes. No se dedujo seguridad leyendo solamente bytes comprimidos del PDF.

## Textos libres públicos

`Salida.notas` significa **notas públicas**; `notas_privadas`, contactos y acceso virtual son campos distintos. El PDF y la cartelera incorporan notas públicas intencionalmente. Dirección pública corresponde solo al encuentro presencial, no a restricciones «No llegar».

También son públicos los textos/referencias/temas/notas de reuniones y las notas públicas de limpieza, responsabilidades y exhibidores. No se cambió su política en esta tarea. Un dato sensible escrito en uno de esos campos no puede clasificarse con certeza automáticamente: requiere revisión de contenido y formación antes de cargar/publicar datos reales. No se probaron exposiciones con información personal real.

## Lo no demostrado

No se ejecutó cada método/cuerpo/ID de cada patrón de Admin ni una auditoría de elevación de privilegios de administradores autorizados a cambiar usuarios. No se probaron todas las combinaciones de filtros ni explotación destructiva de los avisos de dependencias. El inventario identifica superficie; la matriz demuestra los casos ejecutados, sin equivalencia entre ambos recuentos. Limitación de intentos de login, defensa de red y capacidad bajo carga requieren revisión de infraestructura futura; no se añadió un servicio ni política nueva de bloqueo de cuentas.
