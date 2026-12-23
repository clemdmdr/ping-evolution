/*
 * Vue de côté, en mètres. y = 0 est le dessus de la table, x = 0 le filet.
 * L'IA joue à gauche, le lanceur envoie les balles depuis la droite.
 */
const DT = 1 / 120;
const GRAVITY = 9.81;
const HALF_TABLE = 1.37;
const NET_HEIGHT = 0.1525;
const FLOOR = -0.76;
const BALL_RADIUS = 0.02;
const PADDLE_HALF = 0.1;
const TABLE_BOUNCE = 0.88;
const PADDLE_BOUNCE = 0.8;
const BALL_TIME = 2.4; // durée maximale d'un échange, en secondes

const PADDLE_SPEED = 3.5; // m/s
const PADDLE_SPIN = 8; // rad/s
const MAX_TILT = 0.8; // rad
const PADDLE_BOX = { minX: -2.4, maxX: -1.45, minY: -0.2, maxY: 0.9 };

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/* Service qui passe le filet et rebondit une fois du côté de l'IA. */
function randomServe(random = Math.random, from = null) {
  const x = from ? from.x : 1.5;
  const y = from ? from.y : 0.15 + random() * 0.35;
  let serve;
  for (let attempt = 0; attempt < 50; attempt++) {
    const landing = -0.35 - random() * 0.75;
    const vx = -(3.2 + random() * 1.8);
    const time = (landing - x) / vx;
    const vy = (0.5 * GRAVITY * time * time - y) / time;
    const netTime = -x / vx;
    const netY = y + vy * netTime - 0.5 * GRAVITY * netTime * netTime;
    serve = { x, y, vx, vy };
    if (netY > NET_HEIGHT + 0.04) break;
  }
  return serve;
}

class Player {
  constructor(network) {
    this.network = network;
    this.score = 0;
    this.successes = 0;
  }

  startBall(serve) {
    this.ball = { ...serve };
    this.paddle = { x: -1.8, y: 0.2, angle: 0, vx: 0, vy: 0 };
    this.bounced = false; // la balle a rebondi de notre côté
    this.hit = false;
    this.result = null; // 'ok', 'filet', 'dehors' ou 'raté'
    this.closest = Infinity;
    this.time = 0;
    this.stopped = false;
  }

  finish(result, points) {
    if (this.result) return;
    this.result = result;
    this.score += points;
    if (result === 'ok') this.successes++;
  }

  step() {
    if (this.stopped) return;
    this.time += DT;
    this.movePaddle();
    this.moveBall();
    if (this.time >= BALL_TIME) this.stop();
  }

  stop() {
    this.stopped = true;
    if (this.hit) this.finish('dehors', 1);
    else this.finish('raté', 0.5 * Math.exp(-3 * this.closest));
  }

  movePaddle() {
    const { ball: b, paddle: p, network } = this;
    const input = network.input;
    input[0] = b.x - p.x;
    input[1] = (b.y - p.y) * 2;
    input[2] = b.vx / 4;
    input[3] = b.vy / 4;
    input[4] = p.x + 1.9;
    input[5] = p.y * 2;
    input[6] = p.angle;
    const [ax, ay, tilt] = network.run();

    /* La raquette a de l'inertie : elle rejoint la vitesse voulue peu à peu. */
    p.vx += (ax * PADDLE_SPEED - p.vx) * 0.15;
    p.vy += (ay * PADDLE_SPEED - p.vy) * 0.15;
    const x = clamp(p.x + p.vx * DT, PADDLE_BOX.minX, PADDLE_BOX.maxX);
    const y = clamp(p.y + p.vy * DT, PADDLE_BOX.minY, PADDLE_BOX.maxY);
    p.vx = (x - p.x) / DT;
    p.vy = (y - p.y) / DT;
    p.x = x;
    p.y = y;
    /* Le réseau choisit un angle ; la raquette tourne vers lui à vitesse limitée. */
    const turn = PADDLE_SPIN * DT;
    p.angle += clamp(tilt * MAX_TILT - p.angle, -turn, turn);
  }

  moveBall() {
    const { ball: b, paddle: p } = this;
    const oldX = b.x;
    const oldY = b.y;
    b.vy -= GRAVITY * DT;
    b.x += b.vx * DT;
    b.y += b.vy * DT;

    if (!this.hit) {
      this.closest = Math.min(this.closest, Math.hypot(b.x - p.x, b.y - p.y));
      this.hitPaddle(oldX, oldY);
    }

    /* Filet */
    if (oldX * b.x < 0 && b.y < NET_HEIGHT && b.y > 0) {
      b.x = oldX;
      b.vx *= -0.1;
      if (this.hit) this.finish('filet', 1.5);
    }

    /* Passage à hauteur de la table */
    if (oldY >= BALL_RADIUS && b.y < BALL_RADIUS) {
      if (this.hit && !this.result) {
        if (b.x > 0 && b.x < HALF_TABLE) this.finish('ok', 3);
        else this.finish('dehors', 1 + Math.exp(-Math.abs(b.x - HALF_TABLE / 2)));
      }
      if (Math.abs(b.x) < HALF_TABLE) {
        b.y = BALL_RADIUS;
        b.vy = -b.vy * TABLE_BOUNCE;
        if (b.x < 0) this.bounced = true;
      }
    }

    if (b.y < FLOOR + BALL_RADIUS || Math.abs(b.x) > 3.2) this.stop();
  }

  hitPaddle(oldX, oldY) {
    const { ball: b, paddle: p } = this;
    const nx = Math.cos(p.angle);
    const ny = Math.sin(p.angle);
    /* Distance à la raquette avant et après le pas, dans le repère de celle-ci. */
    const before = (oldX - p.x + p.vx * DT) * nx + (oldY - p.y + p.vy * DT) * ny;
    const after = (b.x - p.x) * nx + (b.y - p.y) * ny;
    if (before < 0 || after > BALL_RADIUS) return;
    const along = -(b.x - p.x) * ny + (b.y - p.y) * nx;
    if (Math.abs(along) > PADDLE_HALF + BALL_RADIUS) return;

    const speed = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
    if (speed >= 0) return;
    b.vx -= (1 + PADDLE_BOUNCE) * speed * nx;
    b.vy -= (1 + PADDLE_BOUNCE) * speed * ny;
    b.x += (BALL_RADIUS - after) * nx;
    b.y += (BALL_RADIUS - after) * ny;
    this.hit = true;
    /* Reprendre la balle avant le rebond est une faute. */
    if (!this.bounced) this.finish('raté', 0.5);
  }
}

if (typeof module !== 'undefined') {
  module.exports = { Player, randomServe, DT, HALF_TABLE, NET_HEIGHT, GRAVITY };
}
