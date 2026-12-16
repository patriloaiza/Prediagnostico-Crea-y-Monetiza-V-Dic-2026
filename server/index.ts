import 'dotenv/config'
import express from 'express'
import mysql from 'mysql2/promise'
import path from 'node:path'
import { timingSafeEqual } from 'node:crypto'
import { questions } from '../src/data/questions'

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '256kb' }))

const requiredEnv = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']
const missing = requiredEnv.filter((key) => !process.env[key])
if (missing.length) {
  console.error('Missing required environment variables:', missing.join(', '))
  process.exit(1)
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
})

type JsonRecord = Record<string, any>

function readableAnswers(answers: JsonRecord = {}) {
  return Object.entries(answers).map(([questionId, answerId]) => {
    const question = questions.find((item) => item.id === questionId)
    const option = question?.options.find((item) => item.id === answerId)
    return question && option
      ? `${questionId}. ${question.title}\nRespuesta: ${option.label}`
      : `${questionId}: ${String(answerId)}`
  })
}

async function sendAssessmentToAutomation({ contact, context, result, answers, assessmentId }: {
  contact: JsonRecord
  context: JsonRecord
  result: JsonRecord
  answers: JsonRecord
  assessmentId: string
}) {
  const webhookUrl = process.env.GHL_AUTOMATION_WEBHOOK_URL
  if (!webhookUrl) {
    console.info(`[AUTOMATION_WEBHOOK] status=not_configured assessment=${assessmentId}`)
    return { status: 'not_configured' as const }
  }

  try {
    const parsedUrl = new URL(webhookUrl)
    if (parsedUrl.protocol !== 'https:') {
      console.error(`[AUTOMATION_WEBHOOK] status=failed assessment=${assessmentId} reason=invalid_url_protocol`)
      return { status: 'failed' as const, reason: 'invalid_url_protocol' }
    }

    const fullName = String(contact?.name || '').trim()
    const nameParts = fullName.split(/\\s+/).filter(Boolean)
    const answersForEmail = Object.entries(answers).map(([questionId, answerId]) => {
      const question = questions.find((item) => item.id === questionId)
      const option = question?.options.find((item) => item.id === answerId)
      return {
        questionId,
        question: question?.title || questionId,
        answerId: String(answerId),
        answer: option?.label || String(answerId),
      }
    })

    const payload = {
      event: 'prediagnostico.completed',
      assessmentId,
      submittedAt: new Date().toISOString(),
      contact: {
        name: fullName,
        firstName: nameParts[0] || '',
        lastName: nameParts.slice(1).join(' '),
        email: String(contact?.email || '').trim().toLowerCase(),
        profession: contact?.profession || '',
        brand: contact?.brand || '',
        role: contact?.role || '',
      },
      context: {
        audience: context?.audience || '',
        businessModel: context?.businessModel || '',
        clientSituation: context?.clientSituation || '',
      },
      result,
      answers: answersForEmail,
    }

    const response = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) {
      console.error(`[AUTOMATION_WEBHOOK] status=failed assessment=${assessmentId} http=${response.status}`)
      return { status: 'failed' as const, httpStatus: response.status }
    }
    console.info(`[AUTOMATION_WEBHOOK] status=sent assessment=${assessmentId}`)
    return { status: 'sent' as const, httpStatus: response.status }
  } catch (error) {
    console.error(`[AUTOMATION_WEBHOOK] unexpected_error assessment=${assessmentId} type=${error instanceof Error ? error.name : 'Error'}`)
    return { status: 'failed' as const }
  }
}

async function syncContactToGHL({ contact, context, result, answers, assessmentId }: {
  contact: JsonRecord
  context: JsonRecord
  result: JsonRecord
  answers: JsonRecord
  assessmentId: string
}) {
  const token = process.env.GHL_PRIVATE_INTEGRATION_TOKEN
  const locationId = process.env.GHL_LOCATION_ID
  if (!token || !locationId) {
    console.info(`[CRM_SYNC] status=not_configured assessment=${assessmentId}`)
    return { status: 'not_configured' as const }
  }

  const email = String(contact?.email || '').trim().toLowerCase()
  const fullName = String(contact?.name || '').trim()
  const parts = fullName.split(/\s+/).filter(Boolean)
  if (!email) return { status: 'failed' as const, reason: 'missing_email' }

  const headers = {
    Authorization: `Bearer ${token}`,
    Version: '2021-07-28',
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }

  const payload: JsonRecord = {
    locationId,
    email,
    firstName: parts[0] || 'Contacto',
    lastName: parts.slice(1).join(' '),
    source: 'Prediagnóstico CREA Y MONETIZA',
    tags: [
      'prediagnostico-crea-y-monetiza',
      `pilar-principal-${String(result?.primary || 'unknown').toLowerCase()}`,
      `pilar-secundario-${String(result?.secondary || 'none').toLowerCase()}`,
    ],
  }
  // The current questionnaire does not collect a phone number or WhatsApp consent.
  // Do not invent either value or initiate WhatsApp outreach.
  if (typeof contact?.phone === 'string' && /^\+[1-9]\d{6,14}$/.test(contact.phone.trim())) {
    payload.phone = contact.phone.trim()
  }

  try {
    const upsertResponse = await fetch('https://services.leadconnectorhq.com/contacts/upsert', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    })
    const upsertData = await upsertResponse.json().catch(() => ({}))
    if (!upsertResponse.ok) {
      console.error(`[CRM_SYNC] stage=contact_upsert_failed assessment=${assessmentId} http=${upsertResponse.status}`)
      return { status: 'failed' as const, httpStatus: upsertResponse.status }
    }

    const contactId = upsertData?.contact?.id || upsertData?.id
    if (!contactId) {
      console.error(`[CRM_SYNC] stage=contact_id_missing assessment=${assessmentId}`)
      return { status: 'failed' as const, reason: 'missing_contact_id' }
    }

    const scores = Array.isArray(result?.scores)
      ? result.scores.map((item: JsonRecord) => `${item.pillar}: ${item.score}`).join(' | ')
      : 'No disponibles'
    const contextLines = [
      ['Profesión', contact?.profession],
      ['Audiencia', context?.audience],
      ['Modelo de negocio', context?.businessModel],
      ['Situación actual', context?.clientSituation],
      ['Marca', contact?.brand],
      ['Rol', contact?.role],
    ].filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([label, value]) => `${label}: ${String(value)}`)

    const noteBody = [
      'Prediagnóstico CREA Y MONETIZA - Registro automático',
      `Evaluación: ${assessmentId}`,
      `Pilar principal: ${result?.primary || 'No disponible'}`,
      `Pilar secundario: ${result?.secondary || 'No disponible'}`,
      `Confianza: ${result?.confidence || 'No disponible'}`,
      `Puntajes: ${scores}`,
      '',
      'Contexto profesional:',
      ...(contextLines.length ? contextLines : ['No se proporcionó contexto adicional.']),
      '',
      'Respuestas del prediagnóstico:',
      ...readableAnswers(answers),
    ].join('\n')

    const notesUrl = `https://services.leadconnectorhq.com/contacts/${contactId}/notes`
    const existingResponse = await fetch(notesUrl, {
      method: 'GET',
      headers: { ...headers, 'Content-Type': 'application/json' },
    })
    if (!existingResponse.ok) {
      console.error(`[CRM_SYNC] stage=notes_read_failed assessment=${assessmentId} http=${existingResponse.status}`)
      return { status: 'partial' as const, contactId, noteStatus: 'precheck_failed' }
    }

    const existingData = await existingResponse.json().catch(() => ({}))
    const notes = Array.isArray(existingData?.notes) ? existingData.notes : []
    const existingNote = notes.find((note: JsonRecord) =>
      note?.title === 'Prediagnóstico CREA Y MONETIZA' &&
      String(note?.body || note?.bodyText || '').includes(`Evaluación: ${assessmentId}`)
    )

    const noteResponse = existingNote
      ? await fetch(`${notesUrl}/${existingNote.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ title: 'Prediagnóstico CREA Y MONETIZA', body: noteBody, pinned: true }),
        })
      : await fetch(notesUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({ title: 'Prediagnóstico CREA Y MONETIZA', body: noteBody, pinned: true }),
        })

    if (!noteResponse.ok) {
      console.error(`[CRM_SYNC] stage=note_write_failed assessment=${assessmentId} http=${noteResponse.status}`)
      return { status: 'partial' as const, contactId, noteStatus: 'write_failed' }
    }

    console.info(`[CRM_SYNC] status=synced assessment=${assessmentId} note=${existingNote ? 'updated' : 'created'}`)
    return { status: 'synced' as const, contactId, noteStatus: existingNote ? 'updated_existing' : 'created' }
  } catch (error) {
    console.error(`[CRM_SYNC] unexpected_error assessment=${assessmentId} type=${error instanceof Error ? error.name : 'Error'}`)
    return { status: 'failed' as const }
  }
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true, database: 'connected' })
  } catch {
    res.status(503).json({ ok: false, database: 'unavailable' })
  }
})

app.post('/api/assessments', async (req, res) => {
  const body = req.body ?? {}
  const { submissionId, contact, context, answers, result } = body
  const email = typeof contact?.email === 'string' ? contact.email.trim().toLowerCase() : ''

  if (typeof submissionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) {
    return res.status(400).json({ ok: false, error: 'invalid_submission_id' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, error: 'invalid_email' })
  }
  if (!answers || typeof answers !== 'object' || Array.isArray(answers) || Object.keys(answers).length !== 14 ||
      !result || typeof result !== 'object' || Array.isArray(result)) {
    return res.status(400).json({ ok: false, error: 'invalid_assessment_payload' })
  }

  try {
    await pool.execute(
      `INSERT INTO assessments
        (id, email, contact_json, answers_json, result_json, context_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [submissionId, email, JSON.stringify(contact), JSON.stringify(answers), JSON.stringify(result), JSON.stringify(context ?? {})],
    )
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      try {
        const [rows] = await pool.execute(
          'SELECT id, contact_json, answers_json, result_json, context_json FROM assessments WHERE id = ? AND email = ? LIMIT 1',
          [submissionId, email],
        )
        if (Array.isArray(rows) && rows.length === 1) {
          const saved = rows[0] as JsonRecord
          const parse = (value: unknown) => typeof value === 'string' ? JSON.parse(value) : value
          const savedContact = parse(saved.contact_json) as JsonRecord
          const savedContext = parse(saved.context_json) as JsonRecord
          const savedAnswers = parse(saved.answers_json) as JsonRecord
          const savedResult = parse(saved.result_json) as JsonRecord
          const retrySync = await syncContactToGHL({
            contact: savedContact,
            context: savedContext,
            answers: savedAnswers,
            result: savedResult,
            assessmentId: String(saved.id),
          })
          const automation = await sendAssessmentToAutomation({
            contact: savedContact,
            context: savedContext,
            answers: savedAnswers,
            result: savedResult,
            assessmentId: String(saved.id),
          })
          return res.status(200).json({
            ok: true,
            assessmentId: submissionId,
            duplicate: true,
            syncStatus: retrySync.status,
            automationStatus: automation.status,
          })
        }
      } catch { /* use generic persistence error */ }
    }
    console.error('Assessment persistence failed')
    return res.status(500).json({ ok: false, error: 'assessment_save_failed' })
  }

  // A CRM outage must never discard a completed assessment or block the result.
  const ghlSync = await syncContactToGHL({
    contact: contact ?? {},
    context: context ?? {},
    result,
    answers,
    assessmentId: submissionId,
  })
  const automation = await sendAssessmentToAutomation({
    contact: contact ?? {},
    context: context ?? {},
    result,
    answers,
    assessmentId: submissionId,
  })
  return res.status(201).json({
    ok: true,
    assessmentId: submissionId,
    syncStatus: ghlSync.status,
    automationStatus: automation.status,
  })
})

app.post('/api/diagnostics/ghl/:id', async (req, res) => {
  const configured = process.env.DIAGNOSTIC_SECRET || ''
  const supplied = String(req.get('x-diagnostic-key') || '')
  const expectedBuffer = Buffer.from(configured)
  const suppliedBuffer = Buffer.from(supplied)
  const authorized = expectedBuffer.length >= 32 &&
    expectedBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(expectedBuffer, suppliedBuffer)
  if (!authorized) return res.status(404).json({ error: 'Not found.' })
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid assessment ID.' })
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, contact_json, answers_json, result_json, context_json FROM assessments WHERE id = ? LIMIT 1',
      [req.params.id],
    )
    if (!Array.isArray(rows) || rows.length === 0) return res.status(404).json({ error: 'Assessment not found.' })
    const row = rows[0] as JsonRecord
    const parse = (value: unknown) => typeof value === 'string' ? JSON.parse(value) : value
    const savedContact = parse(row.contact_json) as JsonRecord
    const savedContext = parse(row.context_json) as JsonRecord
    const savedAnswers = parse(row.answers_json) as JsonRecord
    const savedResult = parse(row.result_json) as JsonRecord
    const sync = await syncContactToGHL({
      contact: savedContact,
      context: savedContext,
      answers: savedAnswers,
      result: savedResult,
      assessmentId: String(row.id),
    })
    const automation = await sendAssessmentToAutomation({
      contact: savedContact,
      context: savedContext,
      answers: savedAnswers,
      result: savedResult,
      assessmentId: String(row.id),
    })
    return res.json({
      assessmentId: row.id,
      database: 'found',
      crmSync: sync.status,
      automationStatus: automation.status,
      contactId: 'contactId' in sync ? sync.contactId : null,
      noteStatus: 'noteStatus' in sync ? sync.noteStatus : null,
    })
  } catch (error) {
    console.error(`[CRM_DIAGNOSTIC] failed assessment=${req.params.id} type=${error instanceof Error ? error.name : 'Error'}`)
    return res.status(503).json({ error: 'The diagnostic could not be completed.' })
  }
})

// Serve the compiled React application from the same Node process as the API.
const distPath = path.resolve(process.cwd(), 'dist')
app.use(express.static(distPath))
app.get('*', (_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'))
})

const port = Number(process.env.PORT || 3000)
app.listen(port, '0.0.0.0', () => {
  console.log(`Prediagnostico API listening on port ${port}`)
})
