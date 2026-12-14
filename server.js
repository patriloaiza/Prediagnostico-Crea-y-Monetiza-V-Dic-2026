import express from 'express';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();
const app = express();
const port = Number(process.env.PORT || 3000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

let pool;
async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      charset: 'utf8mb4'
    });
  }
  return pool;
}

app.get('/api/health', async (_req, res) => {
  try {
    const db = await getPool();
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

async function syncContactToGHL({ contact, context, result, answers, answerSummary, assessmentId }) {
  const token = process.env.GHL_PRIVATE_INTEGRATION_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!token || !locationId) {
    console.info('[CRM_SYNC] status=not_configured');
    return { status: 'not_configured' };
  }

  const fullName = String(contact?.name || context?.name || '').trim();
  const parts = fullName.split(/\s+/).filter(Boolean);
  const primary = result?.primary || 'unknown';
  const secondary = result?.secondary || 'none';
  const tags = [
    'prediagnostico-crea-y-monetiza',
    `pilar-principal-${String(primary).toLowerCase()}`,
    `pilar-secundario-${String(secondary).toLowerCase()}`
  ];

  const payload = {
    locationId,
    email: String(contact?.email || context?.email || '').trim().toLowerCase(),
    firstName: parts[0] || 'Contacto',
    lastName: parts.slice(1).join(' '),
    source: 'Prediagnóstico CREA Y MONETIZA',
    tags
  };

  console.info(`[CRM_SYNC] stage=contact_upsert_started assessment=${assessmentId}`);
  const response = await fetch('https://services.leadconnectorhq.com/contacts/upsert', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Version: '2021-07-28',
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error(`[CRM_SYNC] stage=contact_upsert_failed assessment=${assessmentId} http=${response.status}`);
    return { status: 'failed' };
  }

  const contactId = data?.contact?.id || data?.id || null;
  if (!contactId) {
    console.error(`[CRM_SYNC] stage=contact_upsert_failed assessment=${assessmentId} reason=missing_contact_id`);
    return { status: 'failed' };
  }
  console.info(`[CRM_SYNC] stage=contact_upsert_succeeded assessment=${assessmentId}`);
  if (contactId) {
    const contextLines = [
      ['Profesión', context?.profession],
      ['Audiencia', context?.audience],
      ['Modelo de negocio', context?.businessModel],
      ['Situación actual', context?.clientSituation],
      ['Marca', context?.brand],
      ['Rol', context?.role]
    ].filter(([, value]) => value).map(([label, value]) => `${label}: ${String(value)}`);

    const scoreLines = Array.isArray(result?.scores)
      ? result.scores.map(item => `${item.pillar}: ${item.score}`)
      : [];

    const noteBody = [
      'Prediagnóstico CREA Y MONETIZA - Registro automático',
      `Evaluación: ${assessmentId || 'No disponible'}`,
      `Pilar principal: ${primary}`,
      `Pilar secundario: ${secondary}`,
      `Confianza: ${result?.confidence || 'No disponible'}`,
      `Puntajes: ${scoreLines.join(' | ') || 'No disponibles'}`,
      '',
      'Contexto profesional:',
      ...(contextLines.length ? contextLines : ['No se proporcionó contexto adicional.']),
      '',
      'Respuestas (códigos de opción por pregunta):',
      ...(Array.isArray(answerSummary) && answerSummary.length
        ? answerSummary.map((item, index) => `${index + 1}. ${item.question}: ${item.answer}`)
        : [JSON.stringify(answers || {})])
    ].join('\n');

    const noteResponse = await fetch(`https://services.leadconnectorhq.com/contacts/${contactId}/notes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Version: '2021-07-28',
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        title: 'Prediagnóstico CREA Y MONETIZA',
        body: noteBody,
        pinned: true
      })
    });

    const noteData = await noteResponse.json().catch(() => ({}));
    if (!noteResponse.ok) {
      console.error(`[CRM_SYNC] stage=note_create_failed assessment=${assessmentId} http=${noteResponse.status}`);
      return { status: 'partial', contactId, noteStatus: 'create_failed', httpStatus: noteResponse.status };
    }

    const noteId = noteData?.note?.id || noteData?.id || null;
    console.info(`[CRM_SYNC] stage=note_create_response_ok assessment=${assessmentId} http=${noteResponse.status} note_id_present=${Boolean(noteId)}`);

    const verifyResponse = await fetch(`https://services.leadconnectorhq.com/contacts/${contactId}/notes`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Version: '2021-07-28',
        Accept: 'application/json'
      }
    });

    if (!verifyResponse.ok) {
      console.error(`[CRM_SYNC] stage=note_verify_failed assessment=${assessmentId} http=${verifyResponse.status}`);
      return { status: 'partial', contactId, noteStatus: 'created_unverified', noteHttpStatus: noteResponse.status, verifyHttpStatus: verifyResponse.status };
    }

    const verifyData = await verifyResponse.json().catch(() => ({}));
    const notes = Array.isArray(verifyData?.notes) ? verifyData.notes : [];
    const noteVerified = noteId
      ? notes.some(note => note?.id === noteId)
      : notes.some(note => note?.title === 'Prediagnóstico CREA Y MONETIZA' && String(note?.body || '').includes(assessmentId));

    if (!noteVerified) {
      console.error(`[CRM_SYNC] stage=note_not_found_after_create assessment=${assessmentId} http=${verifyResponse.status}`);
      return { status: 'partial', contactId, noteStatus: 'not_found_after_create', noteHttpStatus: noteResponse.status, verifyHttpStatus: verifyResponse.status };
    }
    console.info(`[CRM_SYNC] stage=note_create_verified assessment=${assessmentId}`);
    return { status: 'synced', contactId, noteStatus: 'verified' };

  return { status: 'synced', contactId };
}

app.post('/api/assessments', async (req, res) => {
  const { contact, answers, answerSummary, result, context } = req.body || {};
  const email = contact?.email || context?.email;
  if (!email || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'A valid contact email is required.' });
  }
  if (!answers || typeof answers !== 'object' || !result || typeof result !== 'object') {
    return res.status(400).json({ error: 'Answers and result are required.' });
  }
  if (context?.dataProcessingConsent !== true) {
    return res.status(400).json({ error: 'Data-processing consent is required.' });
  }
  if (Object.keys(answers).length !== 14) {
    return res.status(400).json({ error: 'All 14 questionnaire answers are required.' });
  }

  const assessmentId = randomUUID();
  try {
    const db = await getPool();
    await db.execute(
      'INSERT INTO assessments (id, email, contact_json, answers_json, result_json, context_json) VALUES (?, ?, ?, ?, ?, ?)',
      [
        assessmentId,
        email.trim().toLowerCase(),
        JSON.stringify(contact || {}),
        JSON.stringify(answers),
        JSON.stringify(result),
        JSON.stringify(context || {})
      ]
    );
    console.info(`[ASSESSMENT] stage=database_save_succeeded assessment=${assessmentId}`);
    const ghlSync = await syncContactToGHL({ contact, context, result, answers, answerSummary, assessmentId }).catch(error => {
      console.error(`[CRM_SYNC] stage=unexpected_error assessment=${assessmentId} error_type=${error?.name || 'Error'}`);
      return { status: 'failed' };
    });
    console.info(`[CRM_SYNC] stage=completed assessment=${assessmentId} status=${ghlSync.status}`);

    res.status(201).json({
      id: assessmentId,
      resultUrl: `${process.env.APP_URL || ''}/resultado/${assessmentId}`,
      crmSync: ghlSync.status
    });
  } catch (error) {
    console.error('Assessment persistence failed:', error.message);
    res.status(503).json({ error: 'The assessment could not be saved. Please try again.' });
  }
});

app.post('/api/diagnostics/ghl/:id', async (req, res) => {
  const configuredSecret = process.env.DIAGNOSTIC_SECRET || '';
  const suppliedSecret = String(req.get('x-diagnostic-key') || '');
  const expected = Buffer.from(configuredSecret);
  const supplied = Buffer.from(suppliedSecret);
  const authorized = expected.length >= 32 && expected.length === supplied.length && timingSafeEqual(expected, supplied);
  if (!authorized) return res.status(404).json({ error: 'Not found.' });
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid assessment ID.' });

  try {
    const db = await getPool();
    const [rows] = await db.execute(
      'SELECT id, email, contact_json, answers_json, result_json, context_json FROM assessments WHERE id = ? LIMIT 1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Assessment not found.' });
    const row = rows[0];
    const parseJson = value => typeof value === 'string' ? JSON.parse(value) : value;
    const contact = parseJson(row.contact_json) || { email: row.email };
    const answers = parseJson(row.answers_json) || {};
    const result = parseJson(row.result_json) || {};
    const context = parseJson(row.context_json) || {};
    console.info(`[CRM_DIAGNOSTIC] stage=replay_started assessment=${row.id}`);
    const sync = await syncContactToGHL({ contact, context, result, answers, assessmentId: row.id });
    console.info(`[CRM_DIAGNOSTIC] stage=replay_completed assessment=${row.id} status=${sync.status}`);
    return res.json({ assessmentId: row.id, database: 'found', crmSync: sync.status, contactId: sync.contactId || null, noteStatus: sync.noteStatus || 'not_reported', noteHttpStatus: sync.noteHttpStatus || null, verifyHttpStatus: sync.verifyHttpStatus || null });
  } catch (error) {
    console.error(`[CRM_DIAGNOSTIC] stage=replay_error assessment=${req.params.id} error_type=${error?.name || 'Error'}`);
    return res.status(503).json({ error: 'The diagnostic could not be completed.' });
  }
});

app.get('/api/assessments/:id', async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid assessment ID.' });
  }
  try {
    const db = await getPool();
    const [rows] = await db.execute(
      'SELECT id, answers_json, result_json, context_json, created_at FROM assessments WHERE id = ? LIMIT 1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Assessment not found.' });
    res.json({
      id: rows[0].id,
      answers: rows[0].answers_json,
      result: rows[0].result_json,
      context: rows[0].context_json,
      createdAt: rows[0].created_at
    });
  } catch (error) {
    console.error('Assessment retrieval failed:', error.message);
    res.status(503).json({ error: 'The assessment could not be retrieved.' });
  }
});

app.use(express.static(path.join(__dirname, 'dist')));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(port, () => console.log(`Prediagnostico server listening on port ${port}`));
