# Dashboard dinámico de resultados – CREA Y MONETIZA

## Estado
Implementación en rama `feature/email-diagnostic-dashboard`. No desplegada en Hostinger ni activada en GHL.

## Arquitectura
- Un solo análisis y un solo componente de dashboard para ambos correos.
- Correo A: conserva la invitación/datos de la sesión agendada.
- Correo B: conserva la invitación a reservar.
- La diferencia A/B está únicamente en el bloque de CTA y texto de seguimiento.
- La base de datos de Hostinger sigue siendo el registro principal del prediagnóstico.

## Datos enviados por la aplicación
El módulo `src/email-dashboard.ts` genera campos `pd_dashboard_*` a partir de las respuestas originales y del resultado calculado en el servidor. Los ítems solo se muestran como detectados cuando existe una respuesta que activa una regla explícita; los espacios sin evidencia se etiquetan como “por validar en la sesión”.

No se muestran puntuaciones como porcentajes de madurez. La afinidad de pilares se usa para priorización interna, no como calificación visible del prospecto.

## Campos de GHL que deben crearse/mapearse
Campos de texto:
- `pd_dashboard_profile`
- `pd_dashboard_confidence`
- `pd_dashboard_confidence_text`
- `pd_dashboard_primary_name`
- `pd_dashboard_secondary_name`
- `pd_dashboard_primary_intro`
- `pd_dashboard_secondary_intro`
- `pd_dashboard_transformation`
- `pd_dashboard_if_no_action`

Para cada prefijo `primary` y `secondary`, y cada número 1–3:
- `pd_dashboard_{prefix}_item_{n}_title`
- `pd_dashboard_{prefix}_item_{n}_meaning`
- `pd_dashboard_{prefix}_item_{n}_action`
- `pd_dashboard_{prefix}_item_{n}_evidence`
- `pd_dashboard_{prefix}_item_{n}_status`

Total: 39 campos de texto. Antes de editar los workflows, comprobar si alguno ya existe con otra clave. Si el proveedor permite agrupar campos, mantenerlos en un grupo “Prediagnóstico – Dashboard”.

## Componente HTML
El fragmento `emails/dashboard-shared.html` contiene el dashboard visual común. Está construido con tablas y estilos inline para compatibilidad con clientes de correo. Inserción en las plantillas A y B después del saludo inicial y antes del CTA específico de cada flujo.

## Pasos pendientes antes de producción
1. Ejecutar build/typecheck y pruebas unitarias del módulo en la rama.
2. Probar respuestas representativas para cada pilar y validar que las señales no sean contradictorias.
3. Crear/mapear los campos personalizados de GHL y comprobar que el webhook los actualiza.
4. Enviar pruebas internas de A y B y verificar renderizado en Gmail móvil/escritorio.
5. Verificar que los merge fields se sustituyen, que no quedan etiquetas literales y que el PDF individual sigue abriendo.
6. Solo después aprobar y desplegar.

## Reglas de integridad
- No llamar “brecha confirmada” a una afinidad o a una respuesta aislada sin evidencia.
- No usar puntuaciones comparativas como porcentajes de madurez.
- No prometer ventas, ingresos, clientes ni resultados.
- No modificar la persistencia MySQL ni retirar la escritura actual a la base de datos.
