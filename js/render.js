/* Tout le dessin est ici ; la simulation ne sait rien de l'affichage. */
const VIEW = { minX: -2.75, maxX: 2.05, minY: -0.86, maxY: 1.14 };
const COLORS = {
  ink: '#1d2422', floor: '#9c3b2e', table: '#1f4e8c',
  paddle: '#b3202c', champion: '#1fa2e6', line: '#ffffff',
};

/* Ajuste la définition du canvas à l'écran. Renvoie true si elle a changé. */
function fitCanvas(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width === width && canvas.height === height) return false;
  canvas.width = width;
  canvas.height = height;
  return true;
}

class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.trails = new Map(); // joueur -> { points, missed }
  }

  fit() {
    if (!fitCanvas(this.canvas)) return;
    const { width, height } = this.canvas;
    this.scale = Math.min(width / (VIEW.maxX - VIEW.minX), height / (VIEW.maxY - VIEW.minY));
    this.left = (width - this.scale * (VIEW.maxX - VIEW.minX)) / 2;
  }

  x(v) { return this.left + (v - VIEW.minX) * this.scale; }
  y(v) { return this.canvas.height - (v - VIEW.minY) * this.scale; }

  /* Position en mètres d'un clic. */
  toWorld(event) {
    const box = this.canvas.getBoundingClientRect();
    const ratio = this.canvas.width / box.width;
    return {
      x: ((event.clientX - box.left) * ratio - this.left) / this.scale + VIEW.minX,
      y: (this.canvas.height - (event.clientY - box.top) * ratio) / this.scale + VIEW.minY,
    };
  }

  /* Retient le trajet de la balle : tout pour le champion, le retour pour les autres. */
  record(player, isChampion) {
    if (!this.trails.has(player)) this.trails.set(player, { points: [], missed: false });
    const trail = this.trails.get(player);
    if (trail.missed || player.stopped || !(isChampion || player.hit)) return;
    trail.points.push({ x: player.ball.x, y: player.ball.y });
    trail.missed = player.result !== null && player.result !== 'ok';
  }

  /* players[0] est le champion ; il est dessiné en dernier, par-dessus. */
  draw(players, serveFrom) {
    const { ctx: c, canvas } = this;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = COLORS.floor;
    c.fillRect(0, this.y(-0.76), canvas.width, canvas.height);
    this.drawTable();

    if (serveFrom) {
      c.strokeStyle = COLORS.champion;
      c.lineWidth = 0.01 * this.scale;
      c.beginPath();
      c.arc(this.x(serveFrom.x), this.y(serveFrom.y), 0.045 * this.scale, 0, 7);
      c.stroke();
    }

    for (let i = players.length - 1; i >= 0; i--) {
      this.drawTrail(players[i], i === 0);
    }
    for (let i = players.length - 1; i >= 0; i--) {
      this.drawPlayer(players[i], i === 0);
    }
  }

  /* En mode turbo, rien n'est lisible à l'oeil : on affiche juste la génération. */
  drawTurbo(generation) {
    this.draw([], null);
    const c = this.ctx;
    c.fillStyle = COLORS.ink;
    c.textAlign = 'center';
    c.font = `700 ${0.22 * this.scale}px "Avenir Next", "Segoe UI", Ubuntu, sans-serif`;
    c.fillText(`Génération ${generation}`, this.x(0), this.y(0.5));
  }

  drawTrail(player, isChampion) {
    const trail = this.trails.get(player);
    if (!trail || trail.points.length === 0) return;
    const { ctx: c, scale: s } = this;
    c.globalAlpha = isChampion ? 1 : trail.missed ? 0.25 : 0.6;
    c.strokeStyle = isChampion ? COLORS.champion : COLORS.ink;
    c.lineWidth = (isChampion ? 0.016 : 0.006) * s;
    c.lineJoin = 'round';
    c.beginPath();
    for (const p of trail.points) c.lineTo(this.x(p.x), this.y(p.y));
    c.stroke();
    c.globalAlpha = 1;

    /* Une croix là où la balle est perdue. */
    if (trail.missed) {
      const last = trail.points[trail.points.length - 1];
      const x = this.x(last.x);
      const y = this.y(last.y);
      const r = 0.022 * s;
      c.strokeStyle = COLORS.paddle;
      c.lineWidth = 0.01 * s;
      c.beginPath();
      c.moveTo(x - r, y - r);
      c.lineTo(x + r, y + r);
      c.moveTo(x + r, y - r);
      c.lineTo(x - r, y + r);
      c.stroke();
    }
  }

  drawTable() {
    const c = this.ctx;
    const s = this.scale;
    c.fillStyle = COLORS.ink;
    for (const x of [-1, 1]) {
      c.fillRect(this.x(x) - 0.02 * s, this.y(0), 0.04 * s, 0.76 * s);
    }
    c.fillStyle = COLORS.table;
    c.fillRect(this.x(-HALF_TABLE), this.y(0), 2 * HALF_TABLE * s, 0.06 * s);
    c.fillStyle = COLORS.line;
    c.fillRect(this.x(-HALF_TABLE), this.y(0), 2 * HALF_TABLE * s, 0.012 * s);
    c.fillStyle = COLORS.ink;
    c.fillRect(this.x(0) - 0.006 * s, this.y(NET_HEIGHT), 0.012 * s, NET_HEIGHT * s);
    c.fillStyle = COLORS.line;
    c.fillRect(this.x(0) - 0.01 * s, this.y(NET_HEIGHT), 0.02 * s, 0.018 * s);
  }

  drawPlayer(player, isChampion) {
    const c = this.ctx;
    const s = this.scale;
    const { paddle: p, ball: b } = player;
    const missed = player.result !== null && player.result !== 'ok';
    c.save();
    /* Une raquette qui a raté s'efface presque. */
    c.globalAlpha = isChampion ? 1 : missed ? 0.1 : 0.4;
    c.translate(this.x(p.x), this.y(p.y));
    c.rotate(-p.angle);
    c.fillStyle = '#8a5a34'; // manche
    c.fillRect(-0.026 * s, 0.09 * s, 0.02 * s, 0.1 * s);
    c.fillStyle = isChampion ? COLORS.champion : COLORS.paddle;
    c.fillRect(-0.03 * s, -0.1 * s, 0.028 * s, 0.2 * s);
    c.restore();

    if (missed || (!isChampion && !player.hit)) return;
    c.fillStyle = isChampion ? COLORS.champion : COLORS.ink;
    c.beginPath();
    c.arc(this.x(b.x), this.y(b.y), (isChampion ? 0.028 : 0.016) * s, 0, 7);
    c.fill();
  }
}

function drawChart(canvas, history) {
  fitCanvas(canvas);
  const c = canvas.getContext('2d');
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.width / ratio;
  const height = canvas.height / ratio;
  const box = { left: 46, right: width - 8, top: 10, bottom: height - 24 };
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, height);
  c.font = '13px "Avenir Next", "Segoe UI", Ubuntu, sans-serif';
  c.fillStyle = COLORS.ink;
  c.textBaseline = 'middle';

  const y = (v) => box.bottom - v * (box.bottom - box.top);
  c.textAlign = 'right';
  for (const v of [0, 0.5, 1]) {
    c.fillText(`${v * 100} %`, box.left - 8, y(v));
    c.fillRect(box.left, y(v), box.right - box.left, v === 0 ? 1.5 : 0.4);
  }

  const span = Math.max(30, history.length);
  const x = (generation) => box.left + ((generation - 1) / (span - 1)) * (box.right - box.left);
  c.textAlign = 'left';
  c.fillText('Génération 1', box.left, height - 8);
  c.textAlign = 'right';
  c.fillText(String(span), box.right, height - 8);
  if (history.length === 0) return;

  c.strokeStyle = COLORS.table;
  c.lineWidth = 2.5;
  c.lineJoin = 'round';
  c.beginPath();
  history.forEach((v, i) => c.lineTo(x(i + 1), y(v)));
  c.stroke();
  c.fillStyle = COLORS.table;
  c.beginPath();
  c.arc(x(history.length), y(history[history.length - 1]), 4, 0, 7);
  c.fill();
}

const INPUT_LABELS = [
  'distance x', 'distance y', 'vitesse x', 'vitesse y',
  'raquette x', 'raquette y', 'raquette angle',
];
const OUTPUT_LABELS = ['avancer', 'monter', 'incliner'];

function drawBrain(canvas, network) {
  fitCanvas(canvas);
  const c = canvas.getContext('2d');
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.width / ratio;
  const height = canvas.height / ratio;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, height);

  const color = (v) => (v > 0 ? COLORS.champion : COLORS.paddle);
  const place = (values, x) => Array.from(values, (value, i) => ({
    x, y: ((i + 0.5) / values.length) * height, value: clamp(value, -1, 1),
  }));
  const layers = [
    place(network.input, 116),
    place(network.hidden, (116 + width - 76) / 2),
    place(network.output, width - 76),
  ];

  /* Une liaison s'épaissit avec le signal qui la traverse. */
  let k = 0;
  for (let l = 1; l < layers.length; l++) {
    for (const to of layers[l]) {
      k++; // biais
      for (const from of layers[l - 1]) {
        const signal = network.weights[k++] * from.value;
        c.strokeStyle = color(signal);
        c.globalAlpha = Math.min(0.85, 0.06 + Math.abs(signal) * 0.5);
        c.lineWidth = 0.6 + Math.min(3, Math.abs(signal) * 1.6);
        c.beginPath();
        c.moveTo(from.x, from.y);
        c.lineTo(to.x, to.y);
        c.stroke();
      }
    }
  }

  c.globalAlpha = 1;
  for (const node of layers.flat()) {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(node.x, node.y, 7, 0, 7);
    c.fill();
    c.fillStyle = color(node.value);
    c.beginPath();
    c.arc(node.x, node.y, 1.5 + 5.5 * Math.abs(node.value), 0, 7);
    c.fill();
  }

  c.font = '13px "Avenir Next", "Segoe UI", Ubuntu, sans-serif';
  c.fillStyle = COLORS.ink;
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  layers[0].forEach((n, i) => c.fillText(INPUT_LABELS[i], n.x - 14, n.y));
  c.textAlign = 'left';
  layers[2].forEach((n, i) => c.fillText(OUTPUT_LABELS[i], n.x + 14, n.y));
}
