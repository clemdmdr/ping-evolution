const assert = require('node:assert');
const { randomServe, Player, GRAVITY, NET_HEIGHT, HALF_TABLE } = require('../js/physics.js');
const { Network, N_WEIGHTS } = require('../js/network.js');
const { Evolution } = require('../js/evolution.js');

/* Générateur pseudo-aléatoire à graine, pour des tests reproductibles. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* 1. Les services passent le filet et tombent du côté de l'IA. */
const random = seeded(1);
for (let i = 0; i < 500; i++) {
  const s = randomServe(random);
  const net = -s.x / s.vx;
  assert(s.y + s.vy * net - (GRAVITY * net * net) / 2 > NET_HEIGHT, 'service dans le filet');
  const fall = (s.vy + Math.sqrt(s.vy ** 2 + 2 * GRAVITY * s.y)) / GRAVITY;
  const landing = s.x + s.vx * fall;
  assert(landing < 0 && landing > -HALF_TABLE, 'service hors de la table');
}

/* 2. Une raquette immobile et droite renvoie la balle vers la droite. */
const player = new Player(new Network(new Float64Array(N_WEIGHTS)));
player.startBall({ x: -1, y: 0.25, vx: -4, vy: 0.5 });
player.bounced = true;
for (let i = 0; i < 40; i++) player.step();
assert(player.hit && player.ball.vx > 0, 'la balle doit repartir');

const mean = (values) => values.reduce((a, b) => a + b) / values.length;

/* 3. La population apprend. */
for (const seed of [1, 2, 3, 4, 5, 6]) {
  const evolution = new Evolution(seeded(seed));
  while (evolution.history.length < 60) evolution.step();
  const h = evolution.history.map((v) => Math.round(v * 100));
  console.log(`graine ${seed} : génération 1 = ${h[0]} %, 10 = ${h[9]} %, 30 = ${h[29]} %, 60 = ${h[59]} %`);
  /* Les 5 élites rejouent des balles qu'elles n'ont jamais vues. */
  const elites = evolution.players.slice(0, 5).map((p) => {
    const player = new Player(p.network);
    for (let i = 0; i < 300; i++) {
      player.startBall(randomServe(random));
      while (!player.stopped) player.step();
    }
    return Math.round(player.successes / 3);
  });
  console.log(`  élites sur 300 balles inédites : ${elites.join(' %, ')} %`);
  assert(mean(h.slice(-5)) > h[0] + 15, 'la population devrait progresser');
}
console.log('Tous les tests passent.');
