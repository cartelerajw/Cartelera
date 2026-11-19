# Inicio controlado del piloto 4C

**21/10/2026, America/Montevideo.** Preparación técnica aprobada. Se autoriza mantener habilitado el piloto local; **el inicio requiere la confirmación del usuario**. No se inició sesión humana ni se completaron tareas o fichas por el participante.

## Lista breve — coordinador, inmediatamente antes de empezar

Actualización21/10/2026: usuario confirmó inicio como ensayo interno en computadora local. [UAT-VERIFY-TZ-01](uat-verify-tz-01.md) corregido y comprobado; verificaciones previas aprobadas y ficha privada nueva vacía. La tabla se conserva como lista reutilizable: sus casillas no son resultados humanos. Para comparar integridad usar `herramientas/verificar_semilla.py`, con tipos temporales normalizados a UTC y sin excluir columnas. No volver a comparar timestamps como texto sin normalizar.

Anotar hora y resultado de cada punto en una copia privada de esta lista. No reutilizar resultados del20/10 como si fueran actuales. Esta lista no ejecuta ni autoriza un reset.

| Control | Referencia y criterio | Resultado al inicio |
|---|---|---|
| Confirmación | Usuario confirma momento de inicio y quién operará personalmente. Identificar si es responsable habitual o ensayo interno del usuario. | Pendiente |
| Revisión | Base aprobada `87c27f7a0ef378dba9dc3453f642a09130479409`. Registrar HEAD exacto y `git status --short`. Cualquier documentación posterior debe estar identificada; ningún cambio funcional inesperado. | Pendiente |
| Identidad PostgreSQL | SQL `current_database(), current_user` = `cartelera_validacion_operativa`, `cartelera_validacion`; propietario también `cartelera_validacion`. Conexión solo mediante configuración UAT. | Pendiente |
| Línea base | Comparar datos de negocio con la semilla archivada y sus controles, no solo conteos. Referencias privadas: `4c-preparacion/estado-inicial-4c.json`, `inventario-semilla-4c.json`, `semilla-lista-4c.dump`. Conteos esperados:6 reuniones,27 partes,54 asignaciones,6 apoyos,5 salidas,8 personas,14 cuentas. Si no se puede verificar igualdad o hay diferencias, detener y revisar; nunca resetear automáticamente. | Pendiente |
| Programa nuevo | `UAT-PILOTO-VM-01` inexistente; sin reuniones VM del9–15/11/2026. Semilla D=20/10/2026: no presentarla como fecha del día21 ni cambiar el reloj para hacerla coincidir. | Pendiente |
| Servidor | Única escucha del proceso UAT en127.0.0.2:18001, ninguna LAN/Internet/túnel. Si está detenido, identificar primero el entorno y arrancar únicamente `entorno.py servir`. Si hay escucha inesperada, detener preparación, sin alterar procesos ajenos. | Pendiente |
| Aviso | Abrir portada y entrada de login: ENTORNO DE VALIDACIÓN — DATOS FICTICIOS visible. | Pendiente |
| Protecciones | Settings UAT correctos; CSRF middleware y permisos activos, `csrftoken` estándar y sesión UAT propia. No desactivar protección para resolver un error. No hace falta repetir la suite automatizada. | Pendiente |
| Cuenta temporal | `uat_reuniones_a` activa, permisos de reuniones equivalentes al perfil acordado, sin staff/superusuario ni privado; clave vigente disponible por vía privada. Verificar con comprobación técnica separada si hace falta, cerrar esa sesión y registrar la ayuda. No ejecutar P01 en nombre del responsable. | Pendiente |
| Guía | Archivo `C:\Users\David\Desktop\mwb_S_202611.pdf`, SHA256 `900859a7801085f21ce4aab6941ee9291e8aff86462a6a2dcc83ad7b9ebfed89`. Si falta o difiere, detener importación. | Pendiente |
| Registro | Nueva copia privada de ficha, sin resultados. Códigos de participante/dispositivo, sin nombres personales. Ventana privada independiente para visitante, sin sesión. | Pendiente |

Si falla cualquier punto, **no empezar**: registrar el motivo y comunicarlo al usuario. Un fallo no autoriza arreglos del producto, cambios de permisos ni limpieza. Si no puede establecerse una condición, queda pendiente; no asumir aprobación por silencio.

El respaldo histórico previo al reset fue restaurado y comparado satisfactoriamente. La semilla adicional se archivó después: su hash es `171d9171c941e6c448fc5da84c1565ad9cc5e554621dd793b74cc5d49141da69`. Verificar ese hash confirma el archivo, **no demuestra por sí solo que los datos vivos sigan iguales**. No restaurarlo sobre UAT ni crear otra base como efecto implícito de esta lista.

## Acompañamiento

Entregar solo [las consignas del participante](consignas-piloto-4c.md), una por vez. El [guion detallado](piloto-4c.md) con botones y resultados esperados es del facilitador. No mostrarlo como tutorial antes del intento.

El responsable usa personalmente la interfaz. Codex puede asistir ante un problema técnico comunicado, sin completar P01–P12, publicar ni corregir por él. El facilitador registra hechos: tiempo activo, ayudas A0–A3, errores, recuperación, resultado y autonomía separados. Si solicita una pista o instrucción técnica, dar la mínima ayuda y registrar momento/nivel/cantidad. Sin límite de tiempo.

Ficha independiente por participante y dispositivo: [plantilla vacía](observacion-piloto-4c.md). Resultados solo tras observación real o relato atribuido explícitamente al facilitador; no inferirlos de logs ni de pruebas anteriores. Documentación compartida sin contraseñas, cookies, valores privados ni nombres personales.

## Dispositivos y accesibilidad

Primer piloto presencial en la computadora local; no se retrasa por teléfono físico. Consulta en390×844, si se realiza, debe etiquetarse **simulación de escritorio**. Consulta móvil real queda pendiente para otra validación; ninguna alternativa de red/USB se configura ahora.

Antes de los subcasos manuales acordar disponibilidad de: navegador con indicador de zoom200%, teclado, lector ya disponible con operador y versión registrados, impresora/papel autorizado. Instrucciones en el guion. Zoom, teclado, foco, lector y papel se registran individualmente; lo no realizado queda **Pendiente**, sin declarar aceptación anticipada.

## Cierre, solo después de una sesión real

Preservar la ficha y evidencias autorizadas en carpeta privada, registrar incidencias y separar defecto técnico, dificultad de uso y preferencia. Elaborar informe de observación basado en hechos y proponer correcciones/reensayos para revisión. Si solo participa el usuario como ensayo interno, identificarlo así; no atribuir validación al responsable habitual.

No modificar el producto durante la sesión. No restablecer UAT al terminar, desplegar, hacer push ni aplicar conciliaciones. Las correcciones y la aceptación se deciden después; el inicio de este piloto tampoco autoriza producción.

## Comprobación de disponibilidad del21/10 (no es puerta de inicio)

Consulta técnica limitada: HEAD `87c27f7a0ef378dba9dc3453f642a09130479409`, árbol limpio antes de preparar estos documentos y escucha127.0.0.2:18001. No se inició login humano ni se reevaluó aquí toda la línea base. Los puntos de la tabla deben comprobarse inmediatamente antes del momento confirmado; sus resultados permanecen pendientes.
