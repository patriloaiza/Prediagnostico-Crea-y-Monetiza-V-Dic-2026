# Despliegue en Hostinger — Prediagnóstico CREA Y MONETIZA

## Estado
Esta rama prepara el servidor Express y la persistencia MySQL. Aún no debe publicarse como sistema de captación hasta integrar el formulario del frontend con la API, probar el flujo completo y configurar GHL.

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

## Base de datos
1. Crear una base MySQL y un usuario en Hostinger.
2. Importar `database/schema.sql` desde phpMyAdmin.
3. Configurar las variables DB_* en la aplicación Node.js.

## Aplicación
- Subdominio: app.soypatricialoaiza.com
- Directorio web previsto: public_html/app
- Instalar dependencias con `npm install`.
- Construir frontend con `npm run build`.
- Iniciar servidor con `npm start`.

## Endpoints preparados
- GET /api/health — verifica servidor y conexión MySQL.
- POST /api/assessments — persiste contacto, respuestas y resultado; devuelve identificador único.
- GET /api/assessments/:id — recupera el resultado asociado al identificador.

## Pendiente antes de producción
- Conectar el formulario React a POST /api/assessments.
- Implementar vista de resultado por identificador.
- Validar consentimiento y política de tratamiento de datos personales.
- Configurar GHL_PRIVATE_INTEGRATION_TOKEN y GHL_LOCATION_ID en Hostinger; el servidor hace upsert del contacto al guardar una evaluación y añade etiquetas con los pilares principal y secundario.
- Probar el envío a GoHighLevel con datos ficticios y confirmar la respuesta `crmSync: synced`.
- Añadir protección antiabuso, pruebas automatizadas y política de retención de datos.
