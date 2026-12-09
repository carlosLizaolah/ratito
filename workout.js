// Lógica pura (sin DOM): generación de rutinas y estadísticas.
// Se usa en el navegador y en las pruebas de Node.

const LEVELS = {
  1: { label: 'Principiante', work: 30, rest: 30 },
  2: { label: 'Intermedio', work: 40, rest: 20 },
  3: { label: 'Avanzado', work: 45, rest: 15 },
};

const FOCUS = {
  total: 'Cuerpo completo',
  piernas: 'Piernas',
  superior: 'Tren superior',
  core: 'Abdomen',
  cardio: 'Cardio',
};

const MOBILITY_SEC = 30; // duración de cada ejercicio de calentamiento/estiramiento
const READY_SEC = 5;     // cuenta regresiva inicial
const MAX_CIRCUIT = 6;   // ejercicios distintos por circuito

function shuffle(arr, rand = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Elige ejercicios para el circuito, relajando filtros si no hay suficientes.
function pickPool(catalog, { level, focus, quiet, kids }) {
  const main = catalog.filter((e) => e.cat !== 'movilidad' && e.level <= level);
  const inFocus = (e) => focus === 'total' || e.cat === focus;
  const attempts = [
    (e) => inFocus(e) && (!quiet || e.quiet) && (!kids || e.kids),
    (e) => inFocus(e) && (!quiet || e.quiet), // si hay pocos, se suelta "con niños"
  ];
  let pool = [];
  for (const f of attempts) {
    pool = main.filter(f);
    if (pool.length >= 4) return pool;
  }
  // Completar con otras categorías respetando el modo silencioso (nunca se rompe).
  const extra = main.filter((e) => !pool.includes(e) && (!quiet || e.quiet));
  return pool.concat(extra.slice(0, Math.max(0, 4 - pool.length)));
}

// Para cuerpo completo alterna categorías (piernas → superior → core → cardio…).
function buildCircuit(pool, focus, size, rand) {
  if (focus !== 'total') return shuffle(pool, rand).slice(0, size);
  const byCat = {};
  for (const e of shuffle(pool, rand)) (byCat[e.cat] ||= []).push(e);
  const cats = shuffle(Object.keys(byCat), rand);
  const out = [];
  while (out.length < size && cats.some((c) => byCat[c].length)) {
    for (const c of cats) {
      if (out.length < size && byCat[c].length) out.push(byCat[c].shift());
    }
  }
  return out;
}

function buildWorkout(catalog, opts, rand = Math.random) {
  const { minutes, level, focus = 'total', quiet = false, kids = false } = opts;
  const lv = LEVELS[level];
  const mobilityCount = minutes >= 10 ? 2 : 1;

  const warm = shuffle(catalog.filter((e) => e.phase === 'warm' && (!kids || e.kids)), rand).slice(0, mobilityCount);
  const cool = shuffle(catalog.filter((e) => e.phase === 'cool' && (!kids || e.kids)), rand).slice(0, mobilityCount);

  // Bloque principal: N series de trabajo con descanso entre ellas (no después de la última).
  const mainSec = minutes * 60 - mobilityCount * 2 * MOBILITY_SEC;
  const slots = Math.max(3, Math.floor((mainSec + lv.rest) / (lv.work + lv.rest)));

  const pool = pickPool(catalog, { level, focus, quiet, kids });
  const circuit = buildCircuit(pool, focus, Math.min(MAX_CIRCUIT, slots), rand);

  const steps = [{ kind: 'ready', dur: READY_SEC, next: warm[0] || circuit[0] }];
  warm.forEach((ex, i) => steps.push({ kind: 'warmup', ex, dur: MOBILITY_SEC, next: warm[i + 1] || circuit[0] }));
  for (let i = 0; i < slots; i++) {
    const ex = circuit[i % circuit.length];
    const isLast = i === slots - 1;
    steps.push({ kind: 'work', ex, dur: lv.work, round: Math.floor(i / circuit.length) + 1, next: isLast ? cool[0] : circuit[(i + 1) % circuit.length] });
    if (!isLast) steps.push({ kind: 'rest', dur: lv.rest, next: circuit[(i + 1) % circuit.length] });
  }
  cool.forEach((ex, i) => steps.push({ kind: 'cooldown', ex, dur: MOBILITY_SEC, next: cool[i + 1] }));

  const totalSec = steps.filter((s) => s.kind !== 'ready').reduce((t, s) => t + s.dur, 0);
  return {
    opts: { minutes, level, focus, quiet, kids },
    steps,
    warm,
    circuit,
    cool,
    rounds: Math.ceil(slots / circuit.length),
    workSets: slots,
    totalSec,
  };
}

// ── Estadísticas ────────────────────────────────────────────────

function dayKey(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

// Días consecutivos con al menos una sesión, contando hasta hoy (o ayer, si hoy aún no entrenas).
function streak(history, now = new Date()) {
  const days = new Set(history.map((h) => dayKey(h.date)));
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

// Sesiones desde el lunes de esta semana.
function sessionsThisWeek(history, now = new Date()) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return history.filter((h) => new Date(h.date) >= monday).length;
}

function totalMinutes(history) {
  return history.reduce((t, h) => t + (h.minutes || 0), 0);
}

// ── Progresión estilo videojuego ────────────────────────────────

const XP_MULT = { 1: 1, 2: 1.25, 3: 1.5 };
const COMPLETION_BONUS = 25;

// 10 XP por minuto (más con mayor dificultad) + bono por terminar la rutina.
function xpForSession({ minutes = 0, level = 1, completed = false }) {
  return Math.round(minutes * 10 * (XP_MULT[level] || 1)) + (completed ? COMPLETION_BONUS : 0);
}

function totalXp(history) {
  return history.reduce((t, h) => t + xpForSession(h), 0);
}

// XP acumulada necesaria para llegar al nivel n: 0, 100, 300, 600, 1000…
function levelThreshold(n) {
  return 50 * n * (n - 1);
}

function playerLevel(xp) {
  let level = 1;
  while (xp >= levelThreshold(level + 1)) level++;
  const base = levelThreshold(level);
  return { level, xpInto: xp - base, xpNeeded: levelThreshold(level + 1) - base };
}

const TITLES = [
  [1, 'Novato del sillón'],
  [3, 'Guerrero de la sala'],
  [5, 'Héroe del pasillo'],
  [8, 'Leyenda del hogar'],
  [12, 'Titán doméstico'],
];

function playerTitle(level) {
  return TITLES.filter(([min]) => level >= min).at(-1)[1];
}

if (typeof module !== 'undefined') {
  module.exports = {
    LEVELS, FOCUS, READY_SEC, buildWorkout, pickPool, streak, sessionsThisWeek, totalMinutes, dayKey,
    xpForSession, totalXp, levelThreshold, playerLevel, playerTitle,
  };
}
