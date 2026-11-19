# Entornos y consolidación local

## Aislamiento efectivo

| Entorno | Dirección / base | Uso durante el cierre |
|---|---|---|
| Técnico anterior | `http://127.0.0.4:18004/` / `cartelera_admin_figma_20261101` | Recuperación del servidor, consultas de lectura e integridad. Sin resiembra, migraciones ni edición de negocio |
| Cierre nuevo | `http://127.0.0.5:18005/` / `cartelera_cierre_20261118` | Fixtures ficticios nuevos; escrituras, publicación y cuentas técnicas temporales para pruebas |
| Suite nueva | `test_cartelera_cierre_20261118` | Django TestCase/TransactionTestCase; no es una base de consulta operativa |
| Restauración nueva | `cartelera_restore_cierre_20261118` | Destino vacío comprobado antes de `pg_restore`; restauración ficticia preservada |
| Aceptación preparada nueva | `http://127.0.0.6:18006/` / `cartelera_aceptacion_20261119` | Línea base ficticia limpia y archivada; 14 cuentas sin último acceso, cero sesiones; sin tareas humanas |
| UAT | `.2:18001` / `cartelera_validacion_operativa` | No se conectó ni modificó. El cierre no ejecuta P01–P12 ni certifica 4C |
| Carga operativa | No consultada | Diagnóstico anterior conservado como histórico; no se asume vigencia |

Las bases técnicas verificaron nombre exacto, usuario y propietario `cartelera_validacion` antes de consultas de negocio. El rol sigue sin SUPERUSER ni CREATEDB. Solo se usó la conexión de mantenimiento `postgres` para crear destinos nuevos y ausentes; no se otorgaron privilegios adicionales.

Los servidores de prueba escuchan exclusivamente direcciones loopback. `.5` admite únicamente Host `127.0.0.5`, tiene cookie de sesión propia, avisos ficticios y `no-store`. `.4` conserva su configuración separada y sus datos. No se sustituyó `frontend/dist`, utilizado por otros ensayos: los builds técnicos están en carpetas privadas separadas.

## Arranque del entorno nuevo

Desde la raíz del repositorio, una vez preparada la base nueva como en esta revisión:

```powershell
$env:PYTHONPATH = "$PWD/datos-locales/cierre-integral-20261118/dependencias"
backend/.venv/Scripts/python.exe datos-locales/cierre-integral-20261118/runtime.py servir
```

El servidor ya queda iniciado al terminar esta revisión. No lanzar otra instancia si responde la URL. Para uso autónomo puede ejecutarse con `Start-Process -WindowStyle Hidden`, con registros privados. No utilizar `preparar` sobre ningún entorno existente.

La preparación humana nueva `.6` también queda iniciada. Su lanzador es `datos-locales/aceptacion-preparada-20261119/runtime.py servir`, con el mismo overlay de dependencias. Tiene Host/cookie/puerto propios. `linea-base.json`, respaldo y ficha vacía están en esa carpeta privada; `verificar-preparacion.py` vuelve a comparar las 33 tablas UTC sin iniciar sesión. Esa comparación es válida antes de la sesión; una vez que el participante trabaje, las diferencias deben registrarse como resultados, no borrarse para recuperar la semilla.

El overlay `dependencias` contiene las versiones corregidas de paquetes **ya existentes**. Las pruebas no actualizaron `backend/.venv` porque es compartido con otros entornos. Una futura instalación independiente debe instalar `backend/requirements.txt`; antes de actualizar un entorno existente hay que identificarlo y respetar su autorización. Los archivos `.env`, credenciales y estados de sesión no se distribuyen ni se imprimen en la documentación.

## Git

Rama inicial y final: `main`. Base inicial: `68ff42fc21cae48b4d469c2df398b4a8c56f2a9b`. Se protegieron los 59 archivos modificados/nuevos mediante ZIP, parche y manifiesto privados; no se descartó trabajo previo ni se usó `git add -A`.

| Commit local | Contenido |
|---|---|
| `47b4f86` | Verificador temporal y documentación histórica 4C, separados del producto |
| `a63cd87` | Componentes/editores interdependientes y pruebas de edición por renglón |
| `71d6aa3` | Dirección pública presencial y migración preexistente de metadatos |
| `45b0768` | Mapa regional, navegación y pruebas |
| `fca1b67` | Informes históricos y estado inicial de esta fecha |
| `d073cd8` | DRF/Pillow y regresiones de límites/charset |
| `9056a08` | Paginación del PDF y regresiones de salida breve/extensa |
| `7d49364` | Doble guardado y respuesta perdida en navegador |
| `4740363` | Regresión versionable de los tres editores y 18 catálogos móviles |

Los archivos compartidos entre grupos se dividieron en el índice sin sobrescribir las copias de trabajo. La documentación de cierre y la normalización de sus pruebas quedan en commits posteriores identificables con `git log --oneline`.

La migración `predicacion/0006_direccion_encuentro_publica.py` ya existía al inicio: cambia etiquetas/ayuda, no mueve datos. Se consolidó después de probarla en base nueva; no se aplicó sobre UAT ni operativa durante esta tarea.

Se revisaron los archivos realmente versionados y la exclusión de `.env`, `datos-locales`, estados de sesión, respaldos, `output/playwright`, dependencias, cachés y builds. Los commits no contienen esos artefactos. No hubo push, merge remoto ni publicación del repositorio.
