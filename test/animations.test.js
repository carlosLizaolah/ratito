// Validación geométrica de las animaciones: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { EXERCISES } = require('../exercises.js');
const anim = require('../animations.js');

const ids = Object.keys(anim.ANIMS);
const pointsOf = (w) => [w.hip, w.neck, ...w.C, ...w.D, ...w.armA, ...w.armB];

test('cada ejercicio tiene animación y no sobran animaciones', () => {
  const exIds = EXERCISES.map((e) => e.id);
  assert.deepEqual(exIds.filter((id) => !anim.has(id)), [], 'ejercicios sin animación');
  assert.deepEqual(ids.filter((id) => !exIds.includes(id)), [], 'animaciones sin ejercicio');
});

for (const id of ids) {
  test(`geometría: ${id}`, () => {
    const n = anim.ANIMS[id].frames.length;
    for (let i = 0; i < n; i++) {
      const { pose, world, model } = anim.keyframe(id, i);
      const pts = pointsOf(world);
      const where = `${id} pose ${i}`;

      for (const q of pts) {
        assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]), `coordenada inválida en ${where}`);
        assert.ok(q[0] > -2 && q[0] < anim.W + 2 && q[1] > -2, `fuera del escenario en ${where}: ${q}`);
      }
      assert.ok(world.head[0] - 7 > -2 && world.head[0] + 7 < anim.W + 2 && world.head[1] - 7 > -2, `cabeza fuera del escenario en ${where}`);

      if (model.view !== 'top') {
        // Nada atraviesa el piso, y sin salto algo toca el piso.
        const low = Math.max(...pts.map((q) => q[1] + anim.LIMB_R), world.head[1] + 4.5);
        assert.ok(low <= anim.FLOOR + 1.5, `${where} atraviesa el piso (${low.toFixed(1)})`);
        if (!pose.lift) assert.ok(low >= anim.FLOOR - 3, `${where} flota sobre el piso (${low.toFixed(1)})`);
      }

      // Las manos apoyadas llegan a su punto de apoyo.
      for (const [key, armKey] of [['ha', 'armA'], ['hb', 'armB']]) {
        if (!pose[key]) continue;
        const hand = world[armKey][2];
        const target = [world.anchor[0] + pose[key][0], world.anchor[1] + pose[key][1]];
        const miss = Math.hypot(hand[0] - target[0], hand[1] - target[1]);
        assert.ok(miss < 1.5, `${where}: la mano ${armKey} no alcanza su apoyo (falta ${miss.toFixed(1)})`);
      }
    }
  });
}
