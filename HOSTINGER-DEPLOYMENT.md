# Despliegue en Hostinger — Prediagnóstico CREA Y MONETIZA

## Estado
Esta rama contiene la aplicación React, el servidor Express, persistencia MySQL y una cola durable para sincronización con GHL. Es una rama de preparación: no desplegar hasta aplicar las migraciones y completar pruebas integrales.

## Variables de entorno del servidor
Configurar en el panel de Node.js de Hostinger (no subir secretos a GitHub):

- NODE_ENV=production
- PORT (Hostinger puede asignarlo automáticamente)
- APP_URL=https://app.soypatricialoaiza.com
- DB_HOST
- DB_PORT=3306
- DB_NAME
- DB_USER
- DB_PASSWORD
- GHL_PRIVATE_INTEGRATION_TOKEN (token privado de la integración GHL; guardar solo en variables de entorno)
- GHL_LOCATION_ID=RhqYezimtNPKgEtNidin

## Base de datos y conservación de datos

**Elegir solo una de estas rutas; no combinar el esquema completo con las migraciones.**

### Ruta A — Base MySQL nueva o reinicializada (recomendada antes del lanzamiento)
1. Crear la base MySQL y su usuario en Hostinger.
2. Importar `database/schema.sql` desde phpMyAdmin. Este archivo ya crea `assessments` con los campos de reservas y `ghl_sync_jobs`.
3. No ejecutar las migraciones `001` ni `002`: duplicarían objetos o columnas que ya existen en el esquema completo.

### Ruta B — Conservar una base existente con la tabla antigua `assessments`
1. Hacer y verificar una copia de seguridad.
2. Ejecutar una sola vez `database/migrations/001_create_ghl_sync_jobs.sql`.
3. Ejecutar una sola vez `database/migrations/002_add_booking_analytics_fields.sql`.
4. Ejecutar una sola vez `database/migrations/003_add_result_token_hash.sql` para proteger el acceso a los resultados.
5. No importar encima `database/schema.sql` ni repetir las migraciones: están diseñadas para la estructura antigua y no son idempotentes.

Después, configurar las variables DB_* en la aplicación Node.js.

Si la base contiene exclusivamente datos de prueba, se puede optar por la Ruta A después de verificar la copia de seguridad. Una vez que comience la captura real, no eliminar ni recrear `assessments`: será el histórico de evaluaciones.

Cada envío se guarda primero en `assessments` y, dentro de la misma transacción, se crea una tarea en `ghl_sync_jobs`. Si GHL falla, la evaluación no se pierde: la tarea queda pendiente y el servidor reintenta con espera incremental. Las tareas interrumpidas por un reinicio se recuperan automáticamente. La tabla `assessments` también reserva campos para `booking_status`, `booked_at`, `booking_id` y `email_outcome`, de modo que más adelante podamos medir la conversión de prediagnóstico a cita y los resultados de seguimiento.

## Aplicación
- Subdominio: app.soypatricialoaiza.com
- Directorio web previsto: public_html/app
- Instalar dependencias con `npm install`.
- Construir frontend con `npm run build`.
- Iniciar servidor con `npm start`.

## Endpoints preparados
- GET /api/health — verifica servidor y conexión MySQL.
- POST /api/assessments — persiste contacto, contexto, respuestas y resultado; crea una tarea de sincronización durable y devuelve identificador único.
- GET /api/assessments/:id — recupera el resultado solo si se presenta el token aleatorio de acceso en el encabezado `Authorization: Bearer <token>`. El enlace personal lleva el token en el fragmento `#token=...`, que no se envía en la petición HTTP. En MySQL se conserva únicamente su hash; el endpoint no expone datos de contacto ni consentimientos.

## Pendiente antes de producción
- Confirmar que la versión desplegada del formulario React utiliza POST /api/assessments.
- Confirmar la vista de resultado por identificador.
- Validar consentimiento y política de tratamiento de datos personales.
- Configurar GHL_PRIVATE_INTEGRATION_TOKEN y GHL_LOCATION_ID en Hostinger; el servidor hace upsert del contacto y crea/actualiza una nota idempotente identificada por el ID de evaluación. La cola reintenta si GHL no responde o devuelve un error.
- Probar con datos ficticios y confirmar `database: saved` y `crmSync: synced`. Verificar también que un fallo simulado en GHL deje la evaluación en MySQL y la tarea pendiente para reintento.
- Añadir protección antiabuso, pruebas automatizadas y política de retención de datos.
- Configurar una devolución autenticada de eventos desde GHL para actualizar `booking_status`, `booked_at`, `booking_id` y `email_outcome`; esos campos están creados, pero todavía no se alimentan automáticamente.
