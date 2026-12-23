const $ = (id) => document.getElementById(id);

const scene = new Scene($('scene'));
let evolution = new Evolution();
let speed = 1;
let pending = 0; // temps simulé en retard, en secondes
let lastFrame = performance.now();

const SHOWN = 8; // raquettes affichées, champion compris
const SORTING_TIME = 1.8; // pause en fin de génération, en secondes
let sorting = 0;

for (let i = 0; i < POPULATION; i++) $('cells').append(document.createElement('i'));

/* Le champion (indice 0), puis des joueurs répartis dans la population. */
function shownPlayers() {
  if ($('solo').checked) return [evolution.players[0]];
  const gap = Math.floor(POPULATION / SHOWN);
  return Array.from({ length: SHOWN }, (_, i) => evolution.players[i * gap]);
}

function stepAndRecord() {
  if (evolution.step()) scene.trails.clear();
  shownPlayers().forEach((player, i) => scene.record(player, i === 0));
  if (evolution.finished) sorting = SORTING_TIME;
}

/* Une case par IA : réussi, raté, ou encore en jeu. */
function updateTally() {
  const { players, finished, generation } = evolution;
  const cells = $('cells').children;
  if (speed === 'turbo') {
    for (const cell of cells) cell.className = '';
    $('message').textContent = 'Calcul accéléré, repasse en ×1 pour regarder.';
    return;
  }
  const kept = finished ? new Set(evolution.ranking().slice(0, ELITES)) : null;
  let ok = 0;
  let missed = 0;
  players.forEach((player, i) => {
    let name = '';
    if (kept) {
      name = kept.has(player) ? 'ok' : 'out';
    } else if (player.result === 'ok') {
      name = 'ok';
      ok++;
    } else if (player.result) {
      name = 'miss';
      missed++;
    }
    cells[i].className = name;
  });
  $('message').textContent = kept
    ? `Fin de la génération ${generation} : les ${ELITES} meilleures restent, les autres laissent place à des enfants.`
    : `Cette balle : ${ok} réussies, ${missed} ratées`;
}

function frame(now) {
  const elapsed = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  scene.fit();

  if (speed === 'turbo') {
    /* On calcule autant que possible en gardant l'affichage fluide. */
    const end = performance.now() + 12;
    while (performance.now() < end) evolution.step();
    scene.trails.clear();
    scene.drawTurbo(evolution.generation);
  } else {
    if (sorting > 0) {
      sorting -= elapsed * speed;
    } else {
      pending += elapsed * speed;
      for (; pending >= DT && sorting <= 0; pending -= DT) stepAndRecord();
    }
    scene.draw(shownPlayers(), evolution.nextServeFrom);
  }

  const { players, history } = evolution;
  updateTally();
  drawChart($('chart'), history);
  drawBrain($('brain'), players[0].network);
  $('generation').textContent = evolution.generation;
  $('ball').textContent = evolution.ballIndex + 1;
  $('rate').textContent = history.length
    ? `${Math.round(history[history.length - 1] * 100)} %`
    : 'aucune donnée';
  requestAnimationFrame(frame);
}

const speedButtons = document.querySelectorAll('[data-speed]');
for (const button of speedButtons) {
  button.addEventListener('click', () => {
    speed = button.dataset.speed === 'turbo' ? 'turbo' : Number(button.dataset.speed);
    pending = 0;
    sorting = 0;
    for (const other of speedButtons) other.setAttribute('aria-pressed', other === button);
  });
}

$('reset').addEventListener('click', () => {
  evolution = new Evolution();
  scene.trails.clear();
  sorting = 0;
});

$('scene').addEventListener('click', (event) => {
  const { x, y } = scene.toWorld(event);
  if (x > 0.3) evolution.nextServeFrom = { x: Math.min(x, 1.9), y: clamp(y, 0.1, 0.9) };
});

requestAnimationFrame(frame);
