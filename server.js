import express from 'express';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { randomUUID } from 'node:crypto';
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

app.post('/api/assessments', async (req, res) => {
  const { contact, answers, result, context } = req.body || {};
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
    res.status(201).json({
      id: assessmentId,
      resultUrl: `${process.env.APP_URL || ''}/resultado/${assessmentId}`
    });
  } catch (error) {
    console.error('Assessment persistence failed:', error.message);
    res.status(503).json({ error: 'The assessment could not be saved. Please try again.' });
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
