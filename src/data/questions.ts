import type { PillarId, Question } from '../types'

const all = (n: number) => ({ P1: n, P2: n, P3: n, P4: n, P5: n })
const a = (id: string, label: string, affinity: Record<PillarId, number>, description?: string) => ({ id, label, affinity, description })

// Afinidades iniciales de trabajo. Deben validarse con casos reales antes de uso comercial.
export const questions: Question[] = [
  {
    id: 'Q1', number: 1, dimension: 'orientation', weight: 3, required: true,
    title: '¿En qué momento de tu recorrido profesional estás hoy?',
    prompt: 'Queremos comprender el punto desde el que estás construyendo tu siguiente etapa.',
    options: [
      a('experience', 'Tengo experiencia, pero todavía no he convertido todo lo que sé en una oferta clara.', {P1:4,P2:2,P3:1,P4:0,P5:0}),
      a('time', 'Ya presto servicios, pero mis ingresos dependen mucho de mi tiempo y de mi intervención.', {P1:2,P2:1,P3:1,P4:4,P5:2}),
      a('consolidated', 'Tengo una actividad profesional consolidada y quiero evolucionarla hacia un modelo más estructurado.', {P1:1,P2:1,P3:2,P4:5,P5:3}),
      a('transition', 'Estoy en transición o explorando una nueva dirección profesional.', {P1:3,P2:2,P3:1,P4:0,P5:0}),
      a('other', 'Estoy en otra situación que no encaja exactamente con estas opciones.', all(1)),
    ],
  },
  {
    id: 'Q2', number: 2, dimension: 'evidence', weight: 16, required: true,
    title: '¿Qué tan clara está hoy tu oferta profesional?',
    prompt: 'Piensa en lo fácil que te resulta explicar qué resuelves, para quién y cómo una persona puede contratarte.',
    options: [
      a('undefined', 'Tengo conocimientos e ideas, pero aún no una oferta concreta.', {P1:5,P2:1,P3:0,P4:0,P5:0}),
      a('scattered', 'Tengo varias ideas o servicios, pero me cuesta organizarlos en una propuesta clara.', {P1:5,P2:1,P3:1,P4:1,P5:0}),
      a('defined', 'Tengo una oferta definida, aunque todavía necesito validarla o afinarla.', {P1:3,P2:1,P3:2,P4:1,P5:1}),
      a('validated', 'Tengo una oferta estructurada y validada por clientes reales.', {P1:0,P2:2,P3:3,P4:4,P5:3}),
    ],
  },
  {
    id: 'Q3', number: 3, dimension: 'evidence', weight: 8, required: true,
    title: '¿Qué sucede cuando comunicas tus honorarios y el valor de tu trabajo?',
    prompt: 'Nos interesa conocer cómo se entiende tu diferencial al presentar tu propuesta.',
    options: [
      a('price', 'Me cuesta decir mi precio; suelo dudar, justificarlo o hacer descuentos.', {P1:5,P2:2,P3:0,P4:0,P5:0}),
      a('long', 'Necesito explicar demasiado para que la persona comprenda lo que incluye mi servicio.', {P1:4,P2:2,P3:1,P4:1,P5:0}),
      a('different', 'Mis clientes no siempre perciben qué me hace diferente de otras opciones.', {P1:2,P2:5,P3:1,P4:1,P5:0}),
      a('secure', 'Comunico mis honorarios con seguridad y mis clientes comprenden el valor de la propuesta.', {P1:0,P2:1,P3:2,P4:3,P5:2}),
    ],
  },
  {
    id: 'Q4', number: 4, dimension: 'evidence', weight: 10, required: true,
    title: 'En los últimos seis meses, ¿cuántas personas han pagado por tus servicios o productos?',
    prompt: 'No buscamos calificar tu trayectoria; esta información nos ayuda a entender el nivel de validación actual.',
    options: [
      a('none', 'Ninguna todavía.', {P1:5,P2:1,P3:0,P4:0,P5:0}),
      a('few', 'Entre 1 y 2 personas.', {P1:4,P2:1,P3:1,P4:0,P5:0}),
      a('some', 'Entre 3 y 9 personas.', {P1:2,P2:2,P3:3,P4:2,P5:1}),
      a('many', '10 personas o más.', {P1:0,P2:2,P3:3,P4:5,P5:3}),
      a('transition', 'No tengo una oferta principal o estoy en una transición profesional.', {P1:4,P2:2,P3:0,P4:0,P5:0}),
    ],
  },
  {
    id: 'Q5', number: 5, dimension: 'perception', weight: 9, required: true,
    title: 'Cuando alguien que no te conoce descubre tu perfil profesional, ¿qué logra entender?',
    prompt: 'Piensa en la primera impresión que transmites en tus canales digitales.',
    options: [
      a('unclear', 'No queda claro qué hago, a quién ayudo o qué experiencia tengo.', {P1:2,P2:5,P3:1,P4:0,P5:0}),
      a('private', 'Mi reputación está principalmente en mi círculo cercano o por recomendaciones.', {P1:1,P2:5,P3:1,P4:1,P5:0}),
      a('visible', 'Se entiende lo que hago, pero todavía no se reconoce claramente mi diferencial.', {P1:1,P2:4,P3:2,P4:1,P5:0}),
      a('authority', 'Mi posicionamiento es claro y mi experiencia es reconocible públicamente.', {P1:0,P2:0,P3:2,P4:3,P5:2}),
    ],
  },
  {
    id: 'Q6', number: 6, dimension: 'perception', weight: 7, required: true,
    title: '¿Cómo está funcionando hoy tu comunicación en internet?',
    prompt: 'Considera tanto la organización de tus contenidos como las oportunidades que generan.',
    options: [
      a('rare', 'Casi no publico o no sé cómo organizar lo que quiero compartir.', {P1:1,P2:2,P3:5,P4:0,P5:0}),
      a('occasional', 'Publico de vez en cuando, sin una planificación constante.', {P1:0,P2:2,P3:5,P4:0,P5:0}),
      a('no_leads', 'Publico con cierta frecuencia, pero no atraigo conversaciones con las personas adecuadas.', {P1:1,P2:2,P3:5,P4:1,P5:1}),
      a('system', 'Tengo un sistema que genera conversaciones y oportunidades de forma consistente.', {P1:0,P2:1,P3:0,P4:3,P5:3}),
    ],
  },
  {
    id: 'Q7', number: 7, dimension: 'evidence', weight: 10, required: true,
    title: 'Si mañana aumentaran tus consultas o clientes, ¿qué ocurriría?',
    prompt: 'Esta pregunta nos ayuda a identificar qué tan preparado está tu modelo para crecer.',
    options: [
      a('not_defined', 'Mi oferta o mi proceso de atención todavía no están suficientemente definidos.', {P1:5,P2:0,P3:0,P4:0,P5:0}),
      a('overload', 'Me sobrecargaría porque casi todo depende de mis horas y de mi intervención.', {P1:1,P2:0,P3:0,P4:5,P5:1}),
      a('tools', 'Mis herramientas y procesos actuales no soportarían bien ese crecimiento.', {P1:0,P2:0,P3:1,P4:2,P5:5}),
      a('ready', 'Tengo capacidad y procesos suficientes para atender un aumento de demanda.', {P1:0,P2:1,P3:2,P4:2,P5:2}),
    ],
  },
  {
    id: 'Q8', number: 8, dimension: 'evidence', weight: 8, required: true,
    title: '¿Cuánto de tu experiencia ya has convertido en recursos que puedan reutilizarse?',
    prompt: 'Por ejemplo: métodos, guías, protocolos, herramientas, materiales o productos.',
    options: [
      a('head', 'La mayor parte de mi conocimiento sigue estando en mi cabeza.', {P1:1,P2:0,P3:0,P4:4,P5:1}),
      a('scattered', 'Tengo materiales, pero están dispersos y no forman un método organizado.', {P1:2,P2:0,P3:1,P4:4,P5:1}),
      a('method', 'Tengo un método organizado, aunque todavía depende mucho de mi intervención.', {P1:0,P2:1,P3:1,P4:5,P5:2}),
      a('assets', 'Tengo activos estructurados que puedo reutilizar, enseñar o comercializar.', {P1:0,P2:1,P3:2,P4:1,P5:3}),
    ],
  },
  {
    id: 'Q9', number: 9, dimension: 'evidence', weight: 8, required: true,
    title: '¿Qué tan fácil sería explicar tus procesos a otra persona o documentarlos para una herramienta de IA?',
    prompt: 'Piensa si alguien podría comprender cómo trabajas sin depender de que estés presente en cada paso.',
    options: [
      a('tacit', 'Gran parte de lo que hago depende de mi experiencia y no está documentado.', {P1:1,P2:0,P3:0,P4:5,P5:1}),
      a('teach', 'Tengo algunos documentos, pero necesito explicar personalmente cómo utilizarlos.', {P1:0,P2:0,P3:1,P4:5,P5:2}),
      a('organized', 'Mis procesos están organizados y otra persona puede seguir buena parte de ellos.', {P1:0,P2:0,P3:1,P4:3,P5:3}),
      a('transferable', 'Tengo procedimientos documentados y transferibles.', {P1:0,P2:0,P3:1,P4:1,P5:4}),
    ],
  },
  {
    id: 'Q10', number: 10, dimension: 'orientation', weight: 4, required: true,
    title: '¿Qué te gustaría resolver primero?',
    prompt: 'Esta es tu prioridad declarada. La contrastaremos con el resto de tus respuestas.',
    options: [
      a('p1', 'Definir o estructurar mi modelo de negocio y mi oferta.', {P1:5,P2:0,P3:0,P4:0,P5:0}),
      a('p2', 'Fortalecer mi marca personal y mi autoridad profesional.', {P1:0,P2:5,P3:0,P4:0,P5:0}),
      a('p3', 'Organizar un sistema de contenido que atraiga oportunidades.', {P1:0,P2:0,P3:5,P4:0,P5:0}),
      a('p4', 'Tomar decisiones estratégicas para evolucionar mi negocio.', {P1:0,P2:0,P3:0,P4:5,P5:0}),
      a('p5', 'Implementar mi ecosistema digital y sus automatizaciones.', {P1:0,P2:0,P3:0,P4:0,P5:5}),
    ],
  },
  {
    id: 'Q11', number: 11, dimension: 'perception', weight: 5, required: true,
    title: 'Si recibieras muchas más consultas, ¿qué te preocuparía más?',
    prompt: 'Imagina que tu visibilidad y demanda aumentan durante los próximos meses.',
    options: [
      a('offer', 'No tener una oferta suficientemente clara para responder.', {P1:5,P2:0,P3:0,P4:0,P5:0}),
      a('authority', 'No transmitir suficiente autoridad o diferenciación.', {P1:0,P2:5,P3:0,P4:0,P5:0}),
      a('communication', 'No contar con comunicación y seguimiento organizados.', {P1:0,P2:1,P3:5,P4:0,P5:1}),
      a('capacity', 'No tener tiempo ni capacidad para atender a todos.', {P1:0,P2:0,P3:0,P4:5,P5:1}),
      a('infrastructure', 'No disponer de infraestructura digital para gestionar el proceso.', {P1:0,P2:0,P3:1,P4:1,P5:5}),
      a('priorities', 'No saber qué organizar o priorizar primero.', {P1:3,P2:1,P3:1,P4:3,P5:1}),
    ],
  },
  {
    id: 'Q12', number: 12, dimension: 'perception', weight: 4, required: true,
    title: '¿Qué sientes que hoy dificulta más convertir tu experiencia en una actividad visible, estructurada y rentable?',
    prompt: 'Selecciona el freno que más se acerca a tu situación actual.',
    options: [
      a('ideas', 'Tengo muchas ideas y me cuesta decidir por dónde empezar.', {P1:5,P2:0,P3:0,P4:1,P5:0}),
      a('value', 'Me cuesta comunicar el valor de lo que hago.', {P1:3,P2:4,P3:0,P4:0,P5:0}),
      a('visibility', 'Me cuesta mostrarme y hacer visible mi experiencia.', {P1:0,P2:5,P3:2,P4:0,P5:0}),
      a('consistency', 'Me falta constancia y dirección para comunicar.', {P1:0,P2:1,P3:5,P4:0,P5:0}),
      a('time', 'Mi actividad depende demasiado de mi tiempo y energía.', {P1:0,P2:0,P3:0,P4:5,P5:1}),
      a('systems', 'Me faltan sistemas y herramientas para organizar y gestionar.', {P1:0,P2:0,P3:1,P4:2,P5:5}),
      a('unknown', 'No logro identificar con claridad cuál es mi principal freno.', {P1:2,P2:1,P3:1,P4:1,P5:1}),
    ],
  },
  {
    id: 'Q13', number: 13, dimension: 'orientation', weight: 3, required: true,
    title: '¿En qué has invertido antes tiempo, dinero o energía sin conseguir el avance que esperabas?',
    prompt: 'Queremos evitar recomendarte repetir esfuerzos que no han respondido a tu necesidad.',
    options: [
      a('training', 'Formaciones o cursos que no logré convertir en una estrategia aplicada.', {P1:3,P2:1,P3:1,P4:2,P5:0}),
      a('social', 'Redes sociales o publicidad sin una dirección clara.', {P1:2,P2:1,P3:4,P4:0,P5:1}),
      a('design', 'Diseño de marca, páginas web o materiales que no se conectaron con una estrategia.', {P1:2,P2:2,P3:1,P4:0,P5:4}),
      a('tools', 'Herramientas o automatizaciones que no terminé de implementar.', {P1:0,P2:0,P3:1,P4:1,P5:5}),
      a('clients', 'Conseguir clientes y terminar con más trabajo, pero sin más capacidad.', {P1:1,P2:0,P3:0,P4:5,P5:1}),
      a('direction', 'Varias alternativas, pero ninguna estrategia que las conectara.', {P1:5,P2:1,P3:1,P4:2,P5:1}),
      a('none', 'No he hecho inversiones de ese tipo o no identifico una experiencia así.', all(1)),
    ],
  },
  {
    id: 'Q14', number: 14, dimension: 'orientation', weight: 5, required: true,
    title: '¿Qué transformación tendría mayor impacto para ti en los próximos meses?',
    prompt: 'Elige el avance que más te importa conseguir en esta etapa.',
    options: [
      a('business', 'Tener un modelo de negocio y una oferta claros, estructurados y sostenibles.', {P1:5,P2:0,P3:0,P4:0,P5:0}),
      a('brand', 'Ser reconocido por mi experiencia y diferenciarme con una marca de autoridad.', {P1:0,P2:5,P3:0,P4:0,P5:0}),
      a('content', 'Contar con un sistema de contenido que conecte mi conocimiento con oportunidades.', {P1:0,P2:0,P3:5,P4:0,P5:0}),
      a('evolution', 'Evolucionar mi negocio con decisiones estratégicas y una ruta priorizada.', {P1:0,P2:0,P3:0,P4:5,P5:0}),
      a('ecosystem', 'Tener implementado un ecosistema digital que conecte mis procesos.', {P1:0,P2:0,P3:0,P4:0,P5:5}),
      a('clarity', 'Comprender qué necesito realmente y cuál debería ser mi primer paso.', {P1:2,P2:2,P3:2,P4:2,P5:2}),
    ],
  },
]