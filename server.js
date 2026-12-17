import express from 'express';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();
const app = express();
const port = Number(process.env.PORT || 3000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.disable('x-powered-by');

// Temporary request diagnostics: log path, method, status and duration only.
// Do not log query strings, request bodies, headers, or credentials.
app.use((req, res, next) => {
  const startedAt = Date.now();
  console.info(`[HTTP] request method=${req.method} path=${req.path}`);
  res.on('finish', () => {
    console.info(`[HTTP] response method=${req.method} path=${req.path} status=${res.statusCode} duration_ms=${Date.now() - startedAt}`);
  });
  res.on('close', () => {
    if (!res.writableEnded) {
      console.warn(`[HTTP] connection_closed method=${req.method} path=${req.path} duration_ms=${Date.now() - startedAt}`);
    }
  });
  next();
});

app.use(express.json({ limit: '1mb' }));

const QUESTION_LABELS = {"Q1":{"title":"¿En qué momento de tu recorrido profesional estás hoy?","options":{"experience":"Tengo experiencia, pero todavía no he convertido todo lo que sé en una oferta clara.","time":"Ya presto servicios, pero mis ingresos dependen mucho de mi tiempo y de mi intervención.","consolidated":"Tengo una actividad profesional consolidada y quiero evolucionarla hacia un modelo más estructurado.","transition":"Estoy en transición o explorando una nueva dirección profesional.","other":"Estoy en otra situación que no encaja exactamente con estas opciones."}},"Q2":{"title":"¿Qué tan clara está hoy tu oferta profesional?","options":{"undefined":"Tengo conocimientos e ideas, pero aún no una oferta concreta.","scattered":"Tengo varias ideas o servicios, pero me cuesta organizarlos en una propuesta clara.","defined":"Tengo una oferta definida, aunque todavía necesito validarla o afinarla.","validated":"Tengo una oferta estructurada y validada por clientes reales."}},"Q3":{"title":"¿Qué sucede cuando comunicas tus honorarios y el valor de tu trabajo?","options":{"price":"Me cuesta decir mi precio; suelo dudar, justificarlo o hacer descuentos.","long":"Necesito explicar demasiado para que la persona comprenda lo que incluye mi servicio.","different":"Mis clientes no siempre perciben qué me hace diferente de otras opciones.","secure":"Comunico mis honorarios con seguridad y mis clientes comprenden el valor de la propuesta."}},"Q4":{"title":"En los últimos seis meses, ¿cuántas personas han pagado por tus servicios o productos?","options":{"none":"Ninguna todavía.","few":"Entre 1 y 2 personas.","some":"Entre 3 y 9 personas.","many":"10 personas o más.","transition":"No tengo una oferta principal o estoy en una transición profesional."}},"Q5":{"title":"Cuando alguien que no te conoce descubre tu perfil profesional, ¿qué logra entender?","options":{"unclear":"No queda claro qué hago, a quién ayudo o qué experiencia tengo.","private":"Mi reputación está principalmente en mi círculo cercano o por recomendaciones.","visible":"Se entiende lo que hago, pero todavía no se reconoce claramente mi diferencial.","authority":"Mi posicionamiento es claro y mi experiencia es reconocible públicamente."}},"Q6":{"title":"¿Cómo está funcionando hoy tu comunicación en internet?","options":{"rare":"Casi no publico o no sé cómo organizar lo que quiero compartir.","occasional":"Publico de vez en cuando, sin una planificación constante.","no_leads":"Publico con cierta frecuencia, pero no atraigo conversaciones con las personas adecuadas.","system":"Tengo un sistema que genera conversaciones y oportunidades de forma consistente."}},"Q7":{"title":"Si mañana aumentaran tus consultas o clientes, ¿qué ocurriría?","options":{"not_defined":"Mi oferta o mi proceso de atención todavía no están suficientemente definidos.","overload":"Me sobrecargaría porque casi todo depende de mis horas y de mi intervención.","tools":"Mis herramientas y procesos actuales no soportarían bien ese crecimiento.","ready":"Tengo capacidad y procesos suficientes para atender un aumento de demanda."}},"Q8":{"title":"¿Cuánto de tu experiencia ya has convertido en recursos que puedan reutilizarse?","options":{"head":"La mayor parte de mi conocimiento sigue estando en mi cabeza.","scattered":"Tengo materiales, pero están dispersos y no forman un método organizado.","method":"Tengo un método organizado, aunque todavía depende mucho de mi intervención.","assets":"Tengo activos estructurados que puedo reutilizar, enseñar o comercializar."}},"Q9":{"title":"¿Qué tan fácil sería explicar tus procesos a otra persona o documentarlos para una herramienta de IA?","options":{"tacit":"Gran parte de lo que hago depende de mi experiencia y no está documentado.","teach":"Tengo algunos documentos, pero necesito explicar personalmente cómo utilizarlos.","organized":"Mis procesos están organizados y otra persona puede seguir buena parte de ellos.","transferable":"Tengo procedimientos documentados y transferibles."}},"Q10":{"title":"¿Qué te gustaría resolver primero?","options":{"p1":"Definir o estructurar mi modelo de negocio y mi oferta.","p2":"Fortalecer mi marca personal y mi autoridad profesional.","p3":"Organizar un sistema de contenido que atraiga oportunidades.","p4":"Tomar decisiones estratégicas para evolucionar mi negocio.","p5":"Implementar mi ecosistema digital y sus automatizaciones."}},"Q11":{"title":"Si recibieras muchas más consultas, ¿qué te preocuparía más?","options":{"offer":"No tener una oferta suficientemente clara para responder.","authority":"No transmitir suficiente autoridad o diferenciación.","communication":"No contar con comunicación y seguimiento organizados.","capacity":"No tener tiempo ni capacidad para atender a todos.","infrastructure":"No disponer de infraestructura digital para gestionar el proceso.","priorities":"No saber qué organizar o priorizar primero."}},"Q12":{"title":"¿Qué sientes que hoy dificulta más convertir tu experiencia en una actividad visible, estructurada y rentable?","options":{"ideas":"Tengo muchas ideas y me cuesta decidir por dónde empezar.","value":"Me cuesta comunicar el valor de lo que hago.","visibility":"Me cuesta mostrarme y hacer visible mi experiencia.","consistency":"Me falta constancia y dirección para comunicar.","time":"Mi actividad depende demasiado de mi tiempo y energía.","systems":"Me faltan sistemas y herramientas para organizar y gestionar.","unknown":"No logro identificar con claridad cuál es mi principal freno."}},"Q13":{"title":"¿En qué has invertido antes tiempo, dinero o energía sin conseguir el avance que esperabas?","options":{"training":"Formaciones o cursos que no logré convertir en una estrategia aplicada.","social":"Redes sociales o publicidad sin una dirección clara.","design":"Diseño de marca, páginas web o materiales que no se conectaron con una estrategia.","tools":"Herramientas o automatizaciones que no terminé de implementar.","clients":"Conseguir clientes y terminar con más trabajo, pero sin más capacidad.","direction":"Varias alternativas, pero ninguna estrategia que las conectara.","none":"No he hecho inversiones de ese tipo o no identifico una experiencia así."}},"Q14":{"title":"¿Qué transformación tendría mayor impacto para ti en los próximos meses?","options":{"business":"Tener un modelo de negocio y una oferta claros, estructurados y sostenibles.","brand":"Ser reconocido por mi experiencia y diferenciarme con una marca de autoridad.","content":"Contar con un sistema de contenido que conecte mi conocimiento con oportunidades.","evolution":"Evolucionar mi negocio con decisiones estratégicas y una ruta priorizada.","ecosystem":"Tener implementado un ecosistema digital que conecte mis procesos.","clarity":"Comprender qué necesito realmente y cuál debería ser mi primer paso."}}};

function buildReadableAnswerSummary(answers = {}) {
  return Object.entries(answers).map(([questionId, answerId]) => {
    const question = QUESTION_LABELS[questionId];
    const label = question?.options?.[answerId];
    return question && label ? `${questionId}. ${question.title}\nRespuesta: ${label}` : `${questionId}: ${String(answerId)}`;
  });
}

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
    `pilar-secundario-${String(secondary).toLowerCase()}`,
    ...(context?.whatsappConsent === true ? ['prediagnostico-whatsapp-consent'] : [])
  ];

  const payload = {
    locationId,
    email: String(contact?.email || context?.email || '').trim().toLowerCase(),
    phone: String(contact?.phone || '').trim(),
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
      ['Rol', context?.role],
      ['WhatsApp', contact?.phone],
      ['Autorizó mensajes por WhatsApp', context?.whatsappConsent === true ? 'Sí' : 'No']
    ].filter(([, value]) => value !== undefined && value !== null && value !== '').map(([label, value]) => `${label}: ${String(value)}`);

    const scoreLines = Array.isArray(result?.scores)
      ? result.scores.map(item => `${item.pillar}: ${item.score}`)
      : [];

    const readableAnswers = Array.isArray(answerSummary) && answerSummary.length
      ? answerSummary.map((item, index) => `${index + 1}. ${item.question}: ${item.answer}`)
      : buildReadableAnswerSummary(answers);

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
      'Respuestas del prediagnóstico:',
      ...(readableAnswers.length ? readableAnswers : ['No se encontraron respuestas.'])
    ].join('\n');

    // Serialize note synchronization per assessment across concurrent requests.
    // MySQL named locks are connection-scoped, so keep one dedicated connection
    // for the full read/update-or-create sequence.
    const lockConnection = await (await getPool()).getConnection();
    const noteLockName = `cm-note-${assessmentId}`;
    try {
      const [lockRows] = await lockConnection.query('SELECT GET_LOCK(?, 10) AS acquired', [noteLockName]);
      if (Number(lockRows?.[0]?.acquired) !== 1) {
        console.warn(`[CRM_SYNC] stage=note_lock_unavailable assessment=${assessmentId}`);
        lockConnection.release();
        return { status: 'partial', contactId, noteStatus: 'lock_unavailable' };
      }
    } catch (lockError) {
      lockConnection.release();
      throw lockError;
    }

    try {
    const notesUrl = `https://services.leadconnectorhq.com/contacts/${contactId}/notes`;
    const existingNotesResponse = await fetch(notesUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Version: '2021-07-28',
        Accept: 'application/json'
      }
    });
    if (!existingNotesResponse.ok) {
      console.error(`[CRM_SYNC] stage=existing_notes_check_failed assessment=${assessmentId} http=${existingNotesResponse.status}`);
      return { status: 'partial', contactId, noteStatus: 'precheck_failed', verifyHttpStatus: existingNotesResponse.status };
    }
    const existingNotesData = await existingNotesResponse.json().catch(() => ({}));
    const existingNotes = Array.isArray(existingNotesData?.notes) ? existingNotesData.notes : [];
    const existingAssessmentNote = existingNotes.find(note =>
      note?.title === 'Prediagnóstico CREA Y MONETIZA' &&
      String(note?.body || note?.bodyText || '').includes(`Evaluación: ${assessmentId}`)
    );
    if (existingAssessmentNote) {
      const updateResponse = await fetch(`${notesUrl}/${existingAssessmentNote.id}`, {
        method: 'PUT',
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
      if (!updateResponse.ok) {
        console.error(`[CRM_SYNC] stage=existing_note_update_failed assessment=${assessmentId} http=${updateResponse.status}`);
        return { status: 'partial', contactId, noteStatus: 'existing_note_update_failed', noteHttpStatus: updateResponse.status };
      }
      console.info(`[CRM_SYNC] stage=existing_note_updated assessment=${assessmentId}`);
      return { status: 'synced', contactId, noteStatus: 'updated_existing', noteId: existingAssessmentNote.id };
    }

    const noteResponse = await fetch(notesUrl, {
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

    let notes = [];
    let verifyStatus = 0;
    let noteVerified = false;
    for (const delay of [0, 700, 1500, 2500]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      const verifyResponse = await fetch(notesUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Version: '2021-07-28',
          Accept: 'application/json'
        }
      });
      verifyStatus = verifyResponse.status;
      if (!verifyResponse.ok) continue;
      const verifyData = await verifyResponse.json().catch(() => ({}));
      notes = Array.isArray(verifyData?.notes) ? verifyData.notes : [];
      noteVerified = noteId
        ? notes.some(note => note?.id === noteId)
        : notes.some(note => note?.title === 'Prediagnóstico CREA Y MONETIZA' && String(note?.body || note?.bodyText || '').includes(`Evaluación: ${assessmentId}`));
      if (noteVerified) break;
    }

    if (!noteVerified) {
      console.error(`[CRM_SYNC] stage=note_not_found_after_retries assessment=${assessmentId} http=${verifyStatus}`);
      return { status: 'partial', contactId, noteStatus: 'created_unverified', noteHttpStatus: noteResponse.status, verifyHttpStatus: verifyStatus };
    }
    console.info(`[CRM_SYNC] stage=note_create_verified assessment=${assessmentId}`);
    return { status: 'synced', contactId, noteStatus: 'verified' };
    } finally {
      try {
        await lockConnection.query('SELECT RELEASE_LOCK(?)', [noteLockName]);
      } catch (releaseError) {
        console.error(`[CRM_SYNC] stage=note_lock_release_failed assessment=${assessmentId} error_type=${releaseError?.name || 'Error'}`);
      } finally {
        lockConnection.release();
      }
    }
  }

  return { status: 'failed' };
}

async function processGhlSyncJob(jobId) {
  const db = await getPool();
  const [claim] = await db.execute(
    "UPDATE ghl_sync_jobs SET status = 'processing', attempts = attempts + 1, updated_at = NOW() WHERE id = ? AND status = 'pending' AND available_at <= NOW()",
    [jobId]
  );
  if (!claim.affectedRows) return { status: 'already_claimed_or_not_due' };

  try {
    const [rows] = await db.execute(
      `SELECT a.id, a.email, a.contact_json, a.answers_json, a.result_json, a.context_json
       FROM ghl_sync_jobs j INNER JOIN assessments a ON a.id = j.assessment_id
       WHERE j.id = ? LIMIT 1`,
      [jobId]
    );
    if (!rows.length) {
      await db.execute("UPDATE ghl_sync_jobs SET status = 'failed', last_error = 'assessment_not_found', updated_at = NOW() WHERE id = ?", [jobId]);
      return { status: 'failed' };
    }

    const row = rows[0];
    const parseJson = value => typeof value === 'string' ? JSON.parse(value) : value;
    const contact = parseJson(row.contact_json) || { email: row.email };
    const answers = parseJson(row.answers_json) || {};
    const result = parseJson(row.result_json) || {};
    const context = parseJson(row.context_json) || {};
    const answerSummary = buildReadableAnswerSummary(answers).map(line => {
      const [questionId, ...rest] = line.split('. ');
      const text = rest.join('. ');
      const split = text.split('\nRespuesta: ');
      return { question: split[0] || questionId, answer: split[1] || '' };
    });

    const sync = await syncContactToGHL({ contact, context, result, answers, answerSummary, assessmentId: row.id });
    if (sync.status === 'synced') {
      await db.execute(
        "UPDATE ghl_sync_jobs SET status = 'completed', last_error = NULL, completed_at = NOW(), updated_at = NOW() WHERE id = ?",
        [jobId]
      );
      console.info(`[OUTBOX] stage=completed job=${jobId} assessment=${row.id}`);
      return sync;
    }

    await db.execute(
      "UPDATE ghl_sync_jobs SET status = 'pending', last_error = ?, available_at = DATE_ADD(NOW(), INTERVAL LEAST(POW(2, attempts), 60) MINUTE), updated_at = NOW() WHERE id = ?",
      [String(sync.status || 'sync_incomplete').slice(0, 500), jobId]
    );
    console.warn(`[OUTBOX] stage=retry_scheduled job=${jobId} assessment=${row.id} status=${sync.status}`);
    return sync;
  } catch (error) {
    await db.execute(
      "UPDATE ghl_sync_jobs SET status = 'pending', last_error = ?, available_at = DATE_ADD(NOW(), INTERVAL LEAST(POW(2, attempts), 60) MINUTE), updated_at = NOW() WHERE id = ?",
      [String(error?.message || 'unexpected_error').slice(0, 500), jobId]
    );
    console.error(`[OUTBOX] stage=retry_scheduled job=${jobId} error_type=${error?.name || 'Error'}`);
    return { status: 'pending_retry' };
  }
}

async function drainPendingGhlSyncJobs() {
  try {
    const db = await getPool();
    // Recover jobs left in processing after a server restart or timeout.
    await db.execute(
      "UPDATE ghl_sync_jobs SET status = 'pending', available_at = NOW(), updated_at = NOW() WHERE status = 'processing' AND updated_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)"
    );
    const [jobs] = await db.execute(
      "SELECT id FROM ghl_sync_jobs WHERE status = 'pending' AND available_at <= NOW() ORDER BY created_at ASC LIMIT 10"
    );
    for (const job of jobs) {
      await processGhlSyncJob(job.id);
    }
  } catch (error) {
    console.error(`[OUTBOX] stage=worker_error error_type=${error?.name || 'Error'}`);
  }
}

setTimeout(() => { drainPendingGhlSyncJobs(); }, 10000);
setInterval(() => { drainPendingGhlSyncJobs(); }, 60000);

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
  const phone = String(contact?.phone || '').trim();
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) {
    return res.status(400).json({ error: 'A valid WhatsApp number with international country code is required.' });
  }
  if (typeof context?.whatsappConsent !== 'boolean') {
    return res.status(400).json({ error: 'WhatsApp consent preference is required.' });
  }
  const expectedQuestionIds = Object.keys(QUESTION_LABELS);
  const receivedQuestionIds = Object.keys(answers);
  const hasExactlyAllQuestions = receivedQuestionIds.length === expectedQuestionIds.length &&
    expectedQuestionIds.every(questionId =>
      Object.prototype.hasOwnProperty.call(answers, questionId) &&
      Object.prototype.hasOwnProperty.call(QUESTION_LABELS[questionId].options, answers[questionId])
    );
  if (!hasExactlyAllQuestions) {
    return res.status(400).json({ error: 'All 14 questionnaire answers must contain valid question and option identifiers.' });
  }

  const assessmentId = randomUUID();
  const resultAccessToken = randomBytes(32).toString('hex');
  const resultAccessTokenHash = createHash('sha256').update(resultAccessToken).digest('hex');
  try {
    const db = await getPool();
    const connection = await db.getConnection();
    let jobId;
    try {
      await connection.beginTransaction();
      await connection.execute(
        'INSERT INTO assessments (id, email, contact_json, answers_json, result_json, context_json, result_token_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          assessmentId,
          email.trim().toLowerCase(),
          JSON.stringify(contact || {}),
          JSON.stringify(answers),
          JSON.stringify(result),
          JSON.stringify(context || {}),
          resultAccessTokenHash
        ]
      );
      const [jobResult] = await connection.execute(
        "INSERT INTO ghl_sync_jobs (assessment_id, status, available_at) VALUES (?, 'pending', NOW())",
        [assessmentId]
      );
      jobId = jobResult.insertId;
      await connection.commit();
    } catch (saveError) {
      await connection.rollback();
      throw saveError;
    } finally {
      connection.release();
    }
    console.info(`[ASSESSMENT] stage=database_and_outbox_saved assessment=${assessmentId}`);

    let ghlSync = { status: 'pending_retry' };
    try {
      ghlSync = await processGhlSyncJob(jobId);
    } catch (syncError) {
      // The assessment and outbox row are already committed. Never report a
      // persistence failure merely because the external CRM is unavailable.
      console.error(`[CRM_SYNC] stage=post_save_error assessment=${assessmentId} error_type=${syncError?.name || 'Error'}`);
    }
    console.info(`[CRM_SYNC] stage=completed assessment=${assessmentId} status=${ghlSync.status}`);

    res.status(201).json({
      id: assessmentId,
      resultUrl: `${process.env.APP_URL || ''}/resultado/${assessmentId}#token=${resultAccessToken}`,
      crmSync: ghlSync.status,
      database: 'saved'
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
    const [jobs] = await db.execute('SELECT id FROM ghl_sync_jobs WHERE assessment_id = ? LIMIT 1', [row.id]);
    if (!jobs.length) return res.status(409).json({ error: 'No integration job exists for this assessment.' });
    await db.execute("UPDATE ghl_sync_jobs SET status = 'pending', available_at = NOW(), last_error = NULL, updated_at = NOW() WHERE id = ?", [jobs[0].id]);
    console.info(`[CRM_DIAGNOSTIC] stage=replay_started assessment=${row.id}`);
    const sync = await processGhlSyncJob(jobs[0].id);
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
    const authorization = String(req.get('authorization') || '');
    const suppliedToken = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!/^[a-f0-9]{64}$/i.test(suppliedToken)) return res.status(404).json({ error: 'Assessment not found.' });
    const suppliedHash = createHash('sha256').update(suppliedToken).digest();
    const [rows] = await db.execute(
      'SELECT id, answers_json, result_json, context_json, created_at, result_token_hash FROM assessments WHERE id = ? LIMIT 1',
      [req.params.id]
    );
    if (!rows.length || !rows[0].result_token_hash) return res.status(404).json({ error: 'Assessment not found.' });
    const storedHash = Buffer.from(String(rows[0].result_token_hash), 'hex');
    if (storedHash.length !== suppliedHash.length || !timingSafeEqual(storedHash, suppliedHash)) {
      return res.status(404).json({ error: 'Assessment not found.' });
    }
    const storedContext = typeof rows[0].context_json === 'string'
      ? JSON.parse(rows[0].context_json)
      : (rows[0].context_json || {});
    // The result page only needs professional context. Never expose contact
    // details, phone numbers, email addresses, or consent records in this endpoint.
    const publicContext = {
      profession: storedContext.profession || '',
      audience: storedContext.audience || '',
      businessModel: storedContext.businessModel || '',
      clientSituation: storedContext.clientSituation || '',
      brand: storedContext.brand || '',
      role: storedContext.role || ''
    };
    res.json({
      id: rows[0].id,
      answers: rows[0].answers_json,
      result: rows[0].result_json,
      context: publicContext,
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

const server = app.listen(port, '0.0.0.0', () => {
  console.info(`[STARTUP] server_listening port=${port} host=0.0.0.0 node=${process.version} port_env=${process.env.PORT ? 'set' : 'unset'}`);
});
server.on('error', error => {
  console.error(`[STARTUP] server_error code=${error?.code || 'unknown'} name=${error?.name || 'Error'}`);
  process.exitCode = 1;
});
