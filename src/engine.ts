import type { Answers, AssessmentContext, AssessmentNote, AssessmentResult, FitAssessment, PillarId, Question, QuestionDimension, QuestionId } from './types'

export const pillarInfo: Record<PillarId, { name: string; short: string; description: string }> = {
  P1: { name: 'Estrategia de Negocio', short: 'Estrategia', description: 'Estructurar tu modelo de negocio, oferta, propuesta de valor, precios y proceso comercial.' },
  P2: { name: 'Marca de Autoridad', short: 'Autoridad', description: 'Hacer visible tu trayectoria, diferenciación y reputación profesional.' },
  P3: { name: 'Sistema de Contenido', short: 'Contenido', description: 'Diseñar un sistema de comunicación que conecte tu conocimiento con las personas adecuadas y genere oportunidades.' },
  P4: { name: 'Jornada de Negocio Digital', short: 'Jornada', description: 'Dedicar una jornada intensiva de 8 horas a analizar tu negocio, tomar decisiones y priorizar una ruta de evolución.' },
  P5: { name: 'Ecosistema Digital Llave en Mano', short: 'Ecosistema', description: 'Implementar durante una semana una infraestructura digital prediseñada: web, funnel, automatizaciones, WhatsApp, email y CRM.' },
}

const ids: PillarId[] = ['P1', 'P2', 'P3', 'P4', 'P5']
const dimensions: QuestionDimension[] = ['evidence', 'perception', 'orientation']
const essential: QuestionId[] = ['Q2', 'Q4', 'Q7', 'Q9']

function addNote(notes: AssessmentNote[], code: string, severity: AssessmentNote['severity'], message: string) {
  if (!notes.some(note => note.code === code)) notes.push({ code, severity, message })
}

function getOption(questions: Question[], questionId: QuestionId, answerId?: string) {
  return questions.find(question => question.id === questionId)?.options.find(option => option.id === answerId)
}

function hasPayingClients(answer?: string) {
  return ['few', 'some', 'many'].includes(answer ?? '')
}

function contextClientMismatch(context: AssessmentContext, q4Answer?: string) {
  const situation = context.clientSituation
  if (!situation || !q4Answer) return false
  if (situation === 'none') return hasPayingClients(q4Answer)
  if (situation === 'recurring') return ['none', 'transition'].includes(q4Answer)
  if (situation === 'demand_limited') return ['none', 'transition'].includes(q4Answer)
  if (situation === 'transition') return ['some', 'many'].includes(q4Answer)
  return false
}

/**
 * Califica el encaje comercial por separado de la afinidad con los pilares.
 * Un buen puntaje nunca neutraliza una condición de no encaje.
 */
export function assessConsultingFit(
  primary: PillarId | null,
  context: AssessmentContext,
  notes: AssessmentNote[] = [],
  hasMissingEssentials = false,
): FitAssessment {
  const alerts: FitAssessment['alerts'] = []
  const pending: string[] = []

  const addAlert = (
    code: string,
    level: FitAssessment['alerts'][number]['level'],
    title: string,
    detail: string,
    meetingQuestion: string,
  ) => {
    if (!alerts.some(alert => alert.code === code)) {
      alerts.push({ code, level, title, detail, meetingQuestion })
    }
  }

  // Estas señales nunca descartan automáticamente a una persona.
  // Sirven para preparar la conversación y distinguir malentendidos de incompatibilidades reales.
  if (context.expertiseBase === 'outside_scope') {
    addAlert('PROJECT_BASE_TO_CONFIRM', 'red', 'Base del proyecto por confirmar',
      'La respuesta indica que el proyecto no parte de conocimiento o experiencia profesional. Puede existir un malentendido sobre el alcance de CREA Y MONETIZA.',
      '¿Qué conocimiento, experiencia o método propio desea convertir en una propuesta?')
  } else if (context.expertiseBase === 'developing') {
    addAlert('EXPERTISE_TO_STRUCTURE', 'amber', 'Experiencia por estructurar',
      'La persona todavía está definiendo cómo convertir su experiencia en una propuesta.',
      '¿Qué experiencia ya puede aportar y qué necesita desarrollar antes de estructurar la oferta?')
  }

  if (context.serviceExpectation === 'full_service') {
    addAlert('FULL_SERVICE_EXPECTATION', 'red', 'Expectativa de ejecución integral',
      'La persona espera que la consultora haga tanto la estrategia como toda la ejecución. Tu modalidad habitual es trabajar la estrategia en conjunto; la implementación llave en mano corresponde al alcance prediseñado del Pilar 5.',
      '¿Busca que le hagan todo el trabajo o estaría dispuesta a trabajar la estrategia y asumir la ejecución acordada?')
  }
  if (context.serviceExpectation === 'ongoing_operations') {
    addAlert('ONGOING_OPERATIONS_EXPECTATION', 'red', 'Expectativa de operación continua',
      'La persona indica que necesita tareas operativas internas o disponibilidad indefinida. Conviene aclarar qué tareas concretas espera delegar.',
      '¿Qué tareas espera que asumas y cuáles puede ejecutar ella o su equipo?')
  }
  if (context.serviceExpectation === 'course') {
    addAlert('COURSE_EXPECTATION', 'red', 'Busca formación o un curso',
      'La persona puede estar interpretando CREA Y MONETIZA como un curso. La oferta que se está evaluando es consultoría estratégica y, cuando corresponde, implementación prediseñada.',
      '¿Busca aprender de forma autónoma o necesita resolver una situación concreta con acompañamiento estratégico?')
  }
  if (context.serviceExpectation === 'unsure' || !context.serviceExpectation) {
    pending.push('Aclarar qué tipo de acompañamiento espera y explicarle las diferencias entre consultoría conjunta e implementación prediseñada.')
  } else if (context.serviceExpectation === 'p5_implementation' && primary !== 'P5') {
    addAlert('P5_EXPECTATION_MISMATCH', 'amber', 'Expectativa tecnológica distinta de la prioridad detectada',
      'La persona llega buscando implementación tecnológica, pero las respuestas apuntan primero a otra necesidad.',
      '¿Qué resultado espera obtener con la tecnología y estaría dispuesta a resolver primero la necesidad que muestra el diagnóstico?')
  } else if (context.serviceExpectation === 'collaborative' && primary === 'P5') {
    addAlert('P5_SCOPE_CONFIRMATION', 'amber', 'Confirmar el alcance del Pilar 5',
      'La prioridad detectada es el ecosistema llave en mano, aunque la persona declaró buscar consultoría conjunta.',
      '¿Necesita que se implementen los activos prediseñados del ecosistema o busca únicamente orientación estratégica?')
  }

  if (context.paymentModel === 'commission_only') {
    addAlert('COMMISSION_ONLY_PROPOSAL', 'red', 'Propuesta de pago exclusivamente por comisiones',
      'La propuesta descrita consiste en realizar el trabajo y cobrar después según las ventas. Esta modalidad no corresponde a tus condiciones habituales, pero conviene confirmar si es una exigencia firme o una forma imprecisa de plantear la alianza.',
      '¿Estaría dispuesta a contratar un proyecto con alcance, honorarios y condiciones de pago definidos, sin depender de comisiones futuras?')
  } else if (!context.paymentModel || context.paymentModel === 'unsure') {
    pending.push('Confirmar si acepta contratar un proyecto con alcance y honorarios definidos.')
  }

  if (context.outcomeExpectation === 'guaranteed_results') {
    addAlert('GUARANTEED_RESULTS_EXPECTATION', 'red', 'Expectativa de resultados garantizados',
      'La persona espera garantías de ventas, ingresos, seguidores o viralidad. Puede ser necesario explicar qué resultados dependen de la estrategia y cuáles no se pueden garantizar.',
      '¿Comprende que la consultoría entrega estrategia y activos acordados, pero no garantiza cifras de ventas, ingresos, seguidores ni viralidad?')
  } else if (!context.outcomeExpectation || context.outcomeExpectation === 'unsure') {
    pending.push('Alinear expectativas sobre resultados, responsabilidades y límites de la consultoría.')
  }

  if (context.sectorFit === 'restricted') {
    addAlert('SECTOR_SCOPE_REVIEW', 'red', 'Actividad que requiere revisión de alcance',
      'La actividad declarada podría estar dentro de los ámbitos excluidos. No debe tomarse una decisión automática solo con esta respuesta; requiere confirmar la actividad específica antes de aceptar el proyecto.',
      '¿Cuál es exactamente el producto, servicio o actividad que desea promover?')
  } else if (!context.sectorFit || context.sectorFit === 'unsure') {
    pending.push('Precisar el sector y la actividad concreta antes de confirmar el alcance.')
  }

  if (context.aiReadiness === 'refuses') {
    addAlert('AI_RESISTANCE', 'red', 'Resistencia al uso de inteligencia artificial',
      'La persona dice que no desea utilizar IA. Puede tratarse de temor, desconocimiento o una negativa definitiva; la sesión debe aclarar cuál de las tres situaciones describe su postura.',
      '¿Estaría dispuesta a conocer usos concretos, graduales y bajo su control para potenciar su conocimiento, o ha decidido no utilizar IA en absoluto?')
  } else if (context.aiReadiness === 'cautious') {
    addAlert('AI_CAUTION', 'amber', 'Temor o cautela frente a la IA',
      'La persona expresa dudas, pero podría explorar su uso gradual. No es una incompatibilidad automática.',
      '¿Qué le preocupa de la IA y qué uso pequeño y controlado estaría dispuesta a probar?')
  } else if (!context.aiReadiness || context.aiReadiness === 'unsure') {
    pending.push('Explorar qué conoce, qué le preocupa y qué disposición tiene frente al uso de IA.')
  }

  if (context.implementationCommitment === 'unwilling') {
    addAlert('IMPLEMENTATION_COMMITMENT', 'red', 'Bajo compromiso con la ejecución',
      'La persona indica que no puede asumir tareas, decisiones o entrega de insumos. Puede estar esperando un servicio hecho por completo por la consultora o no tener disponibilidad real.',
      '¿Qué parte concreta del trabajo está dispuesta a asumir ella o su equipo y con qué tiempo y fechas?')
  } else if (context.implementationCommitment === 'limited') {
    addAlert('LIMITED_IMPLEMENTATION_CAPACITY', 'amber', 'Capacidad limitada para implementar',
      'La persona muestra disposición, pero anticipa limitaciones de tiempo o capacidad. Conviene ajustar el alcance y las tareas.',
      '¿Cuánto tiempo puede dedicar realmente al proyecto y qué tareas puede asumir?')
  } else if (!context.implementationCommitment || context.implementationCommitment === 'unsure') {
    pending.push('Aclarar el compromiso para tomar decisiones, entregar insumos y ejecutar las tareas acordadas.')
  }

  if (context.budgetReadiness === 'no_budget') {
    addAlert('NO_CURRENT_BUDGET', 'amber', 'Sin presupuesto disponible por ahora',
      'La persona indica que actualmente no cuenta con presupuesto. Esto no es un juicio sobre su potencial, pero sí debe aclararse antes de preparar una propuesta.',
      '¿No tiene presupuesto en este momento o esperaba un modelo gratuito, por comisión o de pago posterior?')
  } else if (context.budgetReadiness === 'limited') {
    addAlert('LIMITED_BUDGET', 'amber', 'Presupuesto limitado',
      'La persona desea invertir poco. Conviene conocer el presupuesto real y comparar si existe un alcance viable, sin reducir artificialmente el trabajo necesario.',
      '¿Qué presupuesto tiene previsto y qué alcance espera cubrir con esa inversión?')
  } else if (!context.budgetReadiness || context.budgetReadiness === 'unsure') {
    pending.push('Confirmar la disponibilidad de inversión para un proyecto con alcance y honorarios definidos.')
  }

  if (context.visibilityPreference === 'alternatives_only') {
    addAlert('CAMERA_NOT_REQUIRED', 'info', 'Prefiere no aparecer en cámara',
      'No aparecer en cámara no es motivo de descarte. Se pueden explorar formatos escritos, audio, presentaciones y otros activos de autoridad.',
      '¿Qué formatos estaría dispuesta a utilizar para hacer visible su experiencia sin aparecer en cámara?')
  } else if (context.visibilityPreference === 'no_public_visibility') {
    addAlert('PUBLIC_VISIBILITY_HESITATION', 'amber', 'Resistencia a la visibilidad pública',
      'El objetivo declarado puede requerir visibilidad, pero la persona no desea mostrar públicamente su marca o experiencia.',
      '¿Aceptaría formas de visibilidad compatibles con sus límites, como contenidos escritos, marca de empresa o colaboraciones?')
  } else if (!context.visibilityPreference || context.visibilityPreference === 'unsure') {
    pending.push('Aclarar qué nivel de visibilidad desea y qué formatos puede sostener.')
  }

  if (!primary) pending.push('Completar el prediagnóstico para identificar una prioridad de trabajo.')
  if (hasMissingEssentials) {
    addAlert('INCOMPLETE_DIAGNOSTIC', 'amber', 'Información esencial pendiente',
      'Faltan respuestas necesarias para interpretar con suficiente fundamento la situación del prospecto.',
      '¿Podemos completar las preguntas pendientes antes de confirmar el pilar y el alcance?')
  }

  if (primary === 'P5') {
    addAlert('P5_SCOPE_VALIDATION', 'amber', 'Alcance del ecosistema por validar',
      'La afinidad tecnológica no confirma por sí sola que el ecosistema prediseñado cubra todo lo que la persona necesita.',
      '¿Qué activos, procesos, accesos e insumos tiene disponibles y qué espera que quede implementado?')
  }

  if (primary === 'P4' && notes.some(note => note.code === 'CONTEXT_CLIENTS_MISMATCH')) {
    addAlert('P4_CLIENT_CONTEXT', 'amber', 'Situación comercial contradictoria',
      'Las respuestas iniciales y las respuestas sobre pagos recientes no coinciden.',
      '¿Cuál es la situación real de su actividad y de sus clientes pagadores en los últimos seis meses?')
  }

  notes.filter(note => note.severity === 'alta' || note.severity === 'media').forEach(note => {
    addAlert(note.code, note.severity === 'alta' ? 'red' : 'amber', 'Respuesta que requiere aclaración',
      note.message,
      '¿Puede ampliar esta respuesta y confirmar cuál de las opciones describe mejor su situación?')
  })

  return {
    status: alerts.some(alert => alert.level === 'red' || alert.level === 'amber') || pending.length ? 'review' : 'clear',
    alerts,
    pending: [...new Set(pending)],
  }
}

export function calculateResult(
  questions: Question[],
  answers: Answers,
  context: AssessmentContext = {},
): AssessmentResult {
  const answered = questions.filter(question => !!answers[question.id] && !!getOption(questions, question.id, answers[question.id]))
  const answeredWeight = answered.reduce((sum, question) => sum + question.weight, 0)
  const totalWeight = questions.reduce((sum, question) => sum + question.weight, 0)
  const missingEssentials = essential.filter(id => !answers[id])
  const contextMismatch = contextClientMismatch(context, answers.Q4)
  const notes: AssessmentNote[] = []

  // Cada dimensión conserva su peso metodológico (60 % evidencia, 25 % percepción, 15 % orientación).
  // Dentro de cada dimensión, cada pilar se normaliza contra su propio techo posible.
  const scores = ids.map(pillar => {
    let normalizedScore = 0
    let directPoints = 0

    for (const dimension of dimensions) {
      const dimensionQuestions = answered.filter(question => question.dimension === dimension)
      const dimensionWeight = dimensionQuestions.reduce((sum, question) => sum + question.weight, 0)
      if (!dimensionWeight || !answeredWeight) continue

      const points = dimensionQuestions.reduce((sum, question) => {
        const option = getOption(questions, question.id, answers[question.id])
        return sum + (option ? question.weight * (option.affinity[pillar] / 5) : 0)
      }, 0)
      const maximumPoints = dimensionQuestions.reduce((sum, question) => {
        const maximumAffinity = Math.max(...question.options.map(option => option.affinity[pillar]))
        return sum + question.weight * (maximumAffinity / 5)
      }, 0)

      if (maximumPoints > 0) {
        normalizedScore += (dimensionWeight / answeredWeight) * (points / maximumPoints) * 100
      }
      directPoints += points
    }

    return {
      pillar,
      score: Math.round(normalizedScore),
      directScore: answeredWeight ? Math.round((directPoints / answeredWeight) * 100) : 0,
    }
  }).sort((a, b) => b.score - a.score)

  if (!answeredWeight) {
    return {
      scores, primary: null, secondary: null, confidence: 'baja',
      answeredWeight, totalWeight, missingEssentials, notes,
      fit: assessConsultingFit(null, context, notes, missingEssentials.length > 0),
    }
  }

  const hasStrategicDecisionSignal =
    ['capacity', 'priorities'].includes(answers.Q11 ?? '') ||
    ['time', 'systems'].includes(answers.Q12 ?? '') ||
    answers.Q13 === 'clients' ||
    answers.Q14 === 'evolution'

  const p4Eligible =
    ['time', 'consolidated'].includes(answers.Q1 ?? '') &&
    ['defined', 'validated'].includes(answers.Q2 ?? '') &&
    ['some', 'many'].includes(answers.Q4 ?? '') &&
    hasStrategicDecisionSignal &&
    !contextMismatch

  const p3Eligible = ['defined', 'validated'].includes(answers.Q2 ?? '')

  // P5 requiere una señal tecnológica concreta; la preferencia declarada por sí sola no habilita el pilar.
  const p5Intent = answers.Q7 === 'tools' ||
    answers.Q11 === 'infrastructure' ||
    answers.Q12 === 'systems' ||
    answers.Q14 === 'ecosystem'

  if (answers.Q2 === 'defined' && answers.Q4 === 'none') {
    addNote(notes, 'OFFER_NEEDS_VALIDATION', 'informativa',
      'Tienes una oferta definida, pero no reportas pagos recientes. Esto no invalida la oferta; indica que conviene comprobar cómo responde el mercado antes de darla por validada.')
  }
  if (answers.Q2 === 'validated' && ['none', 'transition'].includes(answers.Q4 ?? '')) {
    addNote(notes, 'VALIDATED_OFFER_NO_RECENT_CLIENTS', 'media',
      'Indicas que tu oferta fue validada por clientes, pero no registras pagos recientes. Conviene confirmar cuándo ocurrió esa validación y si la oferta sigue respondiendo a la demanda actual.')
  }
  if (answers.Q1 === 'consolidated' && ['none', 'few', 'transition'].includes(answers.Q4 ?? '')) {
    addNote(notes, 'CONSOLIDATED_ACTIVITY_LOW_RECENT_SALES', 'media',
      'Describes una actividad profesional consolidada, aunque los pagos recientes parecen limitados. Es importante comprender si atraviesas una pausa, transición o cambio de modelo.')
  }
  if (answers.Q7 === 'ready' && answers.Q9 === 'tacit') {
    addNote(notes, 'CAPACITY_VS_UNDOCUMENTED_PROCESS', 'media',
      'Percibes capacidad para crecer, aunque tus procesos todavía dependen de conocimiento no documentado. Conviene comprobar qué tan transferible es realmente la operación.')
  }
  if (answers.Q5 === 'authority' && answers.Q12 === 'visibility') {
    addNote(notes, 'AUTHORITY_VS_VISIBILITY', 'media',
      'Tu posicionamiento parece claro, pero también identificas dificultad para mostrar tu experiencia. Puede tratarse de una diferencia entre reputación y visibilidad activa.')
  }
  if (contextMismatch) {
    addNote(notes, 'CONTEXT_CLIENTS_MISMATCH', 'alta',
      'La situación con clientes que compartiste al inicio no coincide con la respuesta sobre pagos de los últimos seis meses. Antes de confirmar la recomendación, necesitamos aclarar cuál describe mejor tu actividad actual.')
  }
  if (context.businessModel === 'none' && ['defined', 'validated'].includes(answers.Q2 ?? '')) {
    addNote(notes, 'BUSINESS_MODEL_VS_OFFER', 'media',
      'Indicas que todavía no comercializas una oferta, pero también describes una oferta definida o validada. Puede que estés preparando un modelo nuevo o que la respuesta inicial necesite precisarse.')
  }

  const eligibleScores = scores.filter(item => {
    if (item.pillar === 'P3') return p3Eligible
    if (item.pillar === 'P4') return p4Eligible
    if (item.pillar === 'P5') return p5Intent
    return true
  })
  const ranked = [...eligibleScores].sort((a, b) => b.score - a.score)
  const primary = ranked[0]?.pillar ?? null

  let secondary: PillarId | null = ranked[1]?.pillar ?? null
  if (primary === 'P1' && p3Eligible && answers.Q10 === 'p3') secondary = 'P3'
  if (primary === 'P2' && p3Eligible && ['rare', 'occasional', 'no_leads'].includes(answers.Q6 ?? '')) secondary = 'P3'

  if (primary === 'P5') {
    addNote(notes, 'P5_SCOPE_CONFIRMATION', 'informativa',
      'Antes de confirmar el alcance, será necesario validar que la solución prediseñada responda a tu objetivo y revisar insumos, contenidos, accesos y disponibilidad de una subcuenta GHL o alternativa. Estos pendientes se pueden preparar; no son un bloqueo automático.')
  }

  const fit = assessConsultingFit(primary, context, notes, missingEssentials.length > 0)
  const diff = ranked.length > 1 ? ranked[0].score - ranked[1].score : 100
  let confidence: AssessmentResult['confidence'] = 'alta'
  if (missingEssentials.length >= 2 || notes.some(note => note.severity === 'alta')) confidence = 'baja'
  else if (missingEssentials.length === 1 || diff < 10 || notes.some(note => note.severity === 'media')) confidence = 'media'

  return {
    scores, primary, secondary, confidence, answeredWeight,
    totalWeight, missingEssentials, notes, fit,
  }
}
