import express from 'express';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateResult, pillarInfo } from './src/engine.ts';
import { questions } from './src/data/questions.ts';
import { buildDiagnosticDashboard } from './src/email-dashboard.ts';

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


function buildEmailPresentation(result, answers = {}) {
  const primary = result?.primary || null;
  const secondary = result?.secondary || null;
  const profileByAnswer = {
    consolidated: 'Profesional con actividad consolidada en etapa de evolución',
    time: 'Profesional cuya actividad depende en gran medida de su tiempo',
    experience: 'Profesional con experiencia por estructurar en una oferta',
    transition: 'Profesional en transición o exploración de una nueva dirección',
  };
  const coreProblemByPillar = {
    P1: 'La oferta y el modelo comercial todavía necesitan estructura para que tu experiencia se convierta en una propuesta clara y contratable.',
    P2: 'Tu trayectoria y tu diferencial todavía no son suficientemente visibles o comprensibles para las personas que no te conocen.',
    P3: 'Tu comunicación necesita un sistema que conecte el conocimiento que compartes con tu oferta y con oportunidades reales.',
    P4: 'Tu actividad está en marcha, pero la forma actual de operar puede limitar su evolución y aumentar tu dependencia del tiempo.',
    P5: 'Hay una necesidad de infraestructura digital que debe responder a un proceso y objetivo comercial concretos.',
  };
  const firstActionByPillar = {
    P1: 'Clarificar la oferta principal, su transformación, alcance, diferenciación, precio y proceso de contratación.',
    P2: 'Definir el posicionamiento, los atributos de autoridad y los mensajes que hacen reconocible tu experiencia.',
    P3: 'Diseñar los pilares editoriales, los formatos, la frecuencia sostenible y el recorrido del contenido hacia una conversación comercial.',
    P4: 'Preparar la información del negocio y las decisiones que necesitas resolver para aprovechar la jornada estratégica de 8 horas.',
    P5: 'Confirmar que el objetivo y los procesos encajan con la solución prediseñada; después reunir textos, imágenes, datos y accesos necesarios.',
  };
  const reframeByPillar = {
    P1: 'No necesitas hacer más cosas a la vez. Puedes empezar por convertir tu experiencia en una oferta concreta que las personas comprendan, valoren y puedan contratar.',
    P2: 'No necesitas convertirte en alguien distinto ni exponerte de una manera que no te represente. Necesitas hacer comprensible el valor de tu recorrido y tu criterio.',
    P3: 'No necesitas publicar por publicar ni estar en todas las plataformas. Necesitas un sistema sostenible conectado con tu conocimiento y tu oferta.',
    P4: 'Tu siguiente avance quizá no consista en trabajar más horas, sino en tomar decisiones sobre el modelo, las prioridades y la forma de organizar el valor que entregas.',
    P5: 'La tecnología debe quitar fricción a un recorrido que ya tiene sentido. Primero se aclara el proceso y luego se eligen las herramientas que lo apoyan.',
  };
  const reflectionByPillar = {
    P1: '¿Qué transformación principal puedes explicar con claridad y convertir en el centro de tu oferta?',
    P2: '¿Qué parte de tu experiencia necesitarían conocer las personas adecuadas para reconocer tu diferencial?',
    P3: '¿Qué conversación importante con tu audiencia podrías liderar si tu contenido tuviera una dirección clara?',
    P4: 'Si tu actividad evolucionara, ¿qué parte de tu forma actual de trabajar dejaría de ser sostenible?',
    P5: '¿Qué proceso concreto te gustaría que funcionara con menos intervención manual?',
  };
  const scoreByPillar = Object.fromEntries((result?.scores || []).map(item => [item.pillar, String(item.score ?? 0)]));
  const evidence = primary ? questions
    .filter(q => ['Q2','Q3','Q4','Q5','Q6','Q7','Q8','Q9','Q11','Q12'].includes(q.id))
    .map(q => ({ question: q, option: q.options.find(o => o.id === answers[q.id]) }))
    .filter(item => item.option && item.option.affinity[primary] >= 4)
    .slice(0, 3) : [];
  const confidenceText = result?.confidence === 'alta'
    ? 'Hay evidencia suficiente y consistente para orientar esta primera lectura.'
    : result?.confidence === 'media'
      ? 'La lectura ofrece una orientación inicial; algunos aspectos deben profundizarse en la conversación.'
      : 'La información disponible todavía es limitada. La sesión permitirá comprender mejor tu contexto antes de confirmar prioridades.';
  return {
    pd_profile: profileByAnswer[answers.Q1] || 'Tu situación profesional necesita una conversación más profunda',
    pd_primary_pillar: primary || '',
    pd_primary_name: primary ? pillarInfo[primary].name : 'Prioridad por confirmar',
    pd_primary_description: primary ? pillarInfo[primary].description : 'Revisaremos tu contexto para identificar el primer foco de trabajo.',
    pd_secondary_name: secondary ? pillarInfo[secondary].name : 'Una segunda prioridad se definirá al profundizar',
    pd_secondary_description: secondary ? pillarInfo[secondary].description : 'Primero conviene confirmar la prioridad principal y el contexto.',
    pd_core_problem: coreProblemByPillar[primary] || 'Con la información disponible todavía no es posible confirmar una prioridad.',
    pd_first_action: firstActionByPillar[primary] || 'Profundizar en tu situación y confirmar el primer paso.',
    pd_reframe: reframeByPillar[primary] || 'Tu resultado es un punto de partida para comprender mejor tu situación y tomar decisiones con criterio.',
    pd_reflection: reflectionByPillar[primary] || '¿Qué necesitas comprender mejor para decidir tu siguiente paso?',
    pd_confidence: String(result?.confidence || 'baja'),
    pd_confidence_explanation: confidenceText,
    pd_score_p1: scoreByPillar.P1 || '0',
    pd_score_p2: scoreByPillar.P2 || '0',
    pd_score_p3: scoreByPillar.P3 || '0',
    pd_score_p4: scoreByPillar.P4 || '0',
    pd_score_p5: scoreByPillar.P5 || '0',
    pd_evidence_1_title: evidence[0]?.question.title || '',
    pd_evidence_1_answer: evidence[0]?.option.label || '',
    pd_evidence_2_title: evidence[1]?.question.title || '',
    pd_evidence_2_answer: evidence[1]?.option.label || '',
    pd_evidence_3_title: evidence[2]?.question.title || '',
    pd_evidence_3_answer: evidence[2]?.option.label || '',
    pd_result_url: '',
  };
}

async function sendPrediagnosticWebhook({ contact, context, result, answers, answerSummary, attribution, assessmentId, resultUrl }) {
  const webhookUrl = 'https://services.leadconnectorhq.com/hooks/RhqYezimtNPKgEtNidin/webhook-trigger/F9lADPkZbk79EAm4T2h7';
  if (!webhookUrl) {
    console.info(`[GHL_WEBHOOK] status=not_configured assessment=${assessmentId}`);
    return { status: 'not_configured' };
  }

  const fullName = String(contact?.name || context?.name || '').trim();
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const normalizedAnswers = Array.isArray(answerSummary) && answerSummary.length
    ? answerSummary.map((item, index) => {
        if (typeof item === 'string') return `${index + 1}. ${item}`;
        return `${index + 1}. ${item?.question || ''}: ${item?.answer || ''}`;
      }).join('\n')
    : buildReadableAnswerSummary(answers).join('\n')

  const completedAt = new Date().toISOString();
  const scoreItems = Array.isArray(result?.scores) ? result.scores : [];
  const scoreByPillar = Object.fromEntries(scoreItems.map(item => [String(item?.pillar || '').toUpperCase(), item?.score ?? '']));
  const resultSummary = normalizedAnswers;
  const contextPayload = {
    audience: context?.audience || '',
    businessModel: context?.businessModel || '',
    clientSituation: context?.clientSituation || '',
    profession: context?.profession || '',
    brand: context?.brand || '',
    role: context?.role || '',
    name: context?.name || '',
    email: context?.email || '',
    expertiseBase: context?.expertiseBase || '',
    serviceExpectation: context?.serviceExpectation || '',
    paymentModel: context?.paymentModel || '',
    outcomeExpectation: context?.outcomeExpectation || '',
    sectorFit: context?.sectorFit || '',
    aiReadiness: context?.aiReadiness || '',
    implementationCommitment: context?.implementationCommitment || '',
    budgetReadiness: context?.budgetReadiness || '',
    visibilityPreference: context?.visibilityPreference || ''
  };
  const resultPayload = {
    primaryPillar: String(result?.primary || ''),
    secondaryPillar: String(result?.secondary || ''),
    confidenceLevel: String(result?.confidence || ''),
    summary: resultSummary,
    scores: {
      P1: scoreByPillar.P1 ?? '',
      P2: scoreByPillar.P2 ?? '',
      P3: scoreByPillar.P3 ?? '',
      P4: scoreByPillar.P4 ?? '',
      P5: scoreByPillar.P5 ?? ''
    },
    directScores: Object.fromEntries(scoreItems.map(item => [String(item?.pillar || '').toUpperCase(), item?.directScore ?? ''])),
    notes: Array.isArray(result?.notes) ? result.notes : [],
    fit: result?.fit && typeof result.fit === 'object' ? result.fit : null,
    answeredWeight: result?.answeredWeight ?? null,
    totalWeight: result?.totalWeight ?? null,
    missingEssentials: Array.isArray(result?.missingEssentials) ? result.missingEssentials : []
  };

  const ghlReadableSummary = [
    normalizedAnswers,
    '',
    'LECTURA ESTRATÉGICA',
    `Prioridad: ${resultPayload.primaryPillar || 'pendiente'}`,
    `Segunda prioridad: ${resultPayload.secondaryPillar || 'pendiente'}`,
    `Confianza: ${resultPayload.confidenceLevel || 'pendiente'}`,
    `Afinidad comparativa: ${scoreItems.map(item => `${item.pillar} ${item.score}`).join(' | ')}`,
    `Afinidad directa: ${scoreItems.map(item => `${item.pillar} ${item.directScore ?? 'N/D'}`).join(' | ')}`,
    (Array.isArray(result?.notes) ? result.notes : []).map(note => `[ ${note.severity || 'nota'} ] ${note.message || ''}`).join('\n'),
    result?.fit ? `REVISIÓN DE ENCAJE: ${result.fit.status || 'pendiente'}\n${(result.fit.alerts || []).map(alert => `${alert.title}: ${alert.detail} Pregunta: ${alert.meetingQuestion}`).join('\n')}\n${(result.fit.pending || []).map(item => `Pendiente: ${item}`).join('\n')}` : ''
  ].filter(Boolean).join('\n');

  const payload = {
    event: 'prediagnostico.completed',
    assessmentId,
    email: String(contact?.email || context?.email || '').trim().toLowerCase(),
    phone: String(contact?.phone || '').trim(),
    firstName: nameParts[0] || 'Contacto',
    lastName: nameParts.slice(1).join(' '),
    fullName,
    primaryPillar: resultPayload.primaryPillar,
    secondaryPillar: resultPayload.secondaryPillar,
    confidence: resultPayload.confidenceLevel,
    scores: JSON.stringify(scoreItems),
    resultUrl,
    bookingUrl: 'https://api.leadgame.co/widget/booking/3ya7YlOOep2NslS9RZ4c',
    answerSummary: ghlReadableSummary,
    diagnosticSummary: [
      `Prioridad: ${resultPayload.primaryPillar || 'pendiente'}`,
      `Segunda prioridad: ${resultPayload.secondaryPillar || 'pendiente'}`,
      `Confianza: ${resultPayload.confidenceLevel || 'pendiente'}`,
      `Afinidad comparativa: ${scoreItems.map(item => `${item.pillar} ${item.score}`).join(' | ')}`,
      `Afinidad directa: ${scoreItems.map(item => `${item.pillar} ${item.directScore ?? 'N/D'}`).join(' | ')}`
    ].join('\n'),
    notesSummary: (Array.isArray(result?.notes) ? result.notes : []).map(note => `[${note.severity || 'nota'}] ${note.message || ''}`).join('\n'),
    fitSummary: result?.fit && typeof result.fit === 'object'
      ? [
          `Estado: ${result.fit.status || 'pendiente'}`,
          ...(Array.isArray(result.fit.alerts) ? result.fit.alerts.map(alert => `${alert.level || 'info'} · ${alert.title || ''}: ${alert.detail || ''} Pregunta: ${alert.meetingQuestion || ''}`) : []),
          ...(Array.isArray(result.fit.pending) ? result.fit.pending.map(item => `Pendiente: ${item}`) : [])
        ].join('\n')
      : '',
    context: contextPayload,
    result: resultPayload,
    submittedAt: completedAt,
    completedAt,
    source: String(attribution?.source || 'directo'),
    medium: String(attribution?.medium || ''),
    campaign: String(attribution?.campaign || ''),
    content: String(attribution?.content || ''),
    term: String(attribution?.term || ''),
    referrer: String(attribution?.referrer || ''),
    landingPage: String(attribution?.landingPage || ''),
    gclid: String(attribution?.gclid || ''),
    fbclid: String(attribution?.fbclid || ''),
    ...buildEmailPresentation(result, answers),
    ...buildDiagnosticDashboard(result, answers),
    pd_result_url: resultUrl
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      console.error(`[GHL_WEBHOOK] status=failed assessment=${assessmentId} http=${response.status}`);
      return { status: 'failed', httpStatus: response.status };
    }
    console.info(`[GHL_WEBHOOK] status=sent assessment=${assessmentId} http=${response.status}`);
    return { status: 'sent', httpStatus: response.status };
  } catch (error) {
    console.error(`[GHL_WEBHOOK] status=error assessment=${assessmentId} error_type=${error?.name || 'Error'}`);
    return { status: 'failed' };
  }
}

app.post('/api/assessments', async (req, res) => {
  const { contact, answers, answerSummary, result, context, attribution } = req.body || {};
  const normalizedContext = {
    ...(context || {}),
    clientSituation: ({ 'Aún no tengo clientes de pago': 'none', 'Clientes esporádicos o irregulares': 'irregular', 'Clientes de manera recurrente': 'recurring', 'Tengo demanda, pero mi capacidad es limitada': 'demand_limited', 'Estoy en transición o redefiniendo mi actividad': 'transition' })[context?.clientSituation] || context?.clientSituation,
    businessModel: context?.businessModel === 'Aún no comercializo una oferta' ? 'none' : context?.businessModel,
  };
  const trustedResult = answers && typeof answers === 'object'
    ? calculateResult(questions, answers, normalizedContext)
    : null;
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
  if (Object.keys(answers).length !== 14) {
    return res.status(400).json({ error: 'All 14 questionnaire answers are required.' });
  }
  const invalidAnswer = questions.some(question => !question.options.some(option => option.id === answers[question.id]));
  if (invalidAnswer) return res.status(400).json({ error: 'One or more questionnaire answers are invalid.' });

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
        JSON.stringify(trustedResult),
        JSON.stringify({ ...(context || {}), attribution: attribution || {} })
      ]
    );
    console.info(`[ASSESSMENT] stage=database_save_succeeded assessment=${assessmentId}`);
    console.info(`[CRM_SYNC] stage=direct_sync_disabled assessment=${assessmentId} reason=workflow_webhook_is_single_ghl_entrypoint`);

    const resultUrl = String(process.env.APP_URL || 'https://app.soypatricialoaiza.com').replace(/\/$/, '') + '/resultado/' + assessmentId;
    const ghlWebhook = await sendPrediagnosticWebhook({
      contact, context, result: trustedResult, answers, answerSummary, attribution, assessmentId, resultUrl
    });
    console.info(`[GHL_WEBHOOK] stage=completed assessment=${assessmentId} status=${ghlWebhook.status}`);

    res.status(201).json({
      id: assessmentId,
      resultUrl,
      crmSync: 'workflow_only',
      ghlWebhook: ghlWebhook.status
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


app.options('/api/appointment-confirmation', (req, res) => {
  res.set('Access-Control-Allow-Origin', 'https://agenda.soypatricialoaiza.com');
  res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Accept');
  return res.sendStatus(204);
});

app.get('/api/appointment-confirmation', async (req, res) => {
  res.set('Access-Control-Allow-Origin', 'https://agenda.soypatricialoaiza.com');
  res.set('Vary', 'Origin');
  const assessmentId = String(req.query.assessmentId || '');
  if (!/^[0-9a-f-]{36}$/i.test(assessmentId)) {
    return res.status(400).json({ error: 'Invalid assessment reference.' });
  }

  const token = process.env.GHL_PRIVATE_INTEGRATION_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!token || !locationId) {
    console.error('[APPOINTMENT_CONFIRMATION] status=not_configured');
    return res.status(503).json({ error: 'Appointment details are temporarily unavailable.' });
  }

  try {
    const db = await getPool();
    const [rows] = await db.execute(
      'SELECT email FROM assessments WHERE id = ? LIMIT 1',
      [assessmentId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Assessment not found.' });

    const headers = {
      Authorization: `Bearer ${token}`,
      Version: '2021-07-28',
      Accept: 'application/json'
    };
    const lookupUrl = new URL('https://services.leadconnectorhq.com/contacts/lookup');
    lookupUrl.searchParams.set('email', String(rows[0].email).trim().toLowerCase());
    lookupUrl.searchParams.set('locationId', locationId);
    const lookupResponse = await fetch(lookupUrl, {
      headers: { ...headers, Version: 'v3' },
      signal: AbortSignal.timeout(10000)
    });
    if (!lookupResponse.ok) {
      console.error(`[APPOINTMENT_CONFIRMATION] stage=contact_lookup_failed http=${lookupResponse.status}`);
      return res.status(502).json({ error: 'Appointment details are temporarily unavailable.' });
    }
    const lookup = await lookupResponse.json();
    const contacts = Array.isArray(lookup.contacts) ? lookup.contacts : [];
    const contact = contacts.find(item => item.locationId === locationId) || contacts[0];
    if (!contact?.id) return res.status(404).json({ error: 'No matching contact found.' });

    const appointmentsUrl = new URL(`https://services.leadconnectorhq.com/contacts/${encodeURIComponent(contact.id)}/appointments`);
    const appointmentsResponse = await fetch(appointmentsUrl, { headers, signal: AbortSignal.timeout(10000) });
    if (!appointmentsResponse.ok) {
      console.error(`[APPOINTMENT_CONFIRMATION] stage=appointments_failed http=${appointmentsResponse.status}`);
      return res.status(502).json({ error: 'Appointment details are temporarily unavailable.' });
    }
    const appointmentData = await appointmentsResponse.json();
    const events = Array.isArray(appointmentData.events) ? appointmentData.events : [];
    const confirmed = events
      .filter(event => !event.deleted && String(event.appointmentStatus || event.appoinmentStatus || event.status || '').toLowerCase() === 'confirmed')
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
    const appointment = confirmed[0];
    if (!appointment) return res.status(404).json({ error: 'No confirmed appointment found.' });

    const start = new Date(String(appointment.startTime).replace(' ', 'T') + (String(appointment.startTime).endsWith('Z') ? '' : '-05:00'));
    const end = new Date(String(appointment.endTime).replace(' ', 'T') + (String(appointment.endTime).endsWith('Z') ? '' : '-05:00'));
    const formatterDate = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const formatterTime = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true });
    const meetingUrl = /^https:\/\//i.test(String(appointment.address || '')) ? String(appointment.address) : '';

    res.set('Cache-Control', 'no-store');
    return res.json({
      firstName: String(contact.firstName || '').trim(),
      date: formatterDate.format(start),
      time: `${formatterTime.format(start)} – ${formatterTime.format(end)}`,
      timezone: 'Hora de Colombia',
      meetingUrl,
      startDateTime: start.toISOString(),
      endDateTime: end.toISOString(),
      eventTitle: String(appointment.title || 'Sesión de Diagnóstico | Patricia Loaiza'),
      durationMinutes: Math.max(0, Math.round((end - start) / 60000))
    });
  } catch (error) {
    console.error(`[APPOINTMENT_CONFIRMATION] status=error type=${error?.name || 'Error'}`);
    return res.status(503).json({ error: 'Appointment details are temporarily unavailable.' });
  }
});

app.use('/scripts', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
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
