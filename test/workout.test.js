// Pruebas de la lógica de rutinas: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { EXERCISES } = require('../exercises.js');
const {
  buildWorkout, streak, sessionsThisWeek, LEVELS, FOCUS, READY_SEC,
  xpForSession, totalXp, playerLevel, playerTitle,
} = require('../workout.js');

test('XP por sesión', () => {
  assert.equal(xpForSession({ minutes: 10, level: 1, completed: true }), 125);
  assert.equal(xpForSession({ minutes: 10, level: 3, completed: false }), 150);
  assert.equal(xpForSession({}), 0);
  assert.equal(totalXp([{ minutes: 10, level: 1, completed: true }, { minutes: 5, level: 2 }]), 125 + 63);
});

test('nivel de jugador y títulos', () => {
  assert.deepEqual(playerLevel(0), { level: 1, xpInto: 0, xpNeeded: 100 });
  assert.deepEqual(playerLevel(99), { level: 1, xpInto: 99, xpNeeded: 100 });
  assert.deepEqual(playerLevel(100), { level: 2, xpInto: 0, xpNeeded: 200 });
  assert.deepEqual(playerLevel(650), { level: 4, xpInto: 50, xpNeeded: 400 });
  assert.equal(playerTitle(1), 'Novato del sillón');
  assert.equal(playerTitle(4), 'Guerrero de la sala');
  assert.equal(playerTitle(20), 'Titán doméstico');
});

const combos = [];
for (const minutes of [5, 10, 15, 20])
  for (const level of [1, 2, 3])
    for (const focus of Object.keys(FOCUS))
      for (const quiet of [false, true])
        for (const kids of [false, true]) combos.push({ minutes, level, focus, quiet, kids });

test('todas las combinaciones generan una rutina válida', () => {
  for (const opts of combos) {
    const w = buildWorkout(EXERCISES, opts);
    const label = JSON.stringify(opts);
    assert.ok(w.circuit.length >= 3, `circuito muy corto: ${label}`);
    assert.equal(new Set(w.circuit.map((e) => e.id)).size, w.circuit.length, `repetidos en circuito: ${label}`);
    // Duración cercana a la elegida (±1 slot de trabajo+descanso)
    const lv = LEVELS[opts.level];
    assert.ok(Math.abs(w.totalSec - opts.minutes * 60) <= lv.work + lv.rest, `duración ${w.totalSec}s: ${label}`);
    for (const s of w.steps) {
      if (s.kind === 'work') {
        assert.ok(s.ex.level <= opts.level, `nivel excedido: ${label}`);
        if (opts.quiet) assert.ok(s.ex.quiet, `ejercicio ruidoso en modo silencioso: ${s.ex.id} ${label}`);
        if (opts.focus !== 'total' && !opts.quiet && !opts.kids) assert.equal(s.ex.cat, opts.focus, label);
      }
      if (s.kind === 'rest') assert.ok(s.next, 'descanso sin siguiente ejercicio');
    }
    assert.equal(w.steps[0].kind, 'ready');
    assert.equal(w.steps[0].dur, READY_SEC);
    assert.notEqual(w.steps.at(-1).kind, 'rest', 'no debe terminar en descanso');
  }
});

test('cuerpo completo mezcla categorías', () => {
  const w = buildWorkout(EXERCISES, { minutes: 20, level: 2, focus: 'total' });
  assert.ok(new Set(w.circuit.map((e) => e.cat)).size >= 3);
});

test('con niños prioriza ejercicios aptos para niños', () => {
  const w = buildWorkout(EXERCISES, { minutes: 15, level: 1, focus: 'total', kids: true });
  assert.ok(w.circuit.every((e) => e.kids));
});

test('racha de días', () => {
  const now = new Date(2026, 10, 23, 18);
  const d = (offset) => ({ date: new Date(2026, 10, 23 - offset, 9).toISOString(), minutes: 10 });
  assert.equal(streak([], now), 0);
  assert.equal(streak([d(0), d(1), d(2)], now), 3);
  assert.equal(streak([d(1), d(2)], now), 2, 'si hoy no ha entrenado, la racha de ayer sigue viva');
  assert.equal(streak([d(0), d(2)], now), 1);
  assert.equal(streak([d(2)], now), 0);
});

test('sesiones de la semana empiezan el lunes', () => {
  const now = new Date(2026, 10, 25, 12); // miércoles 25 nov 2026
  const h = [
    { date: new Date(2026, 10, 22, 10).toISOString() }, // domingo anterior
    { date: new Date(2026, 10, 23, 7).toISOString() },  // lunes
    { date: new Date(2026, 10, 25, 7).toISOString() },  // miércoles
  ];
  assert.equal(sessionsThisWeek(h, now), 2);
});
