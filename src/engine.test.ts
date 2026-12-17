import test from 'node:test'
import assert from 'node:assert/strict'
import { questions } from './data/questions'
import { calculateResult } from './engine'
import type { Answers, AssessmentContext } from './types'

const completeAnswers: Answers = {
  Q1: 'experience', Q2: 'undefined', Q3: 'price', Q4: 'none',
  Q5: 'unclear', Q6: 'rare', Q7: 'not_defined', Q8: 'head',
  Q9: 'tacit', Q10: 'p5', Q11: 'offer', Q12: 'ideas',
  Q13: 'direction', Q14: 'business',
}

test('el cuestionario conserva 14 preguntas y 100 puntos de peso', () => {
  assert.equal(questions.length, 14)
  assert.equal(questions.reduce((sum, question) => sum + question.weight, 0), 100)
})

test('el motor devuelve cinco afinidades comparativas y directas dentro del rango', () => {
  const result = calculateResult(questions, completeAnswers)
  assert.equal(result.scores.length, 5)
  for (const score of result.scores) {
    assert.ok(score.score >= 0 && score.score <= 100)
    assert.ok(score.directScore >= 0 && score.directScore <= 100)
  }
  assert.ok(result.primary)
  assert.ok(result.totalWeight === 100)
})

test('P3, P4 y P5 no se habilitan solo por preferencia declarada', () => {
  const result = calculateResult(questions, completeAnswers)
  assert.notEqual(result.primary, 'P3')
  assert.notEqual(result.primary, 'P4')
  assert.notEqual(result.primary, 'P5')
})

test('las expectativas comerciales generan alertas para revisión humana', () => {
  const context: AssessmentContext = {
    serviceExpectation: 'full_service',
    paymentModel: 'commission_only',
    outcomeExpectation: 'guaranteed_results',
  }
  const result = calculateResult(questions, completeAnswers, context)
  const codes = result.fit.alerts.map(alert => alert.code)
  assert.ok(codes.includes('FULL_SERVICE_EXPECTATION'))
  assert.ok(codes.includes('COMMISSION_ONLY_PROPOSAL'))
  assert.ok(codes.includes('GUARANTEED_RESULTS_EXPECTATION'))
  assert.equal(result.fit.status, 'review')
})

test('una contradicción entre contexto y pagos recientes queda señalada', () => {
  const result = calculateResult(questions, { ...completeAnswers, Q4: 'many' }, { clientSituation: 'none' })
  assert.ok(result.notes.some(note => note.code === 'CONTEXT_CLIENTS_MISMATCH'))
  assert.ok(result.fit.alerts.some(alert => alert.code === 'CONTEXT_CLIENTS_MISMATCH'))
})

const p3Answers: Answers = {
  Q1:'experience', Q2:'defined', Q3:'different', Q4:'some',
  Q5:'unclear', Q6:'rare', Q7:'ready', Q8:'assets',
  Q9:'transferable', Q10:'p3', Q11:'communication', Q12:'consistency',
  Q13:'social', Q14:'content',
}
const p4Answers: Answers = {
  Q1:'time', Q2:'validated', Q3:'secure', Q4:'many',
  Q5:'authority', Q6:'system', Q7:'overload', Q8:'method',
  Q9:'tacit', Q10:'p4', Q11:'capacity', Q12:'time',
  Q13:'clients', Q14:'evolution',
}
const p5Answers: Answers = {
  Q1:'consolidated', Q2:'validated', Q3:'secure', Q4:'many',
  Q5:'authority', Q6:'system', Q7:'tools', Q8:'assets',
  Q9:'transferable', Q10:'p5', Q11:'infrastructure', Q12:'systems',
  Q13:'tools', Q14:'ecosystem',
}

test('los campos opcionales sin respuesta no generan alertas ni pendientes por defecto', () => {
  const result = calculateResult(questions, p3Answers)
  assert.equal(result.fit.status, 'clear')
  assert.equal(result.fit.alerts.length, 0)
  assert.equal(result.fit.pending.length, 0)
})

test('P3 puede ser prioridad cuando la oferta está definida y las señales de contenido coinciden', () => {
  const result = calculateResult(questions, p3Answers)
  assert.equal(result.primary, 'P3')
})

test('P4 puede ser prioridad cuando cumple sus condiciones de elegibilidad', () => {
  const result = calculateResult(questions, p4Answers)
  assert.equal(result.primary, 'P4')
})

test('P5 puede ser prioridad cuando existen señales tecnológicas concretas', () => {
  const result = calculateResult(questions, p5Answers)
  assert.equal(result.primary, 'P5')
})

test('una contradicción sobre clientes impide habilitar P4', () => {
  const result = calculateResult(questions, p4Answers, { clientSituation: 'none' })
  assert.notEqual(result.primary, 'P4')
  assert.ok(result.notes.some(note => note.code === 'CONTEXT_CLIENTS_MISMATCH'))
})
