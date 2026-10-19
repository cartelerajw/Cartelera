# Procedimiento de conciliación de nombres pendientes

Actualización: el plan presentado está aprobado **como documento de revisión**, sin autorización para aplicar correspondencias. Ver la [propuesta sencilla de revisión por aparición](revision-identidades-responsables.md), que separa confirmar identidad de autorizar creación de un registro. No se ejecutaron decisiones ni cambios operativos.

Estado: procedimiento aprobado; generador de plan en solo lectura implementado. No se aplican correspondencias ni se modifican registros. 18/10/2026. Resumen/versionado en el [informe A02](implementacion-a02-validacion.md).

Desde `backend/`, ejecutar `python manage.py preparar_plan_conciliacion`. Fuentes predeterminadas: `datos-locales/carga-publica-2026-10-16/`; salida nueva bajo `datos-locales/planes-conciliacion/`. `--fuentes` y `--salida` deben permanecer en `datos-locales`. La consulta se ejecuta en transacción de solo lectura y el comando no sobrescribe una carpeta existente. No existe opción de aplicación.

La entrega presentada es `a02-20261019T012404Z`, huella canónica `f9380e614c0ac5b2a1ba1d02df5fa5fdf3227fdfe9e8479e062ff89d783b2383`. Abrir `LEEME.md` en `datos-locales/planes-conciliacion/plan-20261019T012404Z/`; consultar procedencias y destinos en `plan.json`; registrar decisiones individuales en `revision.json` sin editar el plan. La huella se calcula sobre su JSON canónico sin la propiedad `huella_sha256`, no sobre los bytes con sangría. Una nueva ejecución crea otra versión; su aprobación no se hereda. Las fuentes son las conservadas del 16/10, no una verificación de vigencia externa.

Fuentes de trabajo: informes privados conservados en `datos-locales/carga-publica-2026-10-16/`. El informe actual contiene 123 apariciones y 70 nombres fuente, incluidos marcadores que no necesariamente representan personas. No trasladar nombres, contactos ni archivos originales al repositorio.

## 1. Preparar una revisión sin escrituras

Leer en transacción de solo lectura los informes y los IDs actuales de personas/puestos/conductores. Cada aparición debe tener una clave estable de procedencia: archivo fuente, hash, pestaña/fila o clave original, programa/fecha/actividad/rol y, si existe, ID del registro destino. No usar solo el nombre como identificador de una asignación.

Detectar diferencias entre el informe conservado y la base actual. Si alguien ya resolvió el puesto manualmente, marcar «ya resuelto / revisar» en vez de sobrescribirlo con el candidato del informe.

## 2. Clasificar candidatos

| Situación | Tratamiento |
|---|---|
| Nombre exacto con un único candidato activo | Presentar como coincidencia exacta para confirmación; no aplicar automáticamente. |
| Solo diferencias de tildes, mayúsculas o espacios | Presentar como variante de escritura; no equivale a identidad confirmada. |
| Varios candidatos, abreviaturas, apodos u homónimos | Ambigua. Mostrar los candidatos existentes con sus IDs y contexto mínimo autorizado; solicitar evidencia al responsable. |
| Sin candidato | Pendiente. Buscar en el catálogo existente antes de proponer un alta. No crear persona automáticamente. |
| Marcador como «A confirmar» o una función | No tratarlo como persona; conservar el puesto pendiente y su procedencia. |
| Candidato inactivo | Revisar historia y fecha; no reactivar ni reasignar por suposición. |

Un mismo nombre de fuente no se confirma globalmente si sus apariciones pueden corresponder a personas diferentes. La confirmación debe poder hacerse por aparición o por un conjunto explícito de claves revisadas.

## 3. Preparar un plan revisable

Archivo privado de plan, separado del informe original, con:

- ID y versión del plan, fecha y huellas de las fuentes.
- Claves de las apariciones y registros destino exactos.
- Valor actual y cambio propuesto por ID de Persona existente.
- Tipo de coincidencia, evidencia o referencia de confirmación y responsable de la revisión.
- Estado «pendiente / confirmado manualmente / descartado / sin resolver».
- Conteos de cambios, casos omitidos, ambigüedades y posibles duplicados.

Ejemplo ficticio: `puesto_id=501`, `persona_actual=null`, `persona_propuesta=27`, `origen=S05:fila-84`, `estado=pendiente`. La propuesta no escribe nada por existir en el archivo.

Antes de sugerir una persona nueva, buscar exactos, normalizados y candidatos cercanos; una coincidencia cercana tampoco autoriza fusionar personas. Toda alta o fusión requiere una decisión independiente y no forma parte de este procedimiento autorizado.

## 4. Revisión y autorización

Entregar una vista previa con cada antes/después y el total de registros afectados. Requerir confirmación manual de identidad y autorización del usuario para aplicar una **versión y huella concretas del plan**. Una autorización de preparación o una sugerencia textual no equivale a aprobación de aplicación.

Los casos sin evidencia permanecen pendientes; no rellenarlos con una persona ficticia ni con el primer resultado de búsqueda. No eliminar historia ni modificar los documentos fuente.

## 5. Aplicación futura, solo después de autorización

No hay comando de aplicación implementado en esta entrega. La futura operación deberá ser transaccional, comprobar que las fuentes/plan no cambiaron y bloquear los registros destino para verificar su valor actual. Si otro editor cambió un puesto o el destino no existe, detener ese plan para revisión, sin sobrescribir silenciosamente.

Aplicar solo confirmaciones autorizadas. Conservar el plan y el resultado en almacenamiento privado; registrar autor, operación e ID/huella del plan en la auditoría existente sin contactos ni secretos. Mantener procedencia por aparición: una persona puede tener muchas asignaciones y no debe perderse qué fuente originó cada una.

No copiar nombres fuente a notas públicas como sustituto de la conciliación. Repetir el mismo plan no debe duplicar personas ni asignaciones. No publicar programas como consecuencia de resolver nombres.

## 6. Verificar y conservar evidencia

Conciliar IDs y conteos antes/después, revisar los pendientes restantes y comprobar que solo cambiaron los destinos autorizados. Validar que contactos, cuentas, fechas, estados de publicación y asignaciones ajenas al plan quedaron intactos.

Probar antes el procedimiento con datos ficticios: coincidencia única, homónimo, marcador sin persona, destino ya asignado, cambio concurrente, persona inactiva y repetición del plan. La futura reversión debe usar los valores anteriores del plan y comprobar que no hubo cambios posteriores; nunca hacer una actualización masiva por nombre.

Los originales y planes contienen datos personales: acceso restringido, fuera de Git. Este diseño no configura almacenamiento externo ni cuentas; la conservación fuera del equipo se decidirá con el procedimiento de copias autorizado para una etapa posterior.
