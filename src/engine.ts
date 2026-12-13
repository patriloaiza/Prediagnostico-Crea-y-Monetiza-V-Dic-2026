import type { Answers, AssessmentResult, PillarId, Question } from './types'

export const pillarInfo: Record<PillarId, { name: string; short: string; description: string }> = {
  P1: { name: 'Estrategia de Negocio', short: 'Estrategia', description: 'Estructurar tu modelo de negocio, oferta, propuesta de valor, precios y proceso comercial.' },
  P2: { name: 'Marca de Autoridad', short: 'Autoridad', description: 'Hacer visible tu trayectoria, diferenciación y reputación profesional.' },
  P3: { name: 'Sistema de Contenido', short: 'Contenido', description: 'Diseñar un sistema de comunicación que conecte tu conocimiento con las personas adecuadas y genere oportunidades.' },
  P4: { name: 'Jornada de Negocio Digital', short: 'Jornada', description: 'Dedicar una jornada intensiva de 8 horas a analizar tu negocio, tomar decisiones y priorizar una ruta de evolución.' },
  P5: { name: 'Ecosistema Digital Llave en Mano', short: 'Ecosistema', description: 'Implementar durante una semana una infraestructura digital prediseñada: web, funnel, automatizaciones, WhatsApp, email y CRM.' },
}

const ids: PillarId[] = ['P1', 'P2', 'P3', 'P4', 'P5']
const essential = ['Q2', 'Q4', 'Q7', 'Q9']

export function calculateResult(questions: Question[], answers: Answers): AssessmentResult {
  const answered = questions.filter(q => answers[q.id])
  const answeredWeight = answered.reduce((sum, q) => sum + q.weight, 0)
  const scores = ids.map(pillar => {
    const points = answered.reduce((sum, q) => {
      const option = q.options.find(o => o.id === answers[q.id])
      return sum + (option ? q.weight * (option.affinity[pillar] / 5) : 0)
    }, 0)
    return { pillar, score: answeredWeight ? Math.round((points / answeredWeight) * 100) : 0 }
  }).sort((a, b) => b.score - a.score)

  const missingEssentials = essential.filter(id => !answers[id])
  const q2 = questions.find(q => q.id === 'Q2')?.options.find(o => o.id === answers.Q2)
  const q4 = questions.find(q => q.id === 'Q4')?.options.find(o => o.id === answers.Q4)
  const q1 = questions.find(q => q.id === 'Q1')?.options.find(o => o.id === answers.Q1)
  const q7 = questions.find(q => q.id === 'Q7')?.options.find(o => o.id === answers.Q7)
  const q9 = questions.find(q => q.id === 'Q9')?.options.find(o => o.id === answers.Q9)
  const notes: string[] = []

  const offerReady = ['defined', 'validated'].includes(answers.Q2)
  const payingClients = ['few', 'some', 'many'].includes(answers.Q4)
  const activeBusiness = ['time', 'consolidated'].includes(answers.Q1)
  const p4Eligible = activeBusiness && offerReady && payingClients
  const p3Eligible = ['defined', 'validated'].includes(answers.Q2)
  const p5Intent = answers.Q10 === 'p5' || answers.Q7 === 'tools' || answers.Q11 === 'infrastructure' || answers.Q12 === 'systems' || answers.Q14 === 'ecosystem'

  if (['defined', 'validated'].includes(answers.Q2) && ['none', 'transition'].includes(answers.Q4)) {
    notes.push('Hay una diferencia entre la oferta que describes como validada y la ausencia de clientes de pago recientes. Conviene confirmar si la validación ocurrió antes o si cambió tu actividad.')
  }
  if (answers.Q1 === 'consolidated' && ['none', 'few', 'transition'].includes(answers.Q4)) {
    notes.push('Tu etapa profesional se percibe como consolidada, pero la actividad de pago reciente parece limitada. Es importante entender si se trata de una pausa, transición o cambio de modelo.')
  }
  if (answers.Q7 === 'ready' && answers.Q9 === 'tacit') {
    notes.push('Percibes capacidad para crecer, aunque tus procesos todavía dependen de conocimiento no documentado. Conviene comprobar qué tan transferible es realmente la operación.')
  }
  if (answers.Q5 === 'authority' && answers.Q12 === 'visibility') {
    notes.push('Tu posicionamiento parece claro, pero también identificas dificultad para mostrar tu experiencia. Puede tratarse de una diferencia entre reputación y visibilidad activa.')
  }
  if (q2 && q4 && q1 && q7 && q9) {
    // Keep references explicit so the core evidence gates remain easy to audit.
    void q7; void q9
  }

  let eligibleScores = scores.filter(s => {
    if (s.pillar === 'P3') return p3Eligible
    if (s.pillar === 'P4') return p4Eligible
    if (s.pillar === 'P5') return p5Intent
    return true
  })
  if (!eligibleScores.length) eligibleScores = scores.filter(s => s.pillar === 'P1' || s.pillar === 'P2')
  const ranked = [...eligibleScores].sort((a, b) => b.score - a.score)
  const primary = ranked[0]?.pillar ?? null

  let secondary: PillarId | null = ranked[1]?.pillar ?? null
  if (primary === 'P1' && p3Eligible && answers.Q10 === 'p3') secondary = 'P3'
  if (primary === 'P2' && p3Eligible && (answers.Q6 === 'rare' || answers.Q6 === 'occasional' || answers.Q6 === 'no_leads')) secondary = 'P3'
  if (primary === 'P3' && !p3Eligible) secondary = null
  if (primary === 'P4' && p5Intent) secondary = 'P5'
  if (primary === 'P5' && !p4Eligible) secondary = null
  if (primary === 'P4' && !p5Intent) secondary = null

  if (primary === 'P5') notes.push('Antes de confirmar el alcance, será necesario validar que la solución prediseñada responda a tu objetivo y revisar insumos, contenidos, accesos y disponibilidad de una subcuenta GHL o alternativa. Estos pendientes se pueden preparar; no son un bloqueo automático.')

  const diff = ranked.length > 1 ? ranked[0].score - ranked[1].score : 100
  let confidence: AssessmentResult['confidence'] = 'alta'
  if (missingEssentials.length >= 2 || notes.some(n => n.includes('diferencia'))) confidence = 'baja'
  else if (missingEssentials.length === 1 || diff < 10 || notes.length > 0) confidence = 'media'

  return {
    scores, primary, secondary, confidence, answeredWeight,
    totalWeight: questions.reduce((sum, q) => sum + q.weight, 0),
    missingEssentials, notes,
  }
}