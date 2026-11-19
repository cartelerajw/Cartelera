# UAT-VERIFY-TZ-01 — Falso positivo por representación de zona horaria

**21/10/2026, America/Montevideo.** Clasificación: defecto del procedimiento de verificación, no del producto. Causa identificada y diagnóstico aprobado por el usuario. Estado inicial: pendiente de corrección y comprobación del verificador. **Estado actual: corregido y comprobado; bloqueo de integridad levantado.** No se ejecutó ninguna tarea humana para comprobarlo.

## Causa y referencia

La comparación textual de COPY trató como distintos timestamps equivalentes en UTC−03 (herramientas PostgreSQL) y UTC (conexión Django). Afectaba `auth_user.last_login`, `auth_user.date_joined` y `django_migrations.applied`. No existían cambios reales de esos instantes, cuentas, contraseñas, grupos, permisos o negocio.

Referencia inalterada: archivo privado `4c-preparacion/semilla-lista-4c.dump`, posterior al restablecimiento y a los logins técnicos de preparación, creado20/10/2026 a22:38:27 Montevideo. SHA256 `171d9171c941e6c448fc5da84c1565ad9cc5e554621dd793b74cc5d49141da69`. No se utiliza el respaldo anterior a la rotación. Contiene hashes y metadatos de autenticación; no distribuir ni imprimir sus valores.

## Corrección limitada al procedimiento

`herramientas/verificar_semilla.py` compara todas las columnas de las33 tablas. Consulta el tipo PostgreSQL: timestamps con zona se comparan como instantes UTC con seis decimales; timestamps/horas sin zona no reciben una zona inventada. NULL se distingue de texto literal. Contraseñas, permisos y otros campos siguen estrictos; no se excluyen columnas de autenticación. Se conservan multiplicidades de filas y no se depende de su orden. Datos inesperados o no reconocidos bloquean la verificación.

El procedimiento exige identidad/propietario UAT y transacción de solo lectura, además del hash exacto de la semilla. Extrae el respaldo a memoria con `pg_restore --file=-`, sin conexión ni restauración. No incorpora cambios de modelos, migraciones, lógica funcional, cuentas o permisos.

## Comprobación

Ocho pruebas de procedimiento aprobadas: equivalencia de zonas, instantes diferentes, diferencias de un microsegundo, NULL y literal escapado, cambios de autenticación/permisos, cambio real de fecha de autenticación, orden/multiplicidad y rechazo de timestamp sin desplazamiento donde se requiere zona.

```powershell
backend/.venv/Scripts/python.exe -m unittest discover -s docs/validacion-operativa/herramientas -p test_verificar_semilla.py -v
```

Verificación actual sobre UAT: **33/33 tablas y23/23 tablas de negocio coinciden**, cuentas y permisos intactos, cero diferencias inexplicadas. `UAT-PILOTO-VM-01` inexistente y semana libre. Ningún reset ni restauración repetida.

Se completó la lista previa: HEAD87c27f7 con cambios únicamente de acompañamiento/verificador autorizados; base, rol y propietario correctos; escucha del proceso UAT exclusivamente127.0.0.2:18001; aviso ficticio en portada y login; CSRF activo y rechazo anónimo403; permisos del editor y clave temporal comprobados sin iniciar sesión ni actualizar contraseña; Guía con hash esperado. Cero sesiones. Nueva ficha privada idéntica a plantilla, sin resultados.

Evidencia técnica: `datos-locales/validacion-operativa/ensayo-interno-4c-20261021-221721/verificaciones-previas.json`; ficha vacía en la misma carpeta. No contiene contraseñas, hashes de contraseñas, tokens ni valores privados. El informe técnico no se incorpora como resultado humano.

**ENSAYO INTERNO 4C — LISTO PARA P01.** El usuario operará personalmente. P01–P12 no ejecutadas; sin cambios de negocio, login del participante, restablecimiento, despliegue, commits o push.
