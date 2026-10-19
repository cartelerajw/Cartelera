# Predicación telefónica: propuesta técnica mínima

14/10/2026. Para revisión: sin código, cambios de esquema, carga real ni despliegue.

## Confirmado

**Vigencia confirmada:** únicamente el día de la salida, desde las 00:00 inclusive hasta las 00:00 del día siguiente exclusive, en America/Montevideo. Django comparará la fecha local del servidor con Salida.fecha; no depender de la fecha del navegador ni de la zona UTC del alojamiento. Esta regla global no necesita campos de vigencia nuevos. El acceso no comienza el día anterior ni persiste por una asignación histórica. En una pantalla abierta se deberá volver a comprobar autorización al cambiar el día y retirar los datos visibles; toda consulta posterior vuelve a validar en servidor. No se puede revocar información ya copiada por quien tuvo acceso legítimo.

Presencial requiere esquina/dirección de encuentro y territorios. Telefónica requiere territorios; su conductor asignado puede consultar los números correspondientes. Auxiliares, otras cuentas y permisos privados generales no conceden ese acceso. La asignación de una salida presencial no habilita teléfonos.

## Modelo propuesto

- Reutilizar Salida, Territorio, Manzana y la vinculación Persona.usuario. No crear un modelo separado para grupos de predicación por modalidad.
- Añadir `telefonica` a Salida.modalidad. Conservar `virtual` como valor de compatibilidad, sin convertir registros ni confundir un medio de reunión con la actividad telefónica. Decidir posteriormente si se sigue ofreciendo para nuevas salidas.
- Reutilizar Salida.territorios en ambas modalidades; presencial conserva lugar requerido, telefónica no exige un punto presencial. Propuesta: territorios pueden estar pendientes en borrador, obligatorios al publicar para ambas modalidades; esta obligatoriedad aún requiere aprobación.
- Proponer TelefonoManzana: FK a Manzana con PROTECT, numero como texto, observaciones privadas opcionales y activo. Su territorio se obtiene de manzana.territorio, no se duplica. No crear personas de la congregación para contactos del territorio. Campos todavía sujetos a aprobación, sin archivo de migración.
- Las manzanas actuales tienen etiqueta y punto opcional; no inventar límites de manzanas. Sus puntos bastan para asociar teléfonos; los polígonos son otra ampliación.

## Autorización en Django

Endpoint propuesto: GET `/api/salidas/<id>/telefonos/`, autenticado y no-store. Comprobar en cada petición: Persona activa vinculada a request.user, identidad de conductor de esa salida, estado publicado, modalidad telefónica, ventana temporal vigente y pertenencia de cada manzana a territorios actualmente asignados. Estado publicado y vigencia son condiciones propuestas: no conceder acceso por borradores/canceladas ni por asignaciones históricas indefinidas. La duración está pendiente de respuesta del usuario.

No exigir is_staff para consultar: un conductor con cuenta vinculada puede no ser personal. No incorporar excepciones por superusuario a la regla de lectura de la aplicación. Cambiar conductor/territorios/modalidad, cancelar o retirar la salida revoca acceso en consultas siguientes. Propuesta: contactos activos de manzanas/territorios activos; definir el efecto de desactivar un territorio antes de publicar programas que lo incluyan.

No devolver números, observaciones ni enlaces telefónicos mediante API pública, mapa, PDF, selector de catálogos o permisos generales. Ajustar los enlaces_telefonos existentes: hoy se devuelven con permiso privado general; eso no satisface la regla nueva. Si temporalmente se mantienen, deben pasar por la misma comprobación por salida. Un enlace externo que revela todo un libro o permite continuar consultando después de revocar acceso no garantiza esta política: preferir consulta interna de filas autorizadas y no prometer revocación de documentos externos ya accesibles.

Consulta y mantenimiento son decisiones distintas: falta definir quién carga/corrige números. No registrar TelefonoManzana en Admin con listado global visible a personal, ni añadir permisos generales de consulta que salten la asignación. Tampoco introducir números en logs/auditoría textual de cambios. El acceso técnico directo de administración de base de datos queda fuera de la autorización de pantallas/API y no puede impedirse con un permiso Django.

## Interfaz propuesta

Formulario de salida con modalidad explícita. Presencial muestra lugar y territorios; telefónica muestra territorios. No eliminar datos al alternar sin avisar; al guardar comprobar combinaciones y campos aplicables en servidor.

En Mi ficha, cada salida telefónica elegible ofrece “Consultar teléfonos”, agrupados por manzana. Este botón consulta el endpoint específico; no descargar todas las listas al iniciar sesión ni guardarlas en localStorage. Si caduca/revoca acceso con la pantalla abierta, limpiar la lista ante nueva consulta rechazada; acordar refresco temporal de autorización para no mantenerla visible indefinidamente. Información ya vista o copiada no puede revocarse retroactivamente.

La consulta pública y PDF identifican “Predicación telefónica” y territorios, nunca los números. Corregir también el fallback actual de PDF “Reunión virtual” cuando falta lugar; no basta añadir una opción al formulario.

## Historial y mapas

Planificación en Salida; ejecución en TrabajoTerritorial. Consultar registros desde territorio y manzana, sin copiar el historial dentro de Territorio ni completar trabajos automáticamente al pasar la fecha de una salida. Un vínculo opcional TrabajoTerritorial→Salida podrá evaluarse cuando se necesite asociar ejecución con planificación.

La vista “Último trabajo registrado” actual mide cualquier registro conocido, no exclusivamente predicación telefónica ni finalización. Para separar historial telefónico/presencial hará falta registrar esa dimensión en trabajo realizado, no deducirla retrospectivamente. Campañas requieren su definición funcional antes de nuevos modelos/colores.

## Migración y pruebas previstas

Tras aprobación: migración nueva para choices de modalidad y creación de TelefonoManzana, conservando registros anteriores. No importar teléfonos ni transformar virtual automáticamente. El conductor nullable de borradores es una decisión ya aprobada conceptualmente, aún sin aplicar; coordinarla con su futura implementación, sin adelantar otros editores.

Probar en base aislada con datos ficticios: conductor correcto, auxiliar rechazado, otra cuenta, usuario sin ficha, presencial/virtual/borrador/cancelada rechazadas, vigencia y límites horarios Montevideo, territorios ajenos, cambio de asignación y ausencia de números en API/PDF/mapa/logs. Verificar también todas las rutas alternativas de acceso, incluido Admin y enlaces antiguos.

## Decisiones pendientes

1. Ventana resuelta: solo el día de la salida en America/Montevideo, sin campos adicionales. Sustituye las alternativas de vigencia mencionadas en el análisis previo.
2. Aprobación del modelo TelefonoManzana y necesidad de observaciones; responsables de carga/mantenimiento sin acceso general de lectura implícito.
3. Territorios obligatorios al publicar y acceso solo para salidas publicadas vigentes.
4. Mantener o dejar de ofrecer virtual en nuevas salidas, conservando historial en ambos casos.

Esta propuesta no autoriza todavía migración ni implementación del editor de predicación. El editor de Vida y Ministerio y su extensión de persistencia siguen en espera de su aprobación específica.
