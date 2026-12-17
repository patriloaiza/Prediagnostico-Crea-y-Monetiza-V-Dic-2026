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
