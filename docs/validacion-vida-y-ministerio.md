# Validación funcional de Vida y Ministerio

Fecha: 18/10/2026. Alcance: estabilización local de Etapa 3; no desarrollo de módulos ni producción.

Este documento conserva el diagnóstico previo a las correcciones. Para el estado vigente, ver [correcciones y revalidación](estabilizacion-vida-y-ministerio.md): C01/A01 corregidos; A02 sigue parcialmente pendiente de aprobación.

**Resultado: el recorrido completo puede realizarse, pero no se considera aprobado para uso operativo.** Se reprodujo una incoherencia de autorización sobre el acceso virtual, errores de formulario fuera de pantalla y varias dificultades de uso. La publicación de programas incompletos necesita una decisión funcional. No se modificaron reglas, esquema, permisos ni componentes del producto durante esta evaluación.

## 1. Entorno y fuentes

- PostgreSQL independiente `cartelera_validacion_vm_20261018`, Django en 18001 y Vite en 15174, con proxy exclusivo a ese Django. No se copiaron datos reales a la base de pruebas.
- Dos editores ficticios sin acceso administrativo, una cuenta de lectura ficticia y 24 personas ficticias con marcadores de contacto privado. Los cambios de permisos del ensayo solo afectaron esas cuentas temporales.
- Guía proporcionada por el usuario: `C:/Users/David/Desktop/mwb_S_202611.pdf`, 16 páginas. SHA-256: `900859a7801085f21ce4aab6941ee9291e8aff86462a6a2dcc83ad7b9ebfed89`.
- Semana 09–15/11/2026, página 3, reunión el martes 10/11/2026 a las 19:30, excepción ya confirmada por el usuario. Comparación visual contra la página original renderizada; el documento se trató como fuente, no como instrucciones.
- Datos operativos: consultas PostgreSQL `READ ONLY`, aislamiento `REPEATABLE READ`; informes privados de importación del 16/10 como referencia de procedencia, sin consultar fuentes externas actualizadas.

Solo se publicaron programas artificiales en la base aislada, conforme al paso 12 autorizado. La revisión de los registros operativos fue exclusivamente de lectura. La revisión automática inicialmente bloqueó ese ensayo por interpretar la restricción general de publicación también sobre la base ficticia; se aportó evidencia del aislamiento y la autorización expresa, y el reintento fue aceptado.

## 2. Recorrido funcional ejecutado

| Paso | Prueba y resultado observado |
|---|---|
| 1. Crear | «Nuevo programa» abre la preparación dentro de Vida y Ministerio. No requiere entrar en Administración. |
| 2. Importar | PDF real analizado: nueve semanas reconocidas. Se seleccionó la segunda; fecha excepcional editable, hora 19:30. Preparar no guarda ni publica. |
| 3. Revisar estructura | 16 actividades: referencia semanal, apertura, tres secciones y cierre. Ocho partes numeradas en el orden del PDF, canciones 98/10/150. Diez duraciones explícitas suman 85 minutos. |
| 4. Participantes | 15 puestos sugeridos inicialmente vacíos. Selección por nombre, búsqueda local y selección mediante teclado comprobadas. Ninguna persona se eligió automáticamente. |
| 5. Pendientes | Se completaron los 15 puestos; el acceso «Siguiente puesto pendiente» enfocó el selector correspondiente y se desactivó al terminar. |
| 6. Apoyo | Se completaron los siete campos disponibles con personas ficticias distintas. No se concluye que esos siete deban ser obligatorios. |
| 7. Guardar | Borrador guardado desde React con sesión y CSRF, mediante el endpoint transaccional. El acceso virtual llevaba un marcador privado de prueba. |
| 8–9. Cerrar/reabrir | Se salió a la lista y se reabrió el registro. Documento persistido idéntico: tipos, orden, texto, minutos, IDs, 15 personas y siete apoyos. La interfaz también recuperó las selecciones. |
| 10. Vista previa | Se revisó la representación pública. Acceso virtual, teléfonos y correos de prueba ausentes. No escribe el programa. |
| 11. Validaciones | Una actividad sin tema ni texto produjo 400; duración 0 produjo 400 indicando actividad 5 y mínimo 1. El documento persistido no cambió tras el fallo. |
| 12. Publicar | Cancelar la confirmación mantuvo oculto el borrador; aceptar publicó el programa artificial. La API pública entregó un único registro de esa fecha sin campos privados. |
| 13–14. Corregir | Se modificaron título y participante en navegador. La respuesta pública permaneció idéntica antes de confirmar, incluso después de vista previa y de cancelar la confirmación. Al confirmar se sustituyó el mismo registro. |
| 15. Privacidad | Separación pública comprobada con marcadores ficticios en contactos y acceso virtual. Se encontró además la incoherencia de permisos descrita en C01; no debe interpretarse el resultado público correcto como una aprobación general de seguridad. |

Las tres canciones y las dos oraciones no indican duración en el PDF; quedaron pendientes. Se respetó esa información: no se inventaron minutos oficiales. Por la regla aprobada, la hora final es desconocida y los horarios posteriores a la primera duración pendiente no se calculan. Las actividades informativas no añaden tiempo.

Ensayo adicional de reutilización: «Usar como base» conservó estructura, roles, hora y duraciones, limpiando fecha, personas, apoyo y acceso privado; textos y canciones quedaron vacíos con las opciones predeterminadas. La copia de usabilidad no se guardó ni modificó el original.

## 3. Seguridad y regresiones

| Comprobación | Resultado |
|---|---|
| Anónimo contra editor | 403. |
| Cuenta marcada personal sin permisos de tarea | 403; personal no equivale a autorización funcional. |
| Cuenta con solo lectura intentando escribir | 403. |
| Escritura sin token CSRF, con sesión válida | 403. |
| Error de validación | 400 y versión persistida intacta. |
| Dos editores con la misma versión | El segundo guardó; el envío con versión antigua recibió 409. En navegador se conservaron los cambios locales. Fue un ensayo de versión obsoleta, no una prueba de carga simultánea. |
| Correcciones publicadas | Versión anterior visible hasta confirmar; cancelar no sustituye. |
| Eliminación de componentes publicados | Regresión existente aprobada: rechazada; retirada independiente conserva hijos. No se ensayó borrado de historia real. |
| Teléfonos | Regresiones con datos ficticios: conductor asignado + telefónica + publicada + día de Montevideo + territorios asignados. Rechazo para auxiliar, administrador sin asignación, otra modalidad, borrador/cancelada y ayer/mañana. Pruebas de revocación y ausencia de números en consulta pública aprobadas. No se evaluó aquí toda la interfaz de Predicación. |
| Consulta de acceso privado | **C01: resultado incoherente entre rutas; requiere resolver la política y corregir su aplicación.** |

108/108 pruebas Django/PostgreSQL aprobadas. TypeScript y Vite aprobados; calendario 1/1 y formularios 4/4 aprobados. La suite actual no detectaba C01: pasar las pruebas no acredita que toda la autorización sea correcta.

## 4. Hallazgos reproducibles y prioridades

### C01 — Crítico: el permiso privado no se aplica de manera coherente

**Evidencia:** cuenta ficticia con `view_reunion`, `view_parte`, `view_asignacion`, `view_apoyo` y `view_persona`, sin `consultar_acceso_virtual` ni permisos de cambio. `GET /api/privado/reuniones/1/` devuelve 403, pero `GET /api/editores/reuniones/1/` devuelve 200 e incluye el marcador de acceso virtual. Al marcar esa misma cuenta como personal, Django Admin también entrega el campo en la vista de lectura de la reunión (200).

**Impacto:** un usuario autenticado con lectura del conjunto puede obtener información restringida por una ruta alternativa, aunque la consulta privada explícita se la deniegue. No es una filtración anónima; no se usaron accesos reales. Confianza alta.

**Reproducción:** crear la cuenta ficticia con los cinco permisos de lectura anteriores; introducir un marcador privado con un editor autorizado en la base aislada; consultar ambas rutas. Para Admin, activar personal en esa cuenta temporal y abrir `/admin/reuniones/reunion/1/change/`.

**Propuesta P0, requiere aprobación de política:** usar `consultar_acceso_virtual` como autorización explícita en todas las rutas de lectura y edición del campo, incluido Admin. Ocultarlo a quien no tenga permiso y conservar el valor existente al guardar otros campos, evitando un borrado silencioso. Si se quiere distinguir lectura y modificación, acordar antes si hace falta otro permiso; no crearlo por suposición. Revisar panel y previsualización como parte de la corrección, no solo el endpoint descubierto. Añadir regresiones de acceso por rutas alternativas.

### A01 — Alto: los errores pueden quedar fuera de pantalla

**Evidencia:** en una copia sin guardar, cambiar a 0 los minutos de la actividad 13 y guardar desde la barra. Django rechaza correctamente, pero el aviso está arriba de la sección y no recibe foco. Coordenada observada del aviso en escritorio: `y=-6765px`. Lo mismo ocurre con el mensaje de conflicto de edición.

**Impacto:** el responsable puede no saber por qué no se guardó y repetir la acción. El estado conserva los cambios; no se reprodujo pérdida de datos. Confianza alta.

**Propuesta P1, sin cambiar reglas:** llevar foco/desplazamiento al aviso y mantener su relación con actividad/campo. No reemplazar la validación Django ni bloquear borradores con requisitos nuevos.

### A02 — Alto: «Publicar» admite puestos vacíos y apoyo vacío

**Evidencia:** otra copia artificial de las mismas 16 actividades, con 15 personas NULL y ningún apoyo, se publicó con respuesta 201. La validación actual exige actividades identificables, pero no participantes ni apoyo completo.

**Interpretación:** es una brecha respecto a la expectativa de publicar un programa terminado; no es una regresión de una regla ya aprobada. No existen roles ni funciones de apoyo obligatorios confirmados. No corresponde prohibirlo automáticamente.

**Propuesta P1, requiere aprobación:** decidir si los puestos creados deben estar asignados antes de publicar o si se permite una excepción explícita. Acordar por separado el apoyo y conservar canciones/duraciones pendientes cuando así se haya decidido. Una confirmación genérica actual no equivale a revisar todos los pendientes.

### A03 — Alto: faltan correspondencias de personas y completar los programas importados

Ver diagnóstico de datos. Los responsables no pueden confiar en que la precarga histórica ya esté completa: 75 de 130 puestos siguen sin asignar. No realizar conciliaciones por similitud sin evidencia o confirmación.

### M01 — Medio: recorrido largo y barra móvil voluminosa

Sin desbordamiento horizontal a 390×844. En la copia de 16 actividades, el documento midió unos 17.538px de altura; la barra fija unos 288px, aproximadamente 34% del alto disponible. En escritorio 1280×900, unos 10.369px de documento y 182px de barra. Las medidas corresponden al contenido y estado concretos del ensayo.

Hay al menos 22 elecciones de persona (15 puestos + siete apoyos), además de aproximadamente ocho acciones de precarga y, con el recorrido probado, 14 saltos de puesto. No son tiempos medidos de un usuario humano ni una comparación de productividad con Excel. Búsqueda y saltos funcionan, pero no eliminan el volumen de campos. Las secciones repetidas en cada actividad de la vista previa también alargan la lectura.

Propuesta P2: reducir espacio de la barra en móvil, revisar espaciado y jerarquía, conservando acciones y editor. Cualquier cambio de organización mayor debe presentarse antes.

### M02 — Medio: retorno de foco al cerrar el historial

Con el botón de historial enfocado, abrir la ventana, recorrerla con Tab y pulsar Escape: cierra, pero `document.activeElement` pasa a BODY en vez de volver al botón. No se observó foco en controles editables del fondo; al continuar Tab desde el final se recorre BODY, diálogo y Cerrar. No describirlo como fuga demostrada a un control del fondo ni como accesibilidad completamente validada.

Propuesta P2: restaurar explícitamente el foco al botón que abrió la ventana y verificar apertura/cierre con teclado y lector de pantalla. Las etiquetas repetidas «Participante» podrían acompañarse del rol y actividad para facilitar su identificación, sin cambiar reglas de asignación.

### M03 — Medio: lista de programas desactualizada tras cambios de otro editor

Tras la corrección del segundo editor y un 409 en el primero, «Elegir otro programa» mantuvo en catálogo el título anterior y no mostró un segundo registro artificial creado durante la sesión. Abrir el ID existente sí obtiene el documento actualizado. No hubo sobrescritura silenciosa.

Propuesta P2: actualizar la lista al regresar y tras un conflicto. Conservar los cambios locales hasta que el usuario decida descartarlos; no recargar el documento automáticamente.

### M04 — Medio: horarios finales pendientes y metadatos antiguos incompletos

El cálculo de la Guía queda detenido por canciones/oraciones sin duración; es la regla aprobada, no un fallo de suma. En los datos importados existen además 70 tipos sin clasificar y 45 duraciones pendientes. No inferirlos a partir del título ni sustituir lo desconocido por cero. Acordar si se completarán tiempos locales orientativos, claramente diferenciados de los de la Guía.

### B01 — Bajo: residuos de extracción del PDF

La parte de estudio termina en `wcg cap. 16. .)` frente a `wcg cap. 16.` del original. También hay un separador de guiones bajos en el texto de la primera parte y la referencia semanal pierde una tilde/espaciado. Temas, numeración y minutos de las ocho partes coincidieron con la página revisada.

Propuesta P3: documentar la revisión manual y añadir un caso de regresión antes de ajustar el parser. No eliminar puntuación o texto arbitrariamente de todas las guías; no alterar programas existentes automáticamente.

### B02 — Bajo: documentación histórica que parece vigente

Algunos documentos conservan frases antiguas como «sin datos operativos» o «Virtual sigue disponible». Las entradas recientes de continuidad y la decisión de unificar telefónica/virtual prevalecen. Propuesta P3: marcar esos apartados como históricos y enlazar el estado vigente, sin borrar la procedencia.

## 5. Diagnóstico de los registros operativos

Unidad de revisión: personas por ID; programas por reunión; puestos por Asignacion; salidas por ID. No son métricas de actividad realizada. Consulta reproducible y resultados sin nombres/contactos en [el notebook](validacion/diagnostico-datos-2026-10-18.ipynb).

| Comprobación | Resultado e interpretación |
|---|---|
| Personas | 78. Cero grupos con nombre exacto o normalizado duplicado (tildes, mayúsculas y espacios). Cero pares adicionales con similitud textual ≥0,88. Esto no descarta alias, homónimos ni identidades pendientes en las fuentes. |
| Nombres de fuentes pendientes | 123 apariciones, 70 nombres distintos: VM 69, Pública 6, apoyo 15, predicación 16, responsabilidades 11 y precursores 6. Son incidencias conservadas del informe de conciliación, no 123 personas nuevas. |
| Puestos de reuniones | 130: 55 asignados y 75 pendientes (57,7%). Las 11 reuniones tienen algún puesto pendiente. |
| Programas | Ocho VM y tres Pública, todos borradores; cero publicados. 110 actividades, 70 sin clasificar, 45 duraciones pendientes en actividades no informativas. No se inventaron tipos ni tiempos. |
| Apoyo | 20 asignaciones; seis de las 11 reuniones no tienen ninguna. No se presupone una lista obligatoria de siete apoyos para cada fecha. |
| Fechas y horarios | Reuniones entre 25/09 y 10/11/2026; todas con los horarios confirmados 19:30/10:00. Única excepción semanal detectada: martes 10/11, confirmada. Cero coincidencias de tipo/fecha/hora repetidas. No se marcó una fecha futura como inválida por ser futura. |
| Integridad | `full_clean` de los 19 modelos concretos de dominio sin errores; ningún orden de actividad duplicado observado. No sustituye validaciones funcionales aún no definidas. |
| Otros datos incompletos | 25 salidas: 16 telefónicas y nueve presenciales; 16 sin conductor, cuatro sin territorios y las nueve presenciales sin lugar. Todas borradores. Es diagnóstico de datos, no evaluación completa de su editor. |
| Cuentas y teléfonos | Las 78 personas no tienen cuenta vinculada; cero teléfonos por manzana. No se crearon cuentas definitivas ni se cargaron contactos reales. |
| Posibles privados mal clasificados | Cero coincidencias de los indicadores revisados en campos públicos (accesos Zoom/Meet, correo y palabras de contraseña/teléfono). Es un filtro heurístico: no acredita la clasificación semántica de todas las direcciones o notas libres. La prueba de exposición utilizó marcadores ficticios. |

La ausencia de datos sensibles en esas filas no elimina C01: debe cerrarse antes de introducir accesos privados reales. Las coincidencias ambiguas y los campos faltantes requieren revisión del responsable; conservar informes y registros originales.

Los 19 modelos concretos mantuvieron la misma huella antes/después: `91e75c72ec617e58b142f54d200b99a37051f5067d41a61827287b3666bfecd0`. La huella abarca sus filas/campos, no las tablas M2M autogeneradas. No hubo instrucciones de escritura sobre la base operativa.

## 6. Cambios posibles y decisiones

**Sin alterar el diseño funcional, esquema ni permisos:** mejorar foco/visibilidad de errores, restaurar foco al cerrar el historial, refrescar el catálogo al volver, compactar espacios de la barra móvil y aclarar documentación/etiquetas. Añadir comprobaciones de regresión concretas. No se aplicaron todavía: se presenta primero el diagnóstico conjunto.

**Requieren aprobación antes de implementar:**

1. Política uniforme de lectura/modificación de `acceso_virtual` y aplicación en React, DRF, panel y Django Admin (C01). Recomendación: autorización explícita, no conceder permisos privados automáticamente a todos los editores.
2. Qué pendientes bloquean publicación y cuáles admiten excepción, sin inventar roles ni apoyo obligatorio (A02).
3. Qué correspondencias de identidad son correctas y autorización específica para aplicarlas. Las sugerencias textuales existentes no son confirmaciones (A03).
4. Si se utilizarán minutos locales orientativos para canciones/oraciones o se mantendrá el fin pendiente; no inventar duraciones oficiales (M04).

Orden recomendado: cerrar C01; corregir feedback/foco y refresco; acordar la publicación con pendientes; repetir el recorrido VM; validar después la comodidad con un responsable real usando datos ficticios. Solo tras revisar esos resultados decidir la evaluación de Pública y Predicación. No ampliar módulos ni avanzar con alojamiento.

El objetivo de costo de alojamiento USD 0 permanece como restricción de diseño; este ensayo no garantiza disponibilidad ni gratuidad futura de un proveedor. No se configuró Oracle ni almacenamiento externo.

## 7. Evidencia, límites y cierre

- Evidencia local ignorada por Git: `output/validacion-vm/estructura-importada.log`, `completar-reabrir.log`, `seguridad.json`, `seguridad-admin.json`, `movil.log`, `teclado.log`, `final-browser.log` y `diagnostico-datos.json`; capturas de editor, vista previa y móvil en la misma carpeta.
- Scripts temporales del ensayo en `datos-locales/validacion-vm-*.py/js`; no contienen credenciales operativas. La credencial temporal se retira al cerrar el entorno.
- Notebook conserva consultas y resultados agregados/IDs, sin nombres ni contactos personales. Ejecutar con el entorno Python del backend desde la raíz del proyecto; no requiere instalar Jupyter para inspeccionarlo.
- Ensayo en Chromium, escritorio y móvil simulado; no prueba un dispositivo físico ni un lector de pantalla. Sin medición humana de tiempos ni comparación controlada con Excel. Solo se cotejó exhaustivamente la semana elegida, no las nueve ni todas las ediciones futuras de la Guía.
- Los errores de la automatización (URL relativa en un cliente HTTP, campo dentro de un bloque cerrado y lista esperada con título ya cambiado) se corrigieron en los scripts del ensayo; no se clasificaron como errores de producto.
- El entorno temporal se retiró al terminar. No se modificaron datos operativos, cuentas definitivas, esquema, reglas, permisos ni componentes del producto. No hubo despliegue, configuración Oracle ni dependencias nuevas.
