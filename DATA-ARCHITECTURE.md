# Arquitectura de datos — Prediagnóstico CREA Y MONETIZA

## Decisión técnica

MySQL en Hostinger es la fuente de verdad del prediagnóstico. GoHighLevel es el sistema de gestión comercial, seguimiento y comunicación; no es el repositorio histórico primario.

## Flujo de cada evaluación

1. El navegador envía el formulario completo al servidor de la aplicación.
2. El servidor valida correo, teléfono, consentimiento y las 14 respuestas.
3. En una única transacción MySQL guarda:
   - Identificación y datos de contacto.
   - Contexto profesional y comercial.
   - Las 14 respuestas originales (IDs de pregunta y opción).
   - Resultado, pilares, confianza y puntuaciones.
   - Una tarea pendiente en `ghl_sync_jobs`.
4. Después de confirmar el commit, el servidor sincroniza el contacto y una nota legible en GHL.
5. La nota se identifica con el UUID de evaluación. Si se repite la sincronización, se actualiza la nota de esa evaluación en vez de crear otra.
6. Si GHL no está disponible, la evaluación ya está guardada. La tarea queda pendiente y se reintenta con espera incremental; las tareas interrumpidas por un reinicio se recuperan.

## Responsabilidades

- Aplicación: captura y cálculo del prediagnóstico.
- Hostinger MySQL: histórico íntegro y consultable para análisis.
- Servidor Node.js: validación, persistencia, sincronización y reintentos.
- GoHighLevel: ficha comercial, nota, citas y comunicaciones.

No se deben mantener dos procesos independientes creando el mismo contacto o la misma nota. La automatización de GHL debe concentrarse en el seguimiento por cita y el envío del correo correspondiente. Antes de activarla junto con esta rama, revisar y retirar de esa automatización las acciones duplicadas de crear/actualizar contacto y añadir nota, si la sincronización del servidor ya está activa.

## Datos preparados para analítica

La tabla `assessments` conserva los JSON originales y añade campos para:

- `booking_status`: pending, booked o not_booked.
- `booked_at`, `booking_id`, `booking_source`.
- `email_outcome`: pending, booking_confirmation, no_booking_result o failed.

Estos campos quedan preparados para recibir posteriormente los eventos de reserva y correo desde GHL. No se consideran poblados hasta configurar y probar esa devolución de eventos.

## Reglas de despliegue

- No desplegar esta rama sobre producción hasta aplicar las migraciones en Hostinger y completar las pruebas.
- No borrar ni recrear la tabla `assessments`.
- No subir credenciales ni tokens a GitHub.
- Probar primero con contactos ficticios y comprobar la fila en MySQL, el estado de `ghl_sync_jobs`, el contacto y la nota en GHL.
