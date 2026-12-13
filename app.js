'use strict';

// ── Estado persistente ──────────────────────────────────────────
const STORE_KEY = 'ratito-v1';
const DEFAULTS = {
  settings: { minutes: 10, level: 1, focus: 'total', quiet: false, kids: false, voice: true, weeklyGoal: 3 },
  history: [],
};

const store = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s) return { history: s.history || [], settings: { ...DEFAULTS.settings, ...s.settings } };
  } catch { /* datos corruptos: se empieza de cero */ }
  return structuredClone(DEFAULTS);
})();
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(store));

const $ = (sel) => document.querySelector(sel);

const CHIP_OPTIONS = {
  minutes: [[5, '5 min'], [10, '10 min'], [15, '15 min'], [20, '20 min']],
  level: Object.entries(LEVELS).map(([k, v]) => [Number(k), `${'★'.repeat(k)} ${v.label}`]),
  focus: Object.entries(FOCUS),
  weeklyGoal: [[2, '2 días'], [3, '3 días'], [4, '4 días'], [5, '5 días']],
};

const KIND_LABEL = { ready: '¿Listo?', warmup: 'Calentamiento', work: '¡Acción!', rest: 'Recuperando HP', cooldown: 'Enfriamiento' };

// ── Navegación ──────────────────────────────────────────────────
function show(view) {
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== `view-${view}`; });
  window.scrollTo(0, 0);
  if (view === 'home') renderHome();
}
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) show(go.dataset.go);
});

// ── Inicio ──────────────────────────────────────────────────────
function renderChips() {
  document.querySelectorAll('.chips[data-key]').forEach((box) => {
    const key = box.dataset.key;
    box.replaceChildren(...CHIP_OPTIONS[key].map(([value, label]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(store.settings[key] === value));
      b.addEventListener('click', () => {
        store.settings[key] = value;
        save();
        renderChips();
        renderHome();
      });
      return b;
    }));
  });
  document.querySelectorAll('.toggle input[data-key]').forEach((input) => {
    input.checked = !!store.settings[input.dataset.key];
    input.onchange = () => { store.settings[input.dataset.key] = input.checked; save(); };
  });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días. ¿Una partida antes de que despierten todos?';
  if (h < 19) return 'Buenas tardes. Unos minutos también suman XP.';
  return 'Buenas noches. Ya se durmieron… es tu turno.';
}

function renderXp(fillSel, textSel, xp) {
  const p = playerLevel(xp);
  $(fillSel).style.width = `${(p.xpInto / p.xpNeeded) * 100}%`;
  $(textSel).textContent = `${p.xpInto} / ${p.xpNeeded} XP para el nivel ${p.level + 1}`;
  return p;
}

function renderHome() {
  const { history, settings } = store;
  const week = sessionsThisWeek(history);
  $('#greeting').textContent = greeting();
  const p = renderXp('#xp-fill', '#xp-text', totalXp(history));
  $('#player-level').textContent = p.level;
  $('#player-title').textContent = playerTitle(p.level);
  $('#stat-streak').textContent = streak(history);
  $('#stat-week').textContent = `${week}/${settings.weeklyGoal}`;
  $('#stat-total').textContent = totalMinutes(history);

  const list = $('#history-list');
  const fmt = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
  list.replaceChildren(...history.slice(-10).reverse().map((h) => {
    const li = document.createElement('li');
    const tags = [FOCUS[h.focus], LEVELS[h.level]?.label, h.kids ? 'con niños 👧' : null].filter(Boolean).join(' · ');
    li.innerHTML = '<span class="h-date"></span><span class="h-min"></span><small></small>';
    li.querySelector('.h-date').textContent = fmt.format(new Date(h.date));
    li.querySelector('.h-min').textContent = `+${xpForSession(h)} XP · ${h.minutes} min${h.completed ? '' : ' (parcial)'}`;
    li.querySelector('small').textContent = tags;
    return li;
  }));
  $('#history-empty').hidden = history.length > 0;
}

// ── Vista previa ────────────────────────────────────────────────
let workout = null;

function makeWorkout() {
  workout = buildWorkout(EXERCISES, store.settings);
  renderPreview();
  show('preview');
}

function renderPreview() {
  const { opts, warm, circuit, cool, rounds, totalSec } = workout;
  const lv = LEVELS[opts.level];
  $('#preview-title').textContent = `${FOCUS[opts.focus]} · ${Math.round(totalSec / 60)} min`;
  const extras = [opts.quiet && '🤫 sigilo', opts.kids && '👧 cooperativo'].filter(Boolean);
  const reward = xpForSession({ minutes: Math.round(totalSec / 60), level: opts.level, completed: true });
  $('#preview-reward').textContent = `🪙 Recompensa: +${reward} XP`;
  $('#preview-meta').textContent =
    `${lv.label}: ${lv.work}s de ejercicio / ${lv.rest}s de descanso. ${rounds} ${rounds === 1 ? 'vuelta' : 'vueltas'} al circuito.` +
    (extras.length ? ` ${extras.join(' · ')}` : '');

  const block = (title, items, sub) => {
    const wrap = document.createElement('div');
    wrap.className = 'block';
    const h = document.createElement('h3');
    h.textContent = title;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; h.append(' ', s); }
    const ol = document.createElement('ol');
    for (const ex of items) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="e"></span><div><b></b><p></p></div>';
      li.querySelector('.e').append(ExerciseAnim.create(ex.id, `Cómo hacer: ${ex.name}`) || ex.emoji);
      li.querySelector('b').textContent = ex.name;
      li.querySelector('p').textContent = opts.kids && ex.kidTip ? `${ex.tip} 👧 ${ex.kidTip}` : ex.tip;
      ol.append(li);
    }
    wrap.append(h, ol);
    return wrap;
  };
  $('#preview-blocks').replaceChildren(
    block('Fase 1 · Calentamiento', warm),
    block('Fase 2 · Circuito', circuit, `× ${rounds}`),
    block('Fase 3 · Enfriamiento', cool),
  );
}

// ── Audio, voz y pantalla encendida ─────────────────────────────
let audioCtx = null;
// Sonidos de 8 bits (onda cuadrada).
function beep(freq = 880, ms = 120, delay = 0) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + ms / 1000);
}
function jingle(notes) {
  notes.forEach(([freq, ms], i) => beep(freq, ms, i * 0.11));
}
const VICTORY = [[523, 100], [659, 100], [784, 100], [1047, 300]];
const LEVEL_UP = [[784, 90], [988, 90], [1175, 90], [1568, 90], [1175, 90], [1568, 350]];

let spanishVoice = null;
function pickVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  spanishVoice = voices.find((v) => v.lang === 'es-MX') || voices.find((v) => v.lang.startsWith('es')) || null;
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}
function speak(text) {
  if (!store.settings.voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = spanishVoice?.lang || 'es-MX';
  if (spanishVoice) u.voice = spanishVoice;
  u.rate = 1.05;
  speechSynthesis.speak(u);
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
    }
  } catch { /* no soportado o denegado: no es crítico */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session && !session.paused) keepAwake(true);
});

// ── Sesión ──────────────────────────────────────────────────────
const RING_C = 2 * Math.PI * 54;
let session = null;
let ticker = null;

function startSession() {
  audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  audioCtx.resume?.();
  session = { idx: 0, endAt: 0, remaining: 0, paused: false, activeMs: 0, lastTick: performance.now(), workDone: 0 };
  keepAwake(true);
  show('session');
  enterStep(0);
  clearInterval(ticker);
  ticker = setInterval(tick, 200);
}

function enterStep(i) {
  const steps = workout.steps;
  if (i >= steps.length) return finish(true);
  const st = steps[i];
  session.idx = i;
  session.endAt = performance.now() + st.dur * 1000;
  session.lastSec = null;
  session.switched = false;
  if (st.kind === 'work') session.workDone = Math.max(session.workDone, countWorkUntil(i));
  renderStep();
  announce(st);
}

function countWorkUntil(i) {
  return workout.steps.slice(0, i + 1).filter((s) => s.kind === 'work').length;
}

function announce(st) {
  const name = st.ex?.name;
  const nextName = st.next?.name;
  switch (st.kind) {
    case 'ready': return speak(`Prepárate. Empezamos con ${nextName}.`);
    case 'warmup': return speak(`Calentamiento: ${name}.`);
    case 'work': return speak(`${name}. ¡Vamos!`);
    case 'rest': return speak(`Descansa. Sigue: ${nextName}.`);
    case 'cooldown': return speak(`Estiramiento: ${name}. Respira profundo.`);
  }
}

function renderStep() {
  const steps = workout.steps;
  const st = steps[session.idx];
  const showEx = st.kind === 'rest' || st.kind === 'ready' ? st.next : st.ex;
  const kids = workout.opts.kids;

  $('#view-session').dataset.kind = st.kind;
  let phase = KIND_LABEL[st.kind];
  if (st.kind === 'work') phase += ` · vuelta ${st.round} de ${workout.rounds}`;
  $('#s-phase').textContent = phase;
  $('#s-score').textContent = `Series ${countWorkUntil(session.idx)}/${workout.workSets}`;
  showAnim(showEx); // en el descanso se ve la demostración del siguiente ejercicio
  $('#s-name').textContent = st.kind === 'rest' ? 'Descansa' : showEx?.name || '';
  $('#s-tip').textContent = st.kind === 'rest' ? `Sigue: ${st.next.emoji} ${st.next.name}` : showEx?.tip || '';
  const kidTip = kids && st.kind !== 'rest' ? showEx?.kidTip : '';
  $('#s-kidtip').hidden = !kidTip;
  $('#s-kidtip').textContent = kidTip ? `👧 ${kidTip}` : '';
  $('#s-next').textContent = st.kind !== 'rest' && st.kind !== 'ready' && st.next ? `Después: ${st.next.name}` : '';
  $('#btn-prev').disabled = session.idx === 0;
  updatePauseButton();
  updateClock();
}

// Muestra la animación del ejercicio; si es el mismo que ya se ve, la deja correr sin reiniciarla.
let currentAnim = { id: null, svg: null };
function showAnim(ex) {
  if (!(ex && currentAnim.id === ex.id && currentAnim.svg?.isConnected)) {
    const svg = ex ? ExerciseAnim.create(ex.id, `Cómo hacer: ${ex.name}`) : null;
    const fallback = Object.assign(document.createElement('div'), { className: 'emoji', textContent: ex?.emoji || '' });
    $('#s-anim').replaceChildren(svg || fallback);
    currentAnim = { id: ex?.id ?? null, svg };
  }
  ExerciseAnim.setPaused(currentAnim.svg, session.paused);
}

function updateClock() {
  const st = workout.steps[session.idx];
  const ms = session.paused ? session.remaining : Math.max(0, session.endAt - performance.now());
  $('#s-time').textContent = Math.ceil(ms / 1000);
  $('#ring-fg').style.strokeDashoffset = String(RING_C * (1 - ms / (st.dur * 1000)));
  const done = session.idx / workout.steps.length;
  $('#progress-fill').style.width = `${done * 100}%`;
}

function tick() {
  if (!session) return;
  const now = performance.now();
  if (!session.paused && workout.steps[session.idx].kind !== 'ready') session.activeMs += now - session.lastTick;
  session.lastTick = now;
  if (session.paused) return;

  const st = workout.steps[session.idx];
  const ms = session.endAt - now;
  const sec = Math.ceil(ms / 1000);
  if (sec !== session.lastSec) {
    session.lastSec = sec;
    if (sec > 0 && sec <= 3) beep(880);
    if (st.ex?.sides && !session.switched && sec <= Math.floor(st.dur / 2)) {
      session.switched = true;
      beep(660, 200);
      speak('Cambia de lado.');
    }
  }
  updateClock();
  if (ms <= 0) {
    beep(1320, 250);
    enterStep(session.idx + 1);
  }
}

function updatePauseButton() {
  const b = $('#btn-pause');
  b.textContent = session.paused ? '▶' : '⏸';
  b.setAttribute('aria-label', session.paused ? 'Continuar' : 'Pausa');
}

function togglePause() {
  if (!session) return;
  if (session.paused) {
    session.endAt = performance.now() + session.remaining;
    session.paused = false;
    keepAwake(true);
  } else {
    session.remaining = Math.max(0, session.endAt - performance.now());
    session.paused = true;
    speechSynthesis?.cancel();
  }
  ExerciseAnim.setPaused(currentAnim.svg, session.paused);
  updatePauseButton();
  updateClock();
}

function jump(delta) {
  if (!session) return;
  session.paused = false;
  enterStep(Math.max(0, session.idx + delta));
}

function finish(completed) {
  clearInterval(ticker);
  ticker = null;
  keepAwake(false);
  const s = session;
  session = null;
  const minutes = Math.round(s.activeMs / 60000);
  const levelBefore = playerLevel(totalXp(store.history)).level;
  let gained = 0;

  if (minutes >= 1) {
    // opts va primero: su "minutes" es la duración planeada y no debe pisar la real.
    const entry = { ...workout.opts, date: new Date().toISOString(), minutes, completed, workSets: s.workDone };
    gained = xpForSession(entry);
    store.history.push(entry);
    save();
  }

  const p = renderXp('#done-xp-fill', '#done-xp-text', totalXp(store.history));
  const leveledUp = p.level > levelBefore;
  const st = streak(store.history);
  const week = sessionsThisWeek(store.history);
  $('#done-title').textContent = completed ? '¡Nivel completado!' : 'Partida guardada';
  $('#done-xp').textContent = gained ? `+${gained} XP` : '';
  $('#done-levelup').hidden = !leveledUp;
  $('#done-levelup').textContent = leveledUp ? `⬆ ¡Subiste a nivel ${p.level}! · ${playerTitle(p.level)}` : '';
  $('#done-summary').textContent = minutes >= 1
    ? `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} de movimiento` +
      (s.workDone ? ` y ${s.workDone} ${s.workDone === 1 ? 'serie completada' : 'series completadas'}.` : '.')
    : 'Fue muy cortito para ganar XP, pero moverse siempre cuenta.';
  $('#done-streak').textContent = week >= store.settings.weeklyGoal
    ? `🎯 ¡Misión semanal cumplida (${week}/${store.settings.weeklyGoal})!`
    : st > 1 ? `🔥 Racha de ${st} días.` : `🎯 Misión semanal: ${week}/${store.settings.weeklyGoal}`;
  if (leveledUp) jingle(LEVEL_UP);
  else if (gained) jingle(VICTORY);
  if (leveledUp) speak(`¡Subiste a nivel ${p.level}!`);
  else if (completed) speak('¡Nivel completado! Excelente trabajo.');
  show('done');
}

// ── Eventos ─────────────────────────────────────────────────────
$('#btn-preview').addEventListener('click', makeWorkout);
$('#btn-shuffle').addEventListener('click', makeWorkout);
$('#btn-start').addEventListener('click', startSession);
$('#btn-pause').addEventListener('click', togglePause);
$('#btn-skip').addEventListener('click', () => jump(1));
$('#btn-prev').addEventListener('click', () => jump(-1));
$('#btn-stop').addEventListener('click', () => {
  if (!session) return;
  const wasRunning = !session.paused;
  if (wasRunning) togglePause();
  if (confirm('¿Terminar la sesión? Se guardará el tiempo que llevas.')) finish(false);
  else if (wasRunning) togglePause();
});
document.addEventListener('keydown', (e) => {
  if (!session) return;
  if (e.code === 'Space') { e.preventDefault(); togglePause(); }
  if (e.code === 'ArrowRight') jump(1);
  if (e.code === 'ArrowLeft') jump(-1);
});

// ── Arranque ────────────────────────────────────────────────────
renderChips();
show('home');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
