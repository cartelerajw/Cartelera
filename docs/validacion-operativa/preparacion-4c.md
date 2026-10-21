# Propuesta de preparación por sesión — 4C no autorizada

**Actualización posterior:** el usuario aprobó la preparación técnica y el restablecimiento condicional concreto. [Resultado de la preparación](informe-preparacion-4c.md) y [guion específico](piloto-4c.md). Convocatoria y ejecución humana siguen sin autorización. El procedimiento siguiente se conserva como propuesta histórica; no autoriza otro reset por sí solo.

**Propuesta para revisión, no ejecutada.** 4B/4B.1 son pruebas técnicas. No hay aceptación de responsables ni autorización de restablecer UAT. Este documento no introduce otro comando destructivo.

## Organización recomendada

Realizar una sesión por vez, con línea base ficticia conocida y archivo de evidencias antes de pasar a la siguiente. La base actual tiene 11 reuniones y 9 salidas, conserva controles y correcciones técnicas; **no debe presentarse como una instalación vacía**. Reiniciar el servidor no restablece datos.

Antes de cada sesión, el facilitador registrará: identificador de sesión, fecha/zona America/Montevideo, versión y hashes, navegador/dispositivo/resolución, perfiles asignados y línea base elegida. Copiará [resultados](resultados.md) e [incidencias](incidencias.md) como fichas nuevas, sin completar observaciones anticipadas. Usará el [guion](guion.md) y los [escenarios](escenarios.md), con personas y programas exclusivamente ficticios.

La primera sesión propuesta prioriza Vida y Ministerio de principio a fin; después se decidirá el resto. La Guía de noviembre de 2026 sirve como referencia fija, sin inventar contenido oficial. Para teléfonos, la fecha de prueba será el día real en Montevideo: no cambiar el reloj ni reinterpretar aquella semana histórica como «hoy».

## Preparación técnica, solamente tras aprobación

1. Acordar ventana exclusiva: ninguna sesión o suite simultánea. Detener únicamente el servidor identificado de UAT y cerrar sus navegadores; comprobar proceso, dirección loopback y puerto antes de detenerlo.
2. Archivar en carpeta privada nueva las fichas/evidencias anteriores, sus hashes y un respaldo custom de **`cartelera_validacion_operativa`**. Comprobar catálogo, integridad y espacio. No sobreescribir los archivos de 4B/4B.1. No confundir `pg_restore --list` con un ensayo de restauración; acordar ese ensayo en otra base ficticia antes de depender del respaldo para recuperación.
3. Verificar por SQL nombre **`cartelera_validacion_operativa`**, usuario y propietario **`cartelera_validacion`**, y ausencia de conexiones de otros procesos. La configuración habitual no debe apuntar a UAT. Registrar solo metadatos, nunca secretos. Si falla una condición, detener el procedimiento; no ampliar permisos ni terminar conexiones ajenas automáticamente.
4. Con aprobación explícita del restablecimiento concreto, el auxiliar existente `herramientas/entorno.py` admite `restablecer --confirmar cartelera_validacion_operativa`. Ejecutado con el Python local del backend, elimina el contenido de **esa base ficticia** mediante `flush` y vuelve a sembrar permisos y controles ficticios. No ejecutarlo ahora. No usar `limpiar` como alternativa: elimina recursos. La confirmación literal y guardia SQL del auxiliar **no sustituyen** la revisión manual previa de propietario, conexiones, respaldo y destino.
5. Revisar las credenciales ficticias regeneradas en el archivo privado, invalidar los estados de sesión anteriores y preparar perfiles nuevos. No imprimir claves en guiones, informes ni capturas. No crear cuentas operativas.
6. Verificar la línea base 4A con la herramienta existente, después de sembrarla. `verificar` espera los conteos iniciales: **no se aplica al estado evolucionado actual para forzar un reset**. Ante diferencias, investigar y registrar; nunca vaciar por iniciativa automática.
7. Arrancar `herramientas/entorno.py servir`, comprobar el aviso de entorno ficticio y exclusivamente `http://127.0.0.2:18001/`. Mantener `csrftoken` estándar, sesión UAT propia y CSRF activo. No dirigir Vite al backend habitual ni abrir LAN/Internet durante esta preparación.
8. Anotar conteos y ejemplos iniciales de cada tarea. Preparar una copia de trabajo por escenario cuando corresponda; no corregir ni publicar un control histórico por error. Si el guion necesita datos adicionales, describirlos y autorizar su preparación ficticia antes de la sesión.

## Sesión y cierre

El responsable realiza las tareas; el facilitador observa tiempos, ayudas, errores técnicos, dificultades de uso y preferencias por separado. No completar tareas silenciosamente por él. Registrar cambios sin guardar, pendientes de publicación, vista previa y corrección sin retirada automática. La publicación será solamente ficticia.

Probar teclado, lector y zoom nativo con controles reales del navegador. Para móvil, acordar dispositivo y acceso de prueba seguro antes de abrir interfaces de red: reducir una ventana no equivale a usar un teléfono. La impresión virtual técnica no sustituye el papel. Lo no ejecutado se marca pendiente.

Al terminar, guardar fichas, capturas sin claves y estado final; archivar antes de cualquier nueva limpieza. Cerrar sesiones, detener el servidor si corresponde y conservar respaldo/manifiesto. Para otro participante, repetir desde la preservación y una nueva aprobación aplicable de restablecimiento; no mezclar sus datos/resultados con los de otro.

## Alternativa sin restablecimiento

Se pueden preparar copias ficticias identificadas por sesión dentro del UAT actual, previa autorización. Es menos aislado: catálogos y semanas preexistentes siguen compartidos, y una selección por periodo podría incluir controles anteriores. Debe explicitarse el estado inicial y delimitar cada escenario; no afirmar equivalencia con una base limpia. Se recomienda la preparación secuencial con línea base restaurable.

## Decisiones solicitadas para la etapa siguiente

- Revisar 4B.1 y autorizar o ajustar este procedimiento; no implica despliegue.
- Elegir línea base limpia por sesión o copias sobre UAT conservado. Autorizar separadamente el restablecimiento que se vaya a realizar, preservando antes toda evidencia.
- Definir responsable, facilitador, dispositivo y fecha del piloto, sin convocarlos todavía.
- Acordar ensayo de restauración aislado y verificaciones manuales de lector, zoom, móvil e impresión.

La base de suite `test_cartelera_validacion_4b1` es independiente y no es línea base humana. Su eventual eliminación requiere comprobar su nombre literal y propietario; queda conservada, no se elimina como parte de esta propuesta. La base operativa, Oracle, despliegue y conciliaciones permanecen fuera de alcance.
