import 'dotenv/config'
import express from 'express'
import mysql from 'mysql2/promise'
import path from 'node:path'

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

  const normalizedId = submissionId
  const contactData = { ...contact, email }
  try {
    await pool.execute(
      `INSERT INTO assessments
        (id, email, contact_json, answers_json, result_json, context_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        normalizedId,
        email,
        JSON.stringify(contactData),
        JSON.stringify(answers),
        JSON.stringify(result),
        JSON.stringify(context ?? {}),
      ],
    )
    return res.status(201).json({ ok: true, assessmentId: normalizedId, syncStatus: 'pending' })
  } catch (error) {
    // A repeated submission ID is acknowledged only if it belongs to the same email.
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      try {
        const [rows] = await pool.execute(
          'SELECT id FROM assessments WHERE id = ? AND email = ? LIMIT 1',
          [normalizedId, email],
        )
        if (Array.isArray(rows) && rows.length === 1) {
          return res.status(200).json({ ok: true, assessmentId: normalizedId, duplicate: true })
        }
      } catch {
        // Fall through to generic error response.
      }
    }
    console.error('Assessment persistence failed')
    return res.status(500).json({ ok: false, error: 'assessment_save_failed' })
  }
})

// Serve the compiled React application from the same Node process as the API.
// This keeps /api requests and the SPA on the same origin in Hostinger.
const distPath = path.resolve(process.cwd(), 'dist')
app.use(express.static(distPath))
app.get('*', (_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'))
})

const port = Number(process.env.PORT || 3000)
app.listen(port, '0.0.0.0', () => {
  console.log(`Prediagnostico API listening on port ${port}`)
})
