// Animaciones de cada ejercicio: figura de palitos en SVG que se interpola entre poses clave.
//
// Convención de ángulos (grados, absolutos respecto a la pantalla):
//   0 = hacia abajo · 90 = hacia la derecha · 180 = hacia arriba · -90 (o 270) = hacia la izquierda
// Vista lateral ('side'): la figura mira a la derecha; "a"/"c" = brazo/pierna cercanos, "b"/"d" = lejanos.
// Vista frontal ('front') y cenital ('top'): "a"/"c" = lado izquierdo de la pantalla, "b"/"d" = derecho.
//
// Campos de una pose:
//   t torso · h cabeza · a1/a2 brazo cercano (hombro→codo, codo→mano) · b1/b2 brazo lejano
//   c1/c2 pierna cercana (cadera→rodilla, rodilla→tobillo) · d1/d2 pierna lejana · cf/df pies (o fa para ambos)
//   ha/hb: punto donde se apoya la mano [x, y], relativo al "anchor" de la animación (cinemática inversa)
//   x desplazamiento horizontal · lift elevación (saltos) · arch curvatura de la espalda
//   ms duración de la transición a la siguiente pose · hold pausa en esta pose
(function (root) {
  'use strict';

  const W = 160, H = 124, FLOOR = 118;
  const LEN = { torso: 30, arm1: 16, arm2: 15, leg1: 20, leg2: 20, foot: 6, head: 7 };
  const LIMB_R = 2.5;        // radio del trazo de las extremidades
  const HEAD_GROUND_R = 4.5; // cuánto "pesa" la cabeza al apoyarse en el piso

  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  const dir = (a, len) => [Math.sin(rad(a)) * len, Math.cos(rad(a)) * len];
  const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
  const angleTo = (p, q) => deg(Math.atan2(q[0] - p[0], q[1] - p[1]));

  // ── Poses base ────────────────────────────────────────────────
  const F = { a1: -10, a2: -6, b1: 10, b2: 6, c1: -6, c2: -4, d1: 6, d2: 4 };      // de frente, de pie
  const HIPS = { a1: -60, a2: 45, b1: 60, b2: -45 };                                 // manos en la cintura (frente)
  const SQUAT = { t: 145, c1: 85, c2: -20, d1: 85, d2: -20 };
  const PLANK = { t: 111, c1: -69, c2: -69, d1: -70, d2: -70, cf: 15, df: 15 };     // plancha alta
  const ARMS_UP = { a1: 175, a2: 178, b1: 172, b2: 176 };
  const LUNGE_A = { c1: 80, c2: -5, d1: -15, d2: -85, df: -60 };
  const LUNGE_B = { c1: -15, c2: -85, cf: -60, d1: 80, d2: -5 };
  const JUMP_ARMS = { a1: 150, a2: 158, b1: 146, b2: 154 };                         // brazos arriba en un salto
  const GUARD = { a1: 40, a2: 160, b1: 35, b2: 165 };

  const ANIMS = {
    // ── Calentamiento ──
    'circulos-brazos': { view: 'front', base: F, ms: 260, frames: [
      { a1: -85, a2: -82, b1: 85, b2: 82 }, { a1: -98, a2: -104, b1: 98, b2: 104 },
      { a1: -92, a2: -100, b1: 92, b2: 100 }, { a1: -80, a2: -74, b1: 80, b2: 74 }] },
    'rotacion-cadera': { view: 'front', base: { ...F, ...HIPS }, ms: 450, frames: [
      {}, { x: 5, t: 186, c1: -13, c2: -11, d1: -1, d2: -3 }, {}, { x: -5, t: 174, c1: 1, c2: 3, d1: 13, d2: 11 }] },
    'marcha-suave': { view: 'side', ms: 380, frames: [
      { c1: 55, c2: -5, a1: -25, a2: -15, b1: 30, b2: 40 }, {},
      { d1: 55, d2: -5, b1: -25, b2: -15, a1: 30, a2: 40 }, {}] },
    'sentadilla-alcance': { view: 'side', ms: 850, frames: [
      ARMS_UP, { t: 155, c1: 55, c2: -20, d1: 55, d2: -20, a1: 70, a2: 60, b1: 65, b2: 55 }] },

    // ── Estiramiento ──
    'gato-vaca': { view: 'side', ms: 1200, base: { t: 105, c1: 0, c2: -90, d1: 2, d2: -88, fa: -90, a1: 20, a2: -20, b1: 22, b2: -18 },
      frames: [{ arch: 6, h: 40, hold: 300 }, { arch: -5, h: 140, hold: 300 }] },
    'postura-nino': { view: 'side', ms: 1500, base: { t: 70, h: 100, c1: 60, c2: -90, d1: 62, d2: -88, fa: -90, a1: 90, a2: 91, b1: 91, b2: 92 },
      frames: [{}, { arch: 3 }] },
    'estiramiento-cuadriceps': { view: 'side', ms: 900, frames: [
      {}, { c1: -5, c2: -165, cf: -100, a1: -30, a2: -10, b1: 80, b2: 85, hold: 700 },
      { c1: -6, c2: -166, cf: -100, a1: -30, a2: -10, b1: 84, b2: 88, t: 178, hold: 300 }] },
    'estiramiento-isquios': { view: 'side', ms: 1100, base: { c1: 90, c2: 90, d1: 91, d2: 91, fa: 180 }, frames: [
      { t: 172, ha: [22, -3], hb: [20, -3] }, { t: 125, h: 110, ha: [42, -6], hb: [40, -6], hold: 600 }] },

    // ── Piernas ──
    'sentadillas': { view: 'side', ms: 850, frames: [{}, { ...SQUAT, a1: 85, a2: 90, b1: 85, b2: 90 }] },
    'puente-gluteo': { view: 'side', ms: 900, base: { fa: 90 }, frames: [
      { t: -90, h: -90, a1: 90, a2: 90, b1: 90, b2: 90, c1: 135, c2: -10, d1: 137, d2: -8 },
      { t: -112, h: -100, a1: 75, a2: 90, b1: 75, b2: 90, c1: 100, c2: -10, d1: 102, d2: -8, hold: 400 }] },
    'zancadas': { view: 'side', ms: 700, frames: [{}, LUNGE_A, {}, LUNGE_B] },
    'sentadilla-pared': { view: 'side', ms: 1200, props: ['wall-back'], base: { c1: 90, c2: 0, d1: 90, d2: 0 }, frames: [
      { a1: 70, a2: 85, b1: 70, b2: 85 }, { a1: 75, a2: 88, b1: 75, b2: 88, arch: -1 }] },
    'elevacion-talones': { view: 'side', ms: 600, frames: [{ hold: 150 }, { cf: 25, df: 25, hold: 250 }] },
    'sentadilla-sumo': { view: 'front', base: { ...F, ...HIPS }, frames: [
      { c1: -25, c2: -22, d1: 25, d2: 22, ms: 700 },
      { c1: -75, c2: 9.5, d1: 75, d2: -9.5, ms: 300 }, { c1: -60, c2: 4, d1: 60, d2: -4, ms: 300 },
      { c1: -75, c2: 9.5, d1: 75, d2: -9.5, ms: 300 }, { c1: -60, c2: 4, d1: 60, d2: -4, ms: 700 }] },
    'sentadilla-salto': { view: 'side', frames: [
      { ...SQUAT, a1: -30, a2: -25, b1: -30, b2: -25, ms: 420 },
      { ...JUMP_ARMS, lift: 8, c1: 2, d1: -2, cf: 30, df: 30, ms: 420 }] },
    'zancada-salto': { view: 'side', frames: [
      { ...LUNGE_A, ms: 380, hold: 100 }, { lift: 12, c1: 35, c2: -15, d1: -5, d2: -45, df: 0, ms: 300 },
      { ...LUNGE_B, ms: 380, hold: 100 }, { lift: 12, c1: -5, c2: -45, cf: 0, d1: 35, d2: -15, ms: 300 }] },

    // ── Tren superior ──
    'flexiones-pared': { view: 'side', anchor: 'ankleC', props: ['wall-front'], ms: 800, base: { fa: 90, ha: [55, -66], hb: [54, -64] }, frames: [
      { t: 160, c1: -20, c2: -20, d1: -21, d2: -21 }, { t: 150, c1: -30, c2: -30, d1: -31, d2: -31 }] },
    'flexiones-rodillas': { view: 'side', anchor: 'kneeC', ms: 850, base: { fa: -110, ha: [39, 0], hb: [37, 0] }, frames: [
      { t: 128, c1: -52, c2: -115, d1: -53, d2: -113 }, { t: 105, c1: -75, c2: -100, d1: -76, d2: -98 }] },
    'flexiones-inclinadas': { view: 'side', anchor: 'ankleC', props: ['box-hands'], ms: 850, base: { cf: 15, df: 15, ha: [53, -14], hb: [51, -14] }, frames: [
      { t: 130, c1: -50, c2: -50, d1: -51, d2: -51 }, { t: 118, c1: -62, c2: -62, d1: -63, d2: -63 }] },
    'ytw': { view: 'top', props: ['mat'], feet: false, ms: 500, base: { c1: -3, c2: -3, d1: 3, d2: 3 }, frames: [
      { a1: -155, a2: -158, b1: 155, b2: 158, hold: 700 },
      { a1: -90, a2: -90, b1: 90, b2: 90, hold: 700 },
      { a1: -55, a2: -140, b1: 55, b2: 140, hold: 700 }] },
    'flexiones': { view: 'side', anchor: 'ankleC', ms: 800, base: { cf: 15, df: 15, ha: [65, 6], hb: [63, 6] }, frames: [
      { t: 111, c1: -69, c2: -69, d1: -70, d2: -70 }, { t: 98, c1: -82, c2: -82, d1: -83, d2: -83 }] },
    'fondos-silla': { view: 'side', anchor: 'ankleC', props: ['box-hands'], ms: 850, base: { fa: 90, ha: [-25, -23], hb: [-27, -23] }, frames: [
      { c1: 80, c2: 0, d1: 82, d2: 2 }, { c1: 109, c2: 0, d1: 111, d2: 2 }] },
    'plancha-toques': { view: 'side', anchor: 'ankleC', ms: 450, base: { ...PLANK, ha: [65, 6], hb: [63, 6] }, frames: [
      { hold: 200 }, { ha: [58, -17] }, { hold: 200 }, { hb: [56, -17] }] },
    'flexiones-pica': { view: 'side', anchor: 'ankleC', ms: 900, base: { cf: 15, df: 15, ha: [60, 6], hb: [58, 6] }, frames: [
      { t: 55, h: 30, c1: -35, c2: -35, d1: -36, d2: -36 }, { t: 47, h: 60, c1: -40, c2: -40, d1: -41, d2: -41 }] },

    // ── Abdomen ──
    'plancha': { view: 'side', anchor: 'ankleC', ms: 1400, base: { t: 98, c1: -82, c2: -82, d1: -83, d2: -83, cf: 15, df: 15, ha: [84, 6], hb: [82, 6] },
      frames: [{}, { arch: 1.2 }] },
    'bicho-muerto': { view: 'side', ms: 750, base: { t: -90, h: -90, fa: 180, a1: 180, a2: 180, b1: 178, b2: 178, c1: 180, c2: 90, d1: 178, d2: 88 }, frames: [
      {}, { a1: 260, a2: 260, d1: 95, d2: 95, df: 90 }, {}, { b1: 260, b2: 260, c1: 95, c2: 95, cf: 90 }] },
    'superman': { view: 'side', ms: 900, base: { fa: -90 }, frames: [
      { t: 90, h: 90, a1: 90, a2: 90, b1: 91, b2: 91, c1: -90, c2: -90, d1: -91, d2: -91 },
      { t: 100, h: 105, a1: 105, a2: 108, b1: 104, b2: 107, c1: -100, c2: -104, d1: -99, d2: -103, hold: 300 }] },
    'crunch-bicicleta': { view: 'side', ms: 550, base: { h: -120, a1: 175, a2: -60, b1: 172, b2: -62, fa: 90 }, frames: [
      { t: -114, c1: 210, c2: 100, d1: 100, d2: 100 }, { t: -110, c1: 100, c2: 100, d1: 210, d2: 100 }] },
    'plancha-lateral': { view: 'side', ms: 1000, base: { fa: 120, a1: 0, a2: -90, b1: 180, b2: 180 }, frames: [
      { t: -103, h: -103, c1: 77, c2: 77, d1: 76, d2: 76 }, { t: -107.6, h: -105, c1: 80, c2: 80, d1: 79, d2: 79 }] },
    'escaladores': { view: 'side', anchor: 'hip', ms: 170, base: { t: 111, cf: 15, df: 15, ha: [28, 20], hb: [26, 20] }, frames: [
      { c1: 70, c2: -60, cf: 90, d1: -69, d2: -69 }, { c1: 0, c2: -95, d1: 0, d2: -95, cf: -90, df: -90 },
      { c1: -69, c2: -69, d1: 70, d2: -60, df: 90 }, { c1: 0, c2: -95, d1: 0, d2: -95, cf: -90, df: -90 }] },
    'hollow': { view: 'side', ms: 1000, base: { fa: 180 }, frames: [
      { t: -100, h: -100, a1: 260, a2: 260, b1: 259, b2: 259, c1: 100, c2: 100, d1: 101, d2: 101 },
      { t: -107, h: -107, a1: 252, a2: 252, b1: 251, b2: 251, c1: 107, c2: 107, d1: 107, d2: 107, hold: 300 }] },

    // ── Cardio ──
    'rodillas-marcha': { view: 'side', ms: 320, frames: [
      { c1: 95, c2: 0, a1: -40, a2: 60, b1: 40, b2: 150 }, { a1: 0, a2: 20, b1: 0, b2: 20 },
      { d1: 95, d2: 0, b1: -40, b2: 60, a1: 40, a2: 150 }, { a1: 0, a2: 20, b1: 0, b2: 20 }] },
    'rodillas-altas': { view: 'side', ms: 230, frames: [
      { lift: 4, c1: 100, c2: -5, d1: -12, d2: -25, a1: -45, a2: 60, b1: 45, b2: 150 },
      { lift: 4, d1: 100, d2: -5, c1: -12, c2: -25, b1: -45, b2: 60, a1: 45, a2: 150 }] },
    'boxeo-sombra': { view: 'side', ms: 230, base: { t: 175, c1: 15, c2: 5, d1: -18, d2: -5 }, frames: [
      { ...GUARD, hold: 120 }, { ...GUARD, a1: 90, a2: 90, t: 170 },
      { ...GUARD, hold: 120 }, { ...GUARD, b1: 88, b2: 88, t: 168 }] },
    'jacks-sin-salto': { view: 'front', base: F, ms: 420, frames: [
      {}, { c1: -28, c2: -26, cf: -40, a1: -150, a2: -160, b1: 150, b2: 160 },
      {}, { d1: 28, d2: 26, df: 40, a1: -150, a2: -160, b1: 150, b2: 160 }] },
    'jumping-jacks': { view: 'front', base: F, ms: 210, frames: [
      {}, { lift: 7, c1: -14, c2: -14, d1: 14, d2: 14, a1: -85, a2: -90, b1: 85, b2: 90 },
      { c1: -24, c2: -24, d1: 24, d2: 24, a1: -155, a2: -165, b1: 155, b2: 165 },
      { lift: 7, c1: -14, c2: -14, d1: 14, d2: 14, a1: -85, a2: -90, b1: 85, b2: 90 }] },
    'carrera-oso': { view: 'side', anchor: 'hip', ms: 330, base: { t: 93, h: 70, cf: 10, df: 10 }, frames: [
      { ha: [38, 29], hb: [26, 29], c1: 25, c2: -75, d1: 35, d2: -72 },
      { ha: [26, 29], hb: [38, 29], c1: 35, c2: -72, d1: 25, d2: -75 }] },
    'skaters': { view: 'front', base: F, ms: 280, frames: [
      { x: -16, t: 174, c1: -8, c2: 4, d1: -35, d2: -70, df: -60, a1: -50, a2: -40, b1: -35, b2: -25, hold: 80 },
      { lift: 9, c1: -15, c2: -30, d1: 15, d2: 30, a1: -20, a2: -20, b1: 20, b2: 20 },
      { x: 16, t: 186, d1: 8, d2: -4, c1: 35, c2: 70, cf: 60, b1: 50, b2: 40, a1: 35, a2: 25, hold: 80 },
      { lift: 9, c1: -15, c2: -30, d1: 15, d2: 30, a1: -20, a2: -20, b1: 20, b2: 20 }] },
    'burpees': { view: 'side', ms: 380, frames: [
      {},
      { t: 120, h: 120, c1: 95, c2: -30, d1: 96, d2: -29, a1: 10, a2: 5, b1: 12, b2: 7 },
      { ...PLANK, h: 120, a1: 0, a2: 0, b1: 2, b2: 2, hold: 150 },
      { t: 120, h: 120, c1: 95, c2: -30, d1: 96, d2: -29, a1: 10, a2: 5, b1: 12, b2: 7 },
      {},
      { ...JUMP_ARMS, lift: 8, cf: 30, df: 30 }] },
  };

  // ── Geometría ─────────────────────────────────────────────────
  const DEFAULT = { t: 180, a1: 8, a2: 10, b1: -8, b2: -6, c1: 4, c2: 0, d1: -4, d2: 0, x: 0, lift: 0, arch: 0 };

  function ik(shoulder, target, bend) {
    const l1 = LEN.arm1, l2 = LEN.arm2;
    const d = Math.max(1, Math.min(Math.hypot(target[0] - shoulder[0], target[1] - shoulder[1]), l1 + l2 - 0.01));
    const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const upper = angleTo(shoulder, target) + bend * deg(Math.acos(Math.max(-1, Math.min(1, cosA))));
    const elbow = add(shoulder, dir(upper, l1));
    return [elbow, add(elbow, dir(angleTo(elbow, target), l2))];
  }

  // Calcula las articulaciones de una pose con la cadera en (0, 0).
  function solve(p, m) {
    const flat = m.view !== 'side';
    const hip = [0, 0];
    const neck = dir(p.t, LEN.torso);
    const head = add(neck, dir(p.h, LEN.head + 1.5));
    const sw = flat ? 6 : 0, hw = flat ? 4 : 0;
    const footLen = m.feet === false ? 0 : flat ? 4 : LEN.foot;
    const leg = (h0, a1, a2, fa) => {
      const knee = add(h0, dir(a1, LEN.leg1));
      const ankle = add(knee, dir(a2, LEN.leg2));
      return [h0, knee, ankle, add(ankle, dir(fa, footLen))];
    };
    const C = leg([-hw, 0], p.c1, p.c2, p.cf);
    const D = leg([hw, 0], p.d1, p.d2, p.df);
    const anchor = { hip, ankleC: C[2], ankleD: D[2], kneeC: C[1] }[m.anchor || 'hip'];
    const bend = m.bend ?? -1;
    const arm = (sh, a1, a2, target) => {
      if (target) return [sh, ...ik(sh, add(anchor, target), bend)];
      const elbow = add(sh, dir(a1, LEN.arm1));
      return [sh, elbow, add(elbow, dir(a2, LEN.arm2))];
    };
    const shA = add(neck, [-sw, flat ? 2 : 0]);
    const shB = add(neck, [sw, flat ? 2 : 0]);
    return { hip, neck, head, C, D, armA: arm(shA, p.a1, p.a2, p.ha), armB: arm(shB, p.b1, p.b2, p.hb), anchor };
  }

  const jointsOf = (s) => [s.hip, s.neck, ...s.C, ...s.D, ...s.armA, ...s.armB];
  const lowest = (s) => Math.max(...jointsOf(s).map((q) => q[1] + LIMB_R), s.head[1] + HEAD_GROUND_R);

  function mapPoints(s, f) {
    return {
      hip: f(s.hip), neck: f(s.neck), head: f(s.head), anchor: f(s.anchor),
      C: s.C.map(f), D: s.D.map(f), armA: s.armA.map(f), armB: s.armB.map(f),
    };
  }

  // Coloca la figura en el escenario: apoyada en el piso (o centrada en vista cenital).
  function place(s, p, m) {
    let dx, dy;
    if (m.anchor || m.view === 'top') {
      // Posición fija: el ancla no se mueve entre poses (manos/pies apoyados).
      dx = m.anchor ? -s.anchor[0] : p.x;
      dy = m._dy - s.anchor[1];
    } else {
      dx = p.x;
      dy = FLOOR - lowest(s) - p.lift;
    }
    return mapPoints(s, (q) => [q[0] + dx + (m._cx || 0), q[1] + dy]);
  }

  function prepare(m) {
    if (m._frames) return m;
    const side = m.view === 'side';
    m._frames = m.frames.map((f) => {
      const p = { ...DEFAULT, ...m.base, ...f };
      p.h ??= p.t;
      p.cf ??= p.fa ?? (side ? 90 : -90);
      p.df ??= p.fa ?? 90;
      return p;
    });
    m._durations = m._frames.map((p) => (p.hold || 0) + (p.ms ?? m.ms ?? 600));
    m._total = m._durations.reduce((a, b) => a + b, 0);

    // Altura fija a partir de la primera pose.
    const s0 = solve(m._frames[0], m);
    if (m.view === 'top') {
      const ys = jointsOf(s0).map((q) => q[1]).concat(s0.head[1] - LEN.head);
      m._dy = H / 2 - (Math.min(...ys) + Math.max(...ys)) / 2 + s0.anchor[1];
    } else {
      m._dy = FLOOR - (lowest(s0) - s0.anchor[1]);
    }
    // Centrado horizontal con todas las poses.
    m._cx = 0;
    let min = Infinity, max = -Infinity;
    for (const p of m._frames) {
      const w = place(solve(p, m), p, m);
      for (const q of jointsOf(w)) { min = Math.min(min, q[0] - LIMB_R); max = Math.max(max, q[0] + LIMB_R); }
      min = Math.min(min, w.head[0] - LEN.head);
      max = Math.max(max, w.head[0] + LEN.head);
    }
    m._cx = W / 2 - (min + max) / 2;
    return m;
  }

  const ease = (u) => 0.5 - Math.cos(Math.PI * u) / 2;
  function lerpPose(a, b, u) {
    const o = {};
    for (const k in a) {
      const x = a[k], y = b[k];
      if (Array.isArray(x)) o[k] = Array.isArray(y) ? [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u] : x;
      else o[k] = typeof x === 'number' && typeof y === 'number' ? x + (y - x) * u : x;
    }
    return o;
  }

  function poseAt(m, ms) {
    let t = ((ms % m._total) + m._total) % m._total;
    for (let i = 0; i < m._frames.length; i++) {
      const dur = m._durations[i];
      if (t < dur) {
        const p = m._frames[i];
        const hold = p.hold || 0;
        if (t < hold) return p;
        return lerpPose(p, m._frames[(i + 1) % m._frames.length], ease((t - hold) / (dur - hold)));
      }
      t -= dur;
    }
    return m._frames[0];
  }

  // Pose clave i ya colocada en el escenario (se usa en pruebas).
  function keyframe(id, i) {
    const m = prepare(ANIMS[id]);
    const p = m._frames[i];
    return { pose: p, world: place(solve(p, m), p, m), model: m };
  }

  // ── Dibujo (solo navegador) ───────────────────────────────────
  const NS = 'http://www.w3.org/2000/svg';
  const fmt = (pts) => pts.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function build(m, label) {
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ex-anim', role: 'img', 'aria-label': label || 'Demostración del ejercicio' });
    if (m.view !== 'top') el('line', { class: 'floor', x1: 4, y1: FLOOR + 1, x2: W - 4, y2: FLOOR + 1 }, svg);
    const props = (m.props || []).map((type) => ({ type, node: el('rect', { class: `prop prop-${type}`, rx: type === 'mat' ? 6 : 1 }, svg) }));
    const fig = el('g', { class: 'fig' }, svg);
    const far = el('g', { class: m.view === 'side' ? 'far' : '' }, fig);
    const limb = (parent) => el('polyline', { class: 'limb' }, parent);
    const parts = {
      svg, props, armB: limb(far), legD: limb(far),
      torso: el('path', { class: 'limb torso' }, fig), legC: limb(fig), armA: limb(fig),
      head: el('circle', { class: 'head', r: LEN.head }, fig),
      eyes: m.view === 'top' ? [] : (m.view === 'side' ? [0] : [0, 1]).map(() => el('circle', { class: 'eye', r: 1.2 }, fig)),
    };
    return parts;
  }

  function draw(parts, m, p) {
    const w = place(solve(p, m), p, m);
    const mid = [(w.hip[0] + w.neck[0]) / 2, (w.hip[1] + w.neck[1]) / 2];
    const ctrl = add(mid, dir(p.t + 90, p.arch * 2));
    let d = `M${w.hip[0].toFixed(1)},${w.hip[1].toFixed(1)} Q${ctrl[0].toFixed(1)},${ctrl[1].toFixed(1)} ${w.neck[0].toFixed(1)},${w.neck[1].toFixed(1)}`;
    // De frente: línea de hombros y de cadera.
    if (m.view !== 'side') d += ` M${fmt([w.armA[0]])} L${fmt([w.armB[0]])} M${fmt([w.C[0]])} L${fmt([w.D[0]])}`;
    parts.torso.setAttribute('d', d);
    parts.armA.setAttribute('points', fmt(w.armA));
    parts.armB.setAttribute('points', fmt(w.armB));
    parts.legC.setAttribute('points', fmt(w.C));
    parts.legD.setAttribute('points', fmt(w.D));
    parts.head.setAttribute('cx', w.head[0].toFixed(1));
    parts.head.setAttribute('cy', w.head[1].toFixed(1));
    if (m.view === 'side') {
      const e = add(w.head, dir(p.h - 90, 3));
      parts.eyes[0].setAttribute('cx', e[0].toFixed(1));
      parts.eyes[0].setAttribute('cy', e[1].toFixed(1));
    } else {
      parts.eyes.forEach((eye, i) => { eye.setAttribute('cx', (w.head[0] + (i ? 2.6 : -2.6)).toFixed(1)); eye.setAttribute('cy', (w.head[1] - 0.5).toFixed(1)); });
    }
    for (const pr of parts.props) drawProp(pr, w);
  }

  function setRect(node, x, y, w, h) {
    node.setAttribute('x', x.toFixed(1)); node.setAttribute('y', y.toFixed(1));
    node.setAttribute('width', Math.max(0, w).toFixed(1)); node.setAttribute('height', Math.max(0, h).toFixed(1));
  }

  function drawProp({ type, node }, w) {
    const hands = [w.armA[2], w.armB[2]];
    if (type === 'wall-front') {
      setRect(node, Math.max(hands[0][0], hands[1][0]) + LIMB_R, 6, 6, FLOOR + 1 - 6);
    } else if (type === 'wall-back') {
      const x = Math.min(w.hip[0] - LIMB_R, w.neck[0] - LIMB_R, w.head[0] - LEN.head) - 6.5;
      setRect(node, x, 6, 6, FLOOR + 1 - 6);
    } else if (type === 'box-hands') {
      const top = Math.min(hands[0][1], hands[1][1]) + LIMB_R;
      const x0 = Math.min(hands[0][0], hands[1][0]) - 12;
      const x1 = Math.max(hands[0][0], hands[1][0]) + 4;
      setRect(node, x0, top, x1 - x0, FLOOR + 1 - top);
    } else if (type === 'mat') {
      setRect(node, 22, 4, W - 44, H - 8);
    }
  }

  // Un solo ciclo de requestAnimationFrame para todas las animaciones visibles.
  const instances = new Set();
  const byNode = new WeakMap();
  let running = false;

  function loop(now) {
    for (const a of instances) {
      if (!a.parts.svg.isConnected) { instances.delete(a); continue; }
      if (a.pausedAt !== null || !a.parts.svg.getClientRects().length) continue;
      draw(a.parts, a.m, poseAt(a.m, now - a.start));
    }
    if (instances.size) requestAnimationFrame(loop);
    else running = false;
  }

  function create(id, label) {
    const def = ANIMS[id];
    if (!def || typeof document === 'undefined') return null;
    const m = prepare(def);
    const parts = build(m, label);
    const a = { m, parts, start: performance.now(), pausedAt: null };
    draw(parts, m, m._frames[0]);
    instances.add(a);
    byNode.set(parts.svg, a);
    if (!running) { running = true; requestAnimationFrame(loop); }
    return parts.svg;
  }

  // Dibujo estático de una pose clave (útil para revisar las animaciones).
  function createStatic(id, i) {
    const m = prepare(ANIMS[id]);
    const parts = build(m);
    draw(parts, m, m._frames[i]);
    return parts.svg;
  }

  function setPaused(svg, paused) {
    const a = svg && byNode.get(svg);
    if (!a) return;
    if (paused && a.pausedAt === null) a.pausedAt = performance.now();
    else if (!paused && a.pausedAt !== null) { a.start += performance.now() - a.pausedAt; a.pausedAt = null; }
  }

  const api = { ANIMS, W, H, FLOOR, LIMB_R, create, createStatic, setPaused, keyframe, has: (id) => id in ANIMS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.ExerciseAnim = api;
})(typeof window !== 'undefined' ? window : globalThis);
