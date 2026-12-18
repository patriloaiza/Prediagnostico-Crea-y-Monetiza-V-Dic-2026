import type { Answers, AssessmentResult, PillarId } from './types'
import { questions } from './data/questions.ts'
import { pillarInfo } from './engine.ts'

type InsightRule = {
  title: string
  meaning: string
  action: string
  status: 'detectado' | 'por_validar'
}

const rules: Partial<Record<PillarId, Record<string, Record<string, InsightRule>>>> = {
  P1: {
    Q2: {
      undefined: { title: 'Oferta profesional sin estructurar', meaning: 'Tus conocimientos e ideas todavía no están organizados en una oferta concreta.', action: 'Definir a quién ayudas, qué problema resuelves, qué transformación propones y qué incluye el servicio.', status: 'detectado' },
      scattered: { title: 'Servicios e ideas dispersos', meaning: 'Hay varias posibilidades, pero todavía cuesta presentarlas como una propuesta clara.', action: 'Organizar y priorizar los servicios para construir una oferta principal comprensible y contratable.', status: 'detectado' },
      defined: { title: 'Validación y ajuste de la oferta', meaning: 'Ya existe una oferta, aunque todavía necesita validación o ajustes.', action: 'Contrastar la propuesta con la experiencia de clientes, objeciones y resultados observados.', status: 'por_validar' },
    },
    Q3: {
      price: { title: 'Seguridad al comunicar honorarios', meaning: 'Aparecen dudas, justificaciones o descuentos al presentar el precio.', action: 'Revisar alcance, valor entregado, estructura de precios y argumentos comerciales.', status: 'detectado' },
      long: { title: 'Explicación demasiado compleja de la oferta', meaning: 'La propuesta requiere demasiada explicación para que se comprenda lo que incluye.', action: 'Simplificar la promesa, los entregables, el alcance y la forma de contratación.', status: 'detectado' },
    },
    Q4: {
      none: { title: 'Validación comercial pendiente', meaning: 'No reportas personas que hayan pagado por tus servicios en los últimos seis meses.', action: 'Comprobar la demanda, la claridad de la oferta y el proceso para convertir interés en contratación.', status: 'detectado' },
      few: { title: 'Validación comercial inicial', meaning: 'Has tenido entre una y dos personas pagadoras en los últimos seis meses.', action: 'Identificar qué facilitó esas contrataciones y qué necesita repetirse o ajustarse.', status: 'por_validar' },
      transition: { title: 'Oferta principal por definir', meaning: 'Estás en transición o todavía no tienes una oferta principal.', action: 'Precisar qué servicio o producto será el centro de tu siguiente etapa profesional.', status: 'detectado' },
    },
    Q7: {
      not_defined: { title: 'Proceso de atención por estructurar', meaning: 'La oferta o el proceso de atención todavía no están suficientemente definidos.', action: 'Diseñar los pasos desde la consulta inicial hasta la entrega del servicio.', status: 'detectado' },
    },
    Q11: {
      offer: { title: 'Claridad de la oferta ante nuevas consultas', meaning: 'Te preocupa no tener una oferta suficientemente clara para responder a más consultas.', action: 'Definir una propuesta principal, sus condiciones y el siguiente paso para contratar.', status: 'detectado' },
    },
    Q12: {
      ideas: { title: 'Priorización de ideas', meaning: 'Tienes muchas ideas y te cuesta decidir por dónde empezar.', action: 'Elegir una prioridad comercial y convertirla en un plan de trabajo concreto.', status: 'detectado' },
      value: { title: 'Comunicación del valor', meaning: 'Te cuesta comunicar el valor de lo que haces.', action: 'Conectar problema, transformación, método y entregables en una propuesta fácil de comprender.', status: 'detectado' },
    },
    Q13: {
      direction: { title: 'Estrategia que conecte los esfuerzos', meaning: 'Has probado distintas alternativas sin una estrategia que las conectara.', action: 'Integrar oferta, posicionamiento, comunicación y proceso comercial en una misma dirección.', status: 'detectado' },
    },
  },
  P2: {
    Q3: {
      different: { title: 'Diferenciación profesional', meaning: 'Tus clientes no siempre perciben qué te hace diferente de otras opciones.', action: 'Identificar experiencia, método, enfoque y atributos que distinguen tu trabajo.', status: 'detectado' },
    },
    Q5: {
      unclear: { title: 'Claridad del perfil profesional', meaning: 'Una persona nueva no identifica con claridad qué haces, a quién ayudas o qué experiencia tienes.', action: 'Alinear biografía, presentación, propuesta de valor y mensajes principales.', status: 'detectado' },
      private: { title: 'Autoridad poco visible fuera de tu círculo', meaning: 'Tu reputación se concentra principalmente en recomendaciones y relaciones cercanas.', action: 'Convertir trayectoria, casos, aprendizajes y criterio profesional en activos visibles de autoridad.', status: 'detectado' },
      visible: { title: 'Diferencial de marca por hacer reconocible', meaning: 'Se entiende tu actividad, pero todavía no se reconoce claramente tu diferencial.', action: 'Precisar el posicionamiento y repetirlo de forma coherente en tus canales y materiales.', status: 'detectado' },
    },
    Q11: {
      authority: { title: 'Autoridad y diferenciación', meaning: 'Te preocupa no transmitir suficiente autoridad o diferenciación ante nuevas consultas.', action: 'Reunir pruebas de experiencia y definir mensajes que expresen tu criterio y especialidad.', status: 'detectado' },
    },
    Q12: {
      visibility: { title: 'Visibilidad de la experiencia', meaning: 'Te cuesta mostrarte y hacer visible tu experiencia.', action: 'Elegir formatos de visibilidad compatibles con tu estilo y construir una presencia profesional coherente.', status: 'detectado' },
      value: { title: 'Valor profesional poco comunicado', meaning: 'Te cuesta comunicar el valor de lo que haces.', action: 'Traducir tu experiencia en mensajes concretos sobre a quién ayudas y qué aportas.', status: 'detectado' },
    },
  },
  P3: {
    Q6: {
      rare: { title: 'Dirección editorial por definir', meaning: 'Publicas poco o no tienes claro cómo organizar lo que quieres compartir.', action: 'Definir temas centrales, formatos y una frecuencia sostenible conectada con tu oferta.', status: 'detectado' },
      occasional: { title: 'Constancia y planificación', meaning: 'Publicas ocasionalmente, sin una planificación constante.', action: 'Crear un calendario editorial realista y un proceso sencillo de producción y reutilización.', status: 'detectado' },
      no_leads: { title: 'Contenido desconectado de oportunidades', meaning: 'Publicas, pero no atraes conversaciones con las personas adecuadas.', action: 'Alinear temas, llamadas a la acción y recorrido desde el contenido hasta la conversación comercial.', status: 'detectado' },
    },
    Q11: {
      communication: { title: 'Comunicación y seguimiento', meaning: 'Te preocupa no tener organizados la comunicación y el seguimiento.', action: 'Definir cómo cada contenido conduce a una conversación y cómo se da continuidad a ese interés.', status: 'detectado' },
    },
    Q12: {
      consistency: { title: 'Constancia con dirección', meaning: 'Te falta constancia y dirección para comunicar.', action: 'Establecer pilares editoriales, formatos reutilizables y una rutina que puedas sostener.', status: 'detectado' },
    },
    Q13: {
      social: { title: 'Estrategia detrás de redes y publicidad', meaning: 'Has invertido en redes o publicidad sin una dirección clara.', action: 'Definir primero audiencia, mensaje, oferta y objetivo de cada canal.', status: 'detectado' },
    },
  },
  P4: {
    Q1: {
      time: { title: 'Dependencia de tu tiempo', meaning: 'Tus ingresos dependen mucho de tus horas y de tu intervención.', action: 'Identificar tareas que requieren tu presencia y oportunidades para estructurar, documentar o simplificar procesos.', status: 'detectado' },
      consolidated: { title: 'Evolución del modelo de trabajo', meaning: 'Tienes una actividad consolidada y buscas evolucionarla hacia un modelo más estructurado.', action: 'Revisar prioridades, capacidad, procesos y decisiones que pueden preparar la siguiente etapa.', status: 'por_validar' },
    },
    Q7: {
      overload: { title: 'Capacidad limitada para crecer', meaning: 'Un aumento de consultas podría sobrecargarte porque gran parte del trabajo depende de ti.', action: 'Mapear el proceso de atención y entrega, y priorizar qué estandarizar o reorganizar.', status: 'detectado' },
    },
    Q8: {
      head: { title: 'Conocimiento todavía no documentado', meaning: 'La mayor parte de tu conocimiento sigue estando en tu cabeza.', action: 'Identificar y documentar los pasos, criterios y recursos que se repiten en tu trabajo.', status: 'detectado' },
      scattered: { title: 'Método y materiales dispersos', meaning: 'Tienes materiales, pero todavía no forman un método organizado.', action: 'Ordenar recursos y convertirlos en un proceso reutilizable.', status: 'detectado' },
      method: { title: 'Método dependiente de tu intervención', meaning: 'Tienes un método organizado, aunque todavía depende mucho de tu intervención.', action: 'Detectar qué partes pueden documentarse, transferirse o apoyarse en herramientas.', status: 'por_validar' },
    },
    Q9: {
      tacit: { title: 'Procesos difíciles de transferir', meaning: 'Gran parte de tu trabajo depende de tu experiencia y no está documentado.', action: 'Documentar procedimientos, criterios y secuencias de trabajo.', status: 'detectado' },
      teach: { title: 'Documentación todavía dependiente de ti', meaning: 'Tienes documentos, pero necesitas explicar personalmente cómo utilizarlos.', action: 'Completar instrucciones y criterios para que los procesos puedan seguirse con menos intervención.', status: 'detectado' },
      organized: { title: 'Transferencia parcial de procesos', meaning: 'Tus procesos están organizados y otra persona puede seguir buena parte de ellos.', action: 'Identificar los pasos que aún requieren explicación o validación personal.', status: 'por_validar' },
    },
    Q11: {
      capacity: { title: 'Capacidad y gestión del tiempo', meaning: 'Te preocupa no tener tiempo ni capacidad para atender más personas.', action: 'Revisar carga de trabajo, límites de atención y posibilidades de reorganización.', status: 'detectado' },
      priorities: { title: 'Prioridades estratégicas', meaning: 'Te preocupa no saber qué organizar o priorizar primero.', action: 'Ordenar decisiones por impacto, urgencia y dependencia entre tareas.', status: 'detectado' },
    },
    Q12: {
      time: { title: 'Dependencia de tiempo y energía', meaning: 'Tu actividad depende demasiado de tu tiempo y energía.', action: 'Identificar cuellos de botella y tareas repetitivas que conviene rediseñar.', status: 'detectado' },
    },
    Q13: {
      clients: { title: 'Más clientes, más carga de trabajo', meaning: 'Has conseguido clientes, pero eso también ha significado más trabajo sin ganar capacidad.', action: 'Revisar modelo de entrega, alcance, procesos y uso del tiempo.', status: 'detectado' },
    },
  },
  P5: {
    Q7: {
      tools: { title: 'Infraestructura digital insuficiente', meaning: 'Tus herramientas y procesos actuales podrían no soportar bien un aumento de demanda.', action: 'Identificar qué activos y procesos necesitan conectarse antes de seleccionar o implementar herramientas.', status: 'detectado' },
    },
    Q9: {
      organized: { title: 'Procesos parcialmente transferibles', meaning: 'Tus procesos están organizados y otra persona puede seguir buena parte de ellos.', action: 'Revisar qué procedimientos están listos para traducirse a automatizaciones y cuáles necesitan ajustes.', status: 'por_validar' },
      transferable: { title: 'Base documentada para implementar', meaning: 'Tienes procedimientos documentados y transferibles.', action: 'Inventariar procesos, accesos y activos para comprobar qué puede implementarse con una solución prediseñada.', status: 'por_validar' },
    },
    Q11: {
      infrastructure: { title: 'Infraestructura para gestionar el proceso', meaning: 'Te preocupa no disponer de infraestructura digital para gestionar el proceso.', action: 'Mapear captación, seguimiento, agenda, comunicación y gestión de contactos.', status: 'detectado' },
    },
    Q12: {
      systems: { title: 'Sistemas y herramientas', meaning: 'Identificas que faltan sistemas y herramientas para organizar y gestionar.', action: 'Definir primero el proceso que debe resolverse y después la herramienta adecuada.', status: 'detectado' },
    },
    Q13: {
      design: { title: 'Activos digitales sin conexión estratégica', meaning: 'Has invertido en diseño o páginas que no se conectaron con una estrategia.', action: 'Alinear web, funnel y automatizaciones con un recorrido comercial definido.', status: 'detectado' },
      tools: { title: 'Herramientas sin implementación completa', meaning: 'Has invertido en herramientas o automatizaciones que no terminaste de implementar.', action: 'Priorizar un proceso concreto y comprobar qué activos, accesos e insumos están disponibles.', status: 'detectado' },
    },
  },
}

function getAnswerLabel(questionId: string, answerId: string): string {
  const question = questions.find(item => item.id === questionId)
  return question?.options.find(option => option.id === answerId)?.label || ''
}

function buildPillarItems(pillar: PillarId | null, answers: Answers) {
  if (!pillar) return []
  const pillarRules = rules[pillar] || {}
  const items = Object.entries(pillarRules).flatMap(([questionId, answerRules]) => {
    const answerId = answers[questionId as keyof Answers]
    const rule = answerId ? answerRules[String(answerId)] : undefined
    if (!rule) return []
    return [{
      title: rule.title,
      meaning: rule.meaning,
      action: rule.action,
      status: rule.status,
      evidence: getAnswerLabel(questionId, String(answerId)),
      sourceQuestion: questionId,
    }]
  })
  const selected = items.slice(0, 3)
  while (selected.length < 3) {
    selected.push({
      title: 'Aspecto por validar en la sesión',
      meaning: 'Las respuestas disponibles no permiten afirmar una brecha concreta adicional en esta área.',
      action: 'Contrastar tu contexto y decidir si este aspecto debe formar parte de tu ruta de transformación.',
      status: 'por_validar',
      evidence: 'Pendiente de contrastar en la sesión.',
      sourceQuestion: '',
    })
  }
  return selected
}

export function buildDiagnosticDashboard(result: AssessmentResult, answers: Answers) {
  const primary = result.primary
  const secondary = result.secondary
  const profileByAnswer: Record<string, string> = {
    consolidated: 'Tienes una actividad profesional consolidada y estás explorando cómo evolucionarla.',
    time: 'Tu actividad profesional depende en gran medida de tu tiempo y participación directa.',
    experience: 'Tienes experiencia profesional que todavía puedes convertir en una oferta más clara.',
    transition: 'Estás en transición o explorando una nueva dirección profesional.',
    other: 'Tu situación profesional necesita contexto adicional para comprender el punto de partida.',
  }
  const confidenceText = result.confidence === 'alta'
    ? 'Las respuestas ofrecen señales consistentes para esta lectura inicial.'
    : result.confidence === 'media'
      ? 'Esta lectura orienta las prioridades; algunos aspectos deben profundizarse en la sesión.'
      : 'La información disponible es limitada. Las prioridades se contrastarán contigo antes de confirmarlas.'

  return {
    pd_dashboard_profile: profileByAnswer[String(answers.Q1 || '')] || 'Tu punto de partida requiere una conversación más profunda.',
    pd_dashboard_confidence: result.confidence,
    pd_dashboard_confidence_text: confidenceText,
    pd_dashboard_primary_name: primary ? pillarInfo[primary].name : 'Prioridad por confirmar',
    pd_dashboard_secondary_name: secondary ? pillarInfo[secondary].name : 'Segunda prioridad por confirmar',
    pd_dashboard_primary_intro: primary ? pillarInfo[primary].description : 'Revisaremos tu contexto para identificar el primer foco.',
    pd_dashboard_secondary_intro: secondary ? pillarInfo[secondary].description : 'La sesión permitirá confirmar si esta área debe formar parte de la ruta.',
    pd_dashboard_transformation: primary ? ({
      P1: 'Contar con una oferta clara, priorizada y coherente con el valor de tu experiencia.',
      P2: 'Comunicar con claridad tu experiencia, enfoque y diferencial profesional.',
      P3: 'Construir un sistema de contenido alineado con tu posicionamiento y tus objetivos.',
      P4: 'Ordenar el recorrido desde el primer contacto hasta la contratación y la entrega.',
      P5: 'Conectar los activos y herramientas digitales alrededor de procesos definidos.',
    } as Record<PillarId, string>)[primary] : 'Definir una dirección de trabajo coherente con tu contexto y tus objetivos.',
    pd_dashboard_if_no_action: primary ? ({
      P1: 'La oferta puede seguir siendo difícil de explicar, priorizar y validar comercialmente.',
      P2: 'Tu experiencia puede continuar siendo menos visible o diferenciada de lo que deseas.',
      P3: 'La comunicación puede mantenerse dispersa y depender de esfuerzos aislados.',
      P4: 'El recorrido comercial puede seguir teniendo fricciones y depender de acciones manuales.',
      P5: 'Las herramientas pueden continuar desconectadas de los procesos que deberían apoyar.',
    } as Record<PillarId, string>)[primary] : 'Podrías seguir invirtiendo esfuerzos sin una prioridad suficientemente definida.',
    ...Object.fromEntries([1, 2, 3].flatMap(index => {
      const item = buildPillarItems(primary, answers)[index - 1]
      return [
        [`pd_dashboard_primary_item_${index}_title`, item?.title || ''],
        [`pd_dashboard_primary_item_${index}_meaning`, item?.meaning || ''],
        [`pd_dashboard_primary_item_${index}_action`, item?.action || ''],
        [`pd_dashboard_primary_item_${index}_evidence`, item?.evidence || ''],
        [`pd_dashboard_primary_item_${index}_status`, item?.status || ''],
      ]
    })),
    ...Object.fromEntries([1, 2, 3].flatMap(index => {
      const item = buildPillarItems(secondary, answers)[index - 1]
      return [
        [`pd_dashboard_secondary_item_${index}_title`, item?.title || ''],
        [`pd_dashboard_secondary_item_${index}_meaning`, item?.meaning || ''],
        [`pd_dashboard_secondary_item_${index}_action`, item?.action || ''],
        [`pd_dashboard_secondary_item_${index}_evidence`, item?.evidence || ''],
        [`pd_dashboard_secondary_item_${index}_status`, item?.status || ''],
      ]
    })),
  }
}
