# Plantillas de correo del prediagnóstico — GHL

Estas plantillas adaptan el diseño original de Claude al motor avanzado vigente. Ya no muestran índices de madurez ni barras de “hoy frente a potencial”: el motor no calcula esos indicadores. En su lugar muestran la afinidad comparativa de los cinco pilares que sí calcula la app.

## Archivos
- `prediagnostico-no-agendo.html`: resultado + invitación a reservar la sesión.
- `prediagnostico-ya-agendo.html`: resultado + detalles de la cita y preparación.

## Campos de contacto ya existentes en GHL
Reutilizar estos campos de contacto existentes (no duplicarlos):

| Dato | Clave de combinación GHL |
|---|---|
| Pilar principal | `contact.prediagnstico__pilar_principal` |
| Confianza | `contact.prediagnstico__nivel_de_confianza` |
| Afinidad P1 | `contact.prediagnstico__puntaje_p1` |
| Afinidad P2 | `contact.prediagnstico__puntaje_p2` |
| Afinidad P3 | `contact.prediagnstico__puntaje_p3` |
| Afinidad P4 | `contact.prediagnstico__puntaje_p4` |
| Afinidad P5 | `contact.prediagnstico__puntaje_p5` |
| Enlace del resultado | `contact.prediagnstico__enlace_al_resultado` |

## Campos nuevos de contacto que se crearon
Se crearon en el objeto **Contacto** de la subcuenta activa. Sus claves de combinación son exactamente `contact.<nombre>`:

```
pd_profile
pd_primary_name
pd_primary_description
pd_secondary_name
pd_secondary_description
pd_core_problem
pd_first_action
pd_reframe
pd_reflection
pd_confidence_explanation
```

Los campos de pilar principal, confianza y cinco afinidades ya existían, por lo que no se duplicaron. El backend envía además propiedades de compatibilidad `pd_primary_pillar`, `pd_confidence`, `pd_score_p1`–`pd_score_p5` y `pd_result_url`; deben mapearse a los campos existentes indicados arriba, no crear campos duplicados.

## Valores y datos de cita
- Crear el Custom Value `link_agenda` con la URL del calendario.
- La plantilla de cita usa los campos de appointment de GHL: `appointment.day_of_week`, `appointment.only_start_date`, `appointment.start_time`, `appointment.timezone`, `appointment.add_to_google_calendar`, `appointment.reschedule_link`.
- Los campos existentes `contact.first_name` se reutilizan.

## Mapeo del webhook
El backend envía los campos `pd_*` como propiedades planas en el payload del Inbound Webhook. En el workflow que recibe el prediagnóstico, la acción **Create/Update Contact** debe mapear `pd_profile`, `pd_primary_name`, `pd_primary_description`, `pd_secondary_name`, `pd_secondary_description`, `pd_core_problem`, `pd_first_action`, `pd_reframe` y `pd_confidence_explanation` a sus campos homónimos. Mapear `primaryPillar` a Pilar principal, `confidence` a Nivel de confianza, `pd_score_p1`–`pd_score_p5` a los cinco campos de puntaje existentes y `resultUrl`/`pd_result_url` al enlace del resultado. La nota interna puede seguir guardando el resumen técnico completo; no debe usarse como cuerpo del correo.

## Automatizaciones recomendadas
1. **Resultado sin cita:** el workflow que recibe el webhook crea/actualiza el contacto y guarda la nota. Después de que los campos estén actualizados, espera 24 horas y comprueba si existe una cita. Si no existe, envía `prediagnostico-no-agendo.html`. Si ya existe, termina sin enviar este correo.
2. **Confirmación con resultado:** workflow independiente disparado por cita reservada. Envía `prediagnostico-ya-agendo.html` con los datos dinámicos de la cita.

Así una persona que agenda en cualquier momento no recibe el recordatorio de no-agendamiento.

## Validación antes de activar
- Enviar pruebas solo a una dirección interna.
- Verificar que no queden llaves `{{...}}` sin resolver.
- Confirmar que las cinco barras se dibujan con los porcentajes de afinidad recibidos (0–100).
- Confirmar que la plantilla A muestra fecha, hora, zona horaria y enlaces de calendario/reprogramación.
- Revisar en Gmail móvil y escritorio. Algunos clientes de correo no reproducen animaciones; las barras estáticas son deliberadas.
- No presentar los porcentajes como madurez, capacidad o potencial: son afinidad relativa con cada pilar.
