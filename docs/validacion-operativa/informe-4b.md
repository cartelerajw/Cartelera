# Entrega 4B: validación técnica y corrección del entorno UAT

**20/10/2026, America/Montevideo.** Producto: `29eb985024fa99660e4cf1337ac7785e259d5ab9`. 4A aprobada; 4B ejecutada con la corrección UAT posteriormente autorizada. **Pendiente de revisión del usuario. 4C no autorizada ni realizada.**

Los recorridos principales de escritura funcionan por HTTP y desde React. El bloqueo CSRF inicial está resuelto y la contraseña temporal expuesta está invalidada. Permanecen pendientes de calidad y accesibilidad descritos abajo; este informe no declara aceptación operativa ni producción preparada.

## 1. Puerta de aislamiento y alcance

- Git inicial: solo `README.md`, `docs/continuidad-local.md` y documentación/herramientas autorizadas de `docs/validacion-operativa/`. Sin cambios de `backend/`, `frontend/` o `deploy/`; sin cambios preparados en el índice ni nuevos commits/push.
- Antes de escribir: consulta SQL de identidad confirmó `cartelera_validacion_operativa` / `cartelera_validacion`. Verificación previa de 14 cuentas, 8 personas sintéticas y catálogo UAT; evidencia `preflight-4b.log`.
- Servidor inicialmente en `127.0.0.1:18001`; tras corregir, exclusivamente **`127.0.0.2:18001`**, loopback comprobado. PostgreSQL continúa en `127.0.0.1`, siempre con nombre/rol exclusivos de pruebas.
- Todas las escrituras, autenticaciones, preparación de marcadores y consultas ORM de esta etapa se limitaron a UAT. **No se abrió conexión a la base operativa**, no se copiaron personas reales ni se cambiaron cuentas/permisos operativos. No se afirma una comparación de huellas operativas que no se realizó.
- Se conservaron resultados anteriores; no se ejecutaron `flush`, limpieza ni restablecimiento durante 4B. La rotación afectó solo la contraseña de una cuenta ficticia.
- Navegadores independientes para responsables A/B y Predicación; contextos anónimos separados. Los estados autenticados posteriores a la rotación se cargaron desde archivos privados generados mediante login HTTP real; no se volvieron a introducir claves literales en guiones del navegador. No se atribuye este mecanismo a una sesión humana de login.

## 2. CSRF: causa, corrección y regresión

### Causa confirmada

La preparación 4A introdujo `CSRF_COOKIE_NAME = 'cartelera_uat_csrf'`. React obtiene el token buscando literalmente `csrftoken` en [api.ts](../../frontend/src/lib/api.ts#L103). Esa personalización UAT rompía el contrato existente del frontend.

La reproducción real fue Vista previa → POST `/api/editores/reuniones/previsualizar/` → **403**, con mensaje explícito de Django «CSRF token ... has incorrect length». No se dedujo CSRF a partir de cualquier 403. La API sí funcionaba cuando el guion enviaba expresamente el token de la cookie personalizada; esas pruebas no sustituían el recorrido React.

Evidencia previa: `output/playwright/4b/bloqueo-csrf.png`, consola del navegador y `.playwright-cli/page-2026-10-20T15-15-13-181Z.yml`. El intento posterior de inspeccionar `document.cookie` directamente desde el ejecutor fue rechazado por la herramienta; no se presenta como comprobación exitosa de cookies antiguas. La configuración anterior y la respuesta CSRF quedaron verificadas; las cookies nuevas se inspeccionaron mediante metadatos de contexto.

### Configuración anterior y posterior, sin secretos

| Elemento | Antes | Después |
|---|---|---|
|Host HTTP de ensayo|127.0.0.1:18001|**127.0.0.2:18001**|
|Allowed hosts|127.0.0.1, localhost|Solo127.0.0.2|
|Origen CSRF confiable|Dos orígenes locales iniciales|Solo http://127.0.0.2:18001|
|Cookie CSRF|cartelera_uat_csrf|**csrftoken**|
|Cookie de sesión|cartelera_uat_session|La misma, diferenciada|
|Domain de ambas cookies|Predeterminado sin dominio compartido|Explícitamente None; host-only|
|CSRF middleware, sesiones y permisos|Activos|Activos, sin exenciones ni permisos ampliados|

Los puertos no aíslan cookies: restaurar únicamente el nombre estándar sobre el host habitual podía provocar colisiones. Se reservó otro host **loopback**, sin abrir LAN ni Internet. La configuración normal no usa ese host. El navegador corregido contiene `csrftoken` y `cartelera_uat_session` para127.0.0.2; no tiene cookies aplicables al host127.0.0.1. Ningún token se imprimió: se registraron nombres, dominios y longitud32 del encabezado enviado por React.

### Archivos cambiados

- [uat_settings.py](herramientas/uat_settings.py): nombre estándar CSRF, dominios host-only, host permitido y límite a clientes loopback.
- [entorno.py](herramientas/entorno.py): arranque y creación futura coherentes con127.0.0.2.
- [comprobaciones.py](herramientas/comprobaciones.py): host de las solicitudes de preparación.
- Configuración privada UAT: hosts/origen, conservando secretos y base. Archivo privado de credenciales: únicamente rotación de `uat_reuniones_a`.
- Seguimiento documental e informe actual. **Sin modificaciones de componentes, estilos, reglas de publicación, modelos, migraciones ni permisos del producto. Sin dependencias nuevas.**

### Regresión

| Comprobación | Resultado |
|---|---|
|Vista previa React VM/Pública/Predicación|200; encabezado CSRF32 caracteres|
|Guardar borradores React|VM reabierto idéntico; Pública201; Predicación200|
|Publicar y corregir desde React|Confirmaciones reales; cambios persistidos; versión anterior conservada durante previa|
|Solicitud sin token / token incorrecto|403; sin cambios de dominio|
|Token válido con Origin no confiable|403; no se contactó ese origen, solo se envió la cabecera de prueba|
|Lector / autenticado sin permisos / editor de otro módulo|Escrituras403 en las vías probadas|
|Cookies UAT vs host habitual|Host-only127.0.0.2; cookie de sesión propia; sin cookies del contexto corregido para127.0.0.1|
|Privados omitidos y enviados sin autorización|Omisión conserva valores; envío explícito vacío/no vacío se rechaza|
|Marcador privado existente en salida publicada|No aparece en respuesta pública ni PDF|

## 3. Credencial temporal expuesta

La herramienta imprimió el código de un guion que incluía una contraseña literal de `uat_reuniones_a`. Fue una exposición de una clave **exclusiva de UAT**, no de una cuenta operativa.

Al autorizarse la corrección se invalidó inmediatamente con `set_password`, sin restablecer la base. Se generó otra clave exclusiva, se actualizó solo la entrada correspondiente de `credenciales.json` y se comprobó que la anterior no autentica y la nueva sí. Se eliminó el helper que contenía la clave literal. La salida histórica de la herramienta no se puede retirar desde el repositorio; su clave ya no sirve.

No se encontraron esos secretos en archivos versionados; índice Git sin cambios preparados. Los archivos de configuración/credenciales y `datos-locales/validacion-operativa/4b/` están protegidos por ACL David/SYSTEM e ignorados por Git. Los estados de navegador contienen sesiones: son privados, no deben adjuntarse ni distribuirse. Evidencia de rotación sin claves: `rotacion.json`.

## 4. Resultados por recorrido

**APROBADO significa comprobación técnica del alcance indicado**, no aprobación por responsables. Se registraron16 comprobaciones del guion HTTP/ORM/documentos, todas aprobadas, con162 eventos HTTP en `resultados.json`/`http.json`; no son16 sesiones humanas ni16 escenarios completos de aceptación.

| ID / perfil | Estado inicial y operaciones | Esperado / observado | Evidencia privada | Estado técnico |
|---|---|---|---|---|
|CP01 · visitante|Controles publicados, borradores y cancelados; navegación, mes, Hoy,7días e intervalo23–29/11|Consultas200, intervalos solicitados correctos, sin edición ni marcadores restringidos; enlace de territorio llega al código elegido|`publico-corregido.log`, `fechas-documentos.log`; capturas4 anchos|Aprobado|
|VM01 · reunionesA|Borrador de control y después Guía local; analizar9 semanas, elegir9–15/11, martes10/11,19:30; completar personas y audio; guardar/cerrar/reabrir|16 actividades,15 puestos y apoyo conservados exactamente; duraciones pendientes se mantienen; no se asignan personas al importar|`vm-retomar-previa.log`, snapshots VM y `vm-pendientes-resueltos.log`|Aprobado|
|VM02 · reunionesA/visitante|Por definir asignado, necesario vacío y opcional vacío|API distingue ambos bloqueos; React muestra ambos errores; publicación rechazada sin cambio parcial. Resolver los dos permite publicar, con un opcional vacío|`resultados.json`, `vm-publicacion-incompleta.yml`, `vm-publicado.yml`|Aprobado|
|VM03 · reunionesA/visitante|Publicado; cambiar título, previa, cancelar confirmación y luego confirmar|Previa200, publicación anterior idéntica antes de confirmar; corrección explícita; privado omitido conservado en control API|`vm-correccion-previa.log`; eventos HTTP y snapshots|Aprobado|
|VM03 retirada/cancelación · reunionesA|Dos copias nuevas, válidas y publicadas solo en UAT|Retirar deja borrador no público; cancelar mantiene aviso público; original intacto|`cierre-api.log`, IDs10/11|Aprobado por API; no repetido como recorrido completo GUI|
|VM04 reutilización · reunionesA|Usar Guía publicada como base, nueva fecha17/11, guardar copia|16 actividades,15 roles, secciones, orden, clasificaciones, minutos y hora conservados; personas, temas, detalles, notas y apoyo vacíos; original intacto|`reutilizacion-verificada.log`, copiaID9; `reutilizar-ui.log`|Aprobado para programa anterior como base|
|RP01 · reunionesA/visitante|Programa vacío, cuatro actividades ficticias y roles; borrador, previa, publicar, corregir|POST201; previa200; publicación anterior intacta hasta corrección confirmada; consulta pública correcta|`rp-guardar-ui.log`, `rp-previa-ui.log`, `rp-correccion-previa.log`|Aprobado|
|PR01 · predicaciónA/visitante|Semana23–29/11 vacía; presencial y telefónica con territorios; borradores sin conductor, reabrir y publicar|Borrador200 y reapertura idéntica; publicación incompleta400 sin cambios parciales; conductor/auxiliar distintos permiten publicar; previa y corrección200|`pred-guardar-ui.log`, `pred-retomar-ui.log`, `pred-publicacion-incompleta.yml`, `pred-correccion-ui.log`|Aprobado|
|PR02 · conductoresA/B, privado, superusuario y otros|Controles ayer/hoy/mañana; cambio ficticio del conductor y restauración|Solo conductor asignado del día accede; cambio A→B revoca A; superusuario sin bypass. Matriz de70 GET inicial se conserva|`preflight-4b.log`, `resultados.json` PR02|Aprobado por API; Mi ficha guiada humana pendiente|
|PE01/GR01 · Catálogos|Persona, grupo y pertenencia ficticios; editar/reabrir, probar auxiliar repetido|Cambios persistidos; relación inválida400 sin escritura; no se crean personas ni duplicados operativos|`resultados.json` PE/GR/TE y eventos HTTP|Aprobado por API; no se atribuye recorrido GUI completo de cada catálogo|
|TE01 · Catálogos/Predicación|Color/punto, selección de territorios y trabajo; manzana de otro territorio|Cambios autorizados; manzana ajena400; asignación prevista y trabajo registrado diferenciados; enlace público al territorio correcto|`resultados.json`, `fechas-documentos.log`|Aprobado para operaciones probadas; no se alteró geometría avanzada|
|LI01 · Organización|Intervalo inválido, borrador/publicado y corrección en panel; formulario React con nota local|API y GUI400 ante intervalo inválido; nota conservada; corregir permite200. Se mantiene ciclo propio del panel|`formulario-recuperacion-final.log`, captura del error|Aprobado funcional; asociación accesible del error fallida|
|PC01/RE01 · Organización|Actualizar precursor, fecha/tipo/actividad y responsabilidad/persona|Guardado/reapertura y consulta pública de activos correctos; sin nuevo ciclo de publicación|`resultados.json` RE/PC/LI y HTTP|Aprobado por API|
|AC01 · perfiles funcionales/lectura/sin permisos|Escrituras permitidas y rechazadas, token ausente/inválido, origen no confiable, privados explícitos|403 reales; no ampliar permisos; datos privados omitidos se conservan; control positivo fuera de API/PDF públicos|`regresion-csrf.log`, `cierre-api.log`, `privacidad-final.log`|Aprobado para vías probadas; no se repitió toda la auditoría de endpoints|
|CC01 · reunionesA/B y predicaciónA/B|Mismo snapshot, dos sesiones; además carrera HTTP con barrera|Una escritura200 y otra409; versión ganadora conservada. En dos navegadores B retiene nota local y aviso «Cambios sin guardar»|`extra.log`, `conflicto-b-rechazado.yml`, captura conflicto|Aprobado; GUI del conflicto de semana no repetida, API sí|
|CC02 · coordinador/Catálogos|Formulario Admin abierto antes de un cambio desde panel|Admin obsoleto rechazado, valores intentados conservados, sin sobrescritura|`extra.log`, respuestas HTTP|Aprobado por HTTP con formulario Admin real|
|Atomicidad · Predicación|Primera fila cambia nota/territorio; segunda inválida|400; misma huella de todas las filas de negocio, tablas M2M y auditoría antes/después|`atomicidad-final.log`|Aprobado|
|ER01 · editores/Organización|Errores A02, CSRF inicial y validación del panel; corregir y guardar|Formularios conservan valores; conflicto conserva cambio local. Recuperación del formulario400→200|Logs/snapshots citados|Aprobado en esos casos; desconexión/reintento no ejecutados|
|Documentos · visitante|PDF desde enlace real e impresión virtual A4; revisar texto y render|Descarga correcta, contenido íntegro y sin marcadores restringidos; última nota de Pública puede quedar sola en otra página|`fechas-documentos.log`, `documentos-finales.json`, PDFs/PNG|Aprobado funcional; mejora de paginación abierta|
|AX01 · visitante/editores|Consulta y tres editores a320/390/768/1280; Tab, salto, historial y Escape|Sin desborde horizontal; foco visible y dentro de ventana en mediciones con Tab; Escape devuelve foco al historial|`accesibilidad-final.log`, `vm-responsive.log`, `pred-responsive.log`|Aprobado para esas comprobaciones; no conformidad WCAG completa|

### Precisión del alcance pendiente

- **No ejecutados en 4B:** recorrido independiente de plantilla flexible frente a vacío; todas las combinaciones de conservación explícita al reutilizar; operación completa GUI de cada catálogo; retiro/cancelación GUI de las copias; conflicto GUI de la semana; recuperación de red; impresión física.
- **Bloqueado por capacidad del entorno:** zoom nativo200%. Los atajos no cambiaron `innerWidth`1280 ni DPR≈1. No se sustituyó con CSSzoom ni escala de emulación.
- **No ejecutados:** lector de pantalla, teléfonos físicos/LAN y todas las sesiones humanas4C.
- Los fallos de localizadores, esperas o nombres de variables en guiones se corrigieron como instrumentación y se contrastaron contra DOM/HTTP. No se contabilizan como defectos del producto. Por ejemplo, la persistencia/reutilización se verificó sobre los documentos guardados completos, no por conteos vacíos antes de terminar el render.

## 5. Calidad de la Guía y documentos

Se contrastó visualmente la página3 del PDF español proporcionado con el programa impreso. Coinciden las tres secciones principales, ocho actividades numeradas, apertura/cierre y minutos indicados —incluidos introducción1 y conclusión3—. Canciones98/10/150; las duraciones ausentes permanecen pendientes. No se inventó una duración total ni se convirtieron los roles de ensayo en obligaciones oficiales.

La extracción conserva separadores y algunos signos residuales en el detalle (por ejemplo junto a la referencia del estudio). La advertencia de revisar frente al PDF sigue siendo necesaria. Las personas, clasificaciones y apoyo se eligieron exclusivamente para probar; **no constituyen un programa operativo aprobado**.

Impresiones capturadas: VM6 páginas y Pública4 páginas para el conjunto de programas visible en ese momento; PDF del periodo de Predicación1 página. Se renderizaron todas las páginas y se revisaron las de la semana importada contra la fuente. Texto/temas/nombres no quedaron recortados en las muestras; existe el caso de nota final aislada descrito abajo. Las copias de retirada/cancelación se crearon después de esas capturas; no se afirma que estuvieran incluidas en ellas.

## 6. Incidencias y propuestas mínimas

| ID | Tipo / severidad / estado | Evidencia y reproducción | Impacto y corrección mínima | Regresión |
|---|---|---|---|---|
|UAT-CSRF-01|Defecto confirmado del entorno · Alto · **Resuelto y reensayado**|Nombre UAT anterior vs [api.ts:103](../../frontend/src/lib/api.ts#L103); abrir editor→Vista previa→403 específico CSRF|Impedía escrituras React. Restaurado nombre estándar sobre host loopback exclusivo; sesión propia y controles intactos|Previa/guardar/publicar/corregir React; token ausente/incorrecto y origen ajeno403; separación por host|
|UAT-SEC-02|Exposición de clave ficticia · Medio · **Rotada/verificada**|Herramienta imprimió un helper con contraseña literal|Clave exclusiva UAT invalidada sin reset; helper eliminado; usar estados privados y ACL. La salida histórica sigue existiendo, con clave inválida|Anterior no autentica, nueva sí; no secretos versionados; no cambios de cuentas reales|
|UAT-AX-03|Defecto confirmado · Medio · **Abierto**|[Panel.tsx:647](../../frontend/src/components/Panel.tsx#L647) y [652](../../frontend/src/components/Panel.tsx#L652). En Limpieza, fin anterior al inicio→400: `aria-invalid=true`, pero `aria-describedby=null` y mensaje sin ID|El resumen visual alerta, pero el campo no está vinculado a su error específico para lectura asistida. Propuesta: ID estable del mensaje y asociación en el control, conservando reglas y diseño|Error400 y recuperación200; nombre/descripcion accesible; comprobar input/select/textarea y foco con teclado/lector. **Requiere aprobar cambio del producto**|
|UAT-DAT-04|Limitación confirmada de extracción PDF · Medio · **Abierta**|[guia.py:139](../../backend/reuniones/guia.py#L139); importar semana9–15/11 y comparar detalles con fuente/impresión: separadores/signos residuales|Necesita revisión editorial; no hubo exposición privada ni pérdida demostrada de temas/minutos. Propuesta: limpieza acotada de marcas de formato, sin eliminar texto ambiguo ni alterar referencias oficiales|Fixture del PDF compatible, contraste de todos los títulos/referencias/minutos; sin asignación automática. **No implementado; requiere revisión**|
|UAT-PRINT-05|Mejora opcional · Bajo · **Abierta**|`impresion-reunion-publica-4.png`: nota final pasa sola a última página al imprimir varios programas|Lectura completa, gasto de papel. Proponer agrupación prudente del cierre/nota en CSS de impresión; mantener posibilidad de notas largas|Impresión corta/larga, una y varias reuniones, sin recortes; no rediseño|
|UAT-AX-06|Limitación de verificación · P2 · **Pendiente**|`accesibilidad-final.log`: atajos sin cambio de DPR/ancho; lector no utilizado|No acreditar zoom nativo200% ni accesibilidad asistida por estas pruebas|Comprobación manual real futura; no sustituir con CSS ni atribuir participación humana inexistente|

No queda abierto un defecto Alto/Crítico confirmado en los recorridos principales probados después de corregir UAT. Esto no acredita los subcasos no ejecutados ni elimina los pendientes de accesibilidad/calidad.

## 7. Evidencia y estado conocido

Evidencia local, **fuera de Git**:

- `datos-locales/validacion-operativa/4b/resultados.json`: registro técnico con perfiles, estado inicial, observado y huellas.
- `http.json`:162 solicitudes/respuestas registradas, sin cabeceras de autenticación ni claves. No incluye todas las solicitudes generadas por navegador.
- Logs `*-ui.log`, snapshots y mediciones: operaciones reales React y resultados estructurados.
- `estado-final-negocio.json`, `auditoria-final.json` y `estado-final.json`: estado sintético conservado. `manifest.json` registra huellas de evidencia; los estados autenticados se excluyen de su lista compartible.
- `output/playwright/4b/` conserva evidencia previa y bloqueo; `output/playwright/4b-corregido/` contiene capturas/impresiones corregidas. Copias de la Guía/render permanecen locales.

Estado de negocio final: **8 personas,14 cuentas,2 grupos,11 reuniones,71 actividades,96 puestos,7 apoyos y9 salidas**. Se conservan2 contactos ficticios,2 territorios y3 manzanas. Entre las reuniones nuevas: ID7 Guía publicada/corregida, ID8 Pública publicada/corregida, ID9 copia limpia en borrador, ID10 retirada a borrador e ID11 cancelada. Salidas8/9: semana23–29/11 publicada/corregida, con un control privado sintético en8. No se borró historia operativa ni se conciliaron identidades.

La nota B rechazada se conserva en snapshot/log y captura del conflicto; no se guardó en el programa. Los navegadores de prueba se cierran al finalizar para no dejar formularios obsoletos abiertos. La base permanece disponible, **sin restablecerla**. Las cuentas siguen siendo temporales; los archivos de sesión no son entregables públicos.

## 8. Acceso, reanudación y decisiones antes de 4C

**Nuevo enlace:** http://127.0.0.2:18001/. El enlace anterior127.0.0.1:18001 ya no es el servidor UAT. Usar perfil de navegador exclusivo; no abrir la aplicación habitual sobre el host reservado127.0.0.2.

Credenciales: `datos-locales/validacion-operativa/credenciales.json`, lectura local privada. La entrada de reunionesA contiene la clave nueva; no copiarla al chat. Inicio/detención/limpieza mantienen las guardias exactas del [procedimiento](preparacion-4a.md), con el host actualizado:

```powershell
backend/.venv/Scripts/python.exe docs/validacion-operativa/herramientas/entorno.py servir
# Detener con Ctrl+C solo en esa terminal UAT.
```

El comando `verificar` de4A comprueba los **conteos de la semilla original**. Tras los recorridos de4B esos conteos ya no son los esperados: no interpretar ese rechazo de baseline como pérdida de aislamiento ni ejecutar un reset automático. Para comprobar solo la identidad actual, sin cambiar datos:

```powershell
backend/.venv/Scripts/python.exe -c "import sys; sys.path.insert(0,'docs/validacion-operativa/herramientas'); from entorno import configurar; configurar()"
```

Antes de4C se necesita:

1. Revisar este informe y decidir el tratamiento de UAT-AX-03 y UAT-DAT-04, sin cambios automáticos del producto.
2. Decidir si completar los subcasos técnicos pendientes antes de una autorización4C completa o limitar expresamente una primera sesión.
3. Acordar acceso presencial en este PC o una modalidad local controlada para móviles; no se habilitó acceso externo.
4. Elegir fecha, participantes por función y dispositivos. Preparar copias/estado inicial y fechasD adecuados; conservar esta evidencia antes de cualquier restablecimiento. El estado4B **no es la semilla4A intacta**.
5. Comprobar manualmente zoom nativo y planificar lector de pantalla. Las hojas de responsables y el registro humano siguen vacíos/No ejecutado.
6. Autorizar explícitamente4C. No convocar personas ni iniciar sesiones por inferencia.

**Recomendación:** los flujos principales están preparados técnicamente para revisión; mantener pendiente la aceptación humana y resolver/aceptar expresamente los pendientes anteriores antes de ampliar el alcance. Sin despliegue, Oracle, migración real ni push.
