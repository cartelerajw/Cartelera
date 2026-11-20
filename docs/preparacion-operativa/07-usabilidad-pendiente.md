# Usabilidad pendiente, sin rediseño

No se modificaron portada, componentes, estilos, tipografía, colores, iconos ni Figma. La apreciación del propietario de que el diseño aún no satisface queda reconocida como **opinión del propietario**, no como un resultado atribuido a todos los responsables.

| ID | Evidencia disponible | Clase / impacto | Tratamiento ahora |
|---|---|---|---|
| UX-01 | En el cierre, una VM importada completa requirió 17 intentos de guardado/publicación, incluido un rechazo esperado | Comodidad P2 por evaluar; dato técnico, no tiempo humano | Medir repetición y ayuda en A01; conservar guardado explícito y atomicidad |
| UX-02 | La edición por renglón guarda el programa o semana completa | Riesgo de comprensión si el responsable cree guardar solo una fila | Verificar mensaje y comprensión en sesión; corregir si causa error real |
| UX-03 | Pérdida de respuesta tras commit conserva edición y puede producir 409 al reintentar | Limitación conocida; no es pérdida silenciosa demostrada | Usar manual de reabrir/comparar; observar si impide terminar |
| UX-04 | Cambios no guardados viven en el navegador | Limitación sin autoguardado ni versiones paralelas | Confirmar que los avisos se comprenden; no introducir otro diseño por defecto |
| UI-01 | Preferencia expresa del propietario por mejorar apariencia y experiencia | Diseño general pendiente P3 | Posponer a rediseño específico |
| ACC-01 | No hay prueba con lector de pantalla ni teléfono físico en esta etapa | Cobertura pendiente | Programar sesión; no declarar conformidad WCAG completa |

No se detectó aquí un nuevo defecto funcional bloqueante: esta etapa no repitió toda la auditoría UI. Si aparece uno en una sesión, registrar pasos, esperado/observado, frecuencia realmente medida, captura privada, severidad, dependencia y corrección mínima. Si todavía no se observó, marcar frecuencia/descripción como pendientes, no inventarlas.

Ficha de registro para futuras sesiones: pantalla/tarea → evidencia → tipo (funcional, UX bloqueante, UX no bloqueante, estético) → impacto → frecuencia → prioridad → propuesta → prueba de regresión → decisión. El objetivo no es acumular preferencias visuales como P1.
