/* Algorithme génétique : aucun exemple, aucun gradient, juste la sélection. */
if (typeof require !== 'undefined') {
  Object.assign(globalThis, require('./network.js'), require('./physics.js'));
}

const POPULATION = 60;
const ELITES = 5; // gardés tels quels
const BALLS_PER_GENERATION = 6;
const MUTATION_RATE = 0.04;

function gaussian(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

class Evolution {
  constructor(random = Math.random) {
    this.random = random;
    this.generation = 1;
    this.history = []; // taux de réussite de chaque génération
    this.nextServeFrom = null;
    this.players = Array.from({ length: POPULATION }, () => {
      const weights = Float64Array.from({ length: N_WEIGHTS }, () => gaussian(random));
      return new Player(new Network(weights));
    });
    this.ballIndex = 0;
    this.finished = false; // toutes les balles de la génération sont jouées
    this.startBall();
  }

  startBall() {
    /* Tout le monde reçoit la même balle, pour comparer équitablement. */
    const serve = randomServe(this.random, this.nextServeFrom);
    this.nextServeFrom = null;
    for (const p of this.players) p.startBall(serve);
  }

  /* Avance d'un pas. Renvoie true quand une nouvelle balle est lancée. */
  step() {
    let running = false;
    for (const p of this.players) {
      p.step();
      if (!p.stopped) running = true;
    }
    if (running) return false;

    /* Un appel à vide en fin de génération, pour pouvoir montrer le tri. */
    if (this.ballIndex === BALLS_PER_GENERATION - 1 && !this.finished) {
      this.finished = true;
      return false;
    }
    if (this.finished) this.nextGeneration();
    else this.ballIndex++;
    this.startBall();
    return true;
  }

  ranking() {
    return [...this.players].sort((a, b) => b.score - a.score);
  }

  nextGeneration() {
    const total = this.players.reduce((sum, p) => sum + p.successes, 0);
    this.history.push(total / (POPULATION * BALLS_PER_GENERATION));

    const ranked = this.ranking();
    const next = ranked.slice(0, ELITES).map((p) => p.network.weights);
    while (next.length < POPULATION) {
      next.push(this.child(this.pick(ranked), this.pick(ranked)));
    }
    this.players = next.map((weights) => new Player(new Network(weights)));
    this.generation++;
    this.ballIndex = 0;
    this.finished = false;
  }

  /* Tournoi : le meilleur de quatre joueurs tirés au hasard. */
  pick(ranked) {
    let best = ranked.length;
    for (let i = 0; i < 4; i++) {
      best = Math.min(best, Math.floor(this.random() * ranked.length));
    }
    return ranked[best].network.weights;
  }

  child(a, b) {
    /* Une fois sur deux, l'enfant n'a qu'un seul parent. */
    const mix = this.random() < 0.5;
    return a.map((w, i) => {
      let value = mix && this.random() < 0.5 ? b[i] : w;
      if (this.random() < MUTATION_RATE) value += 0.4 * gaussian(this.random);
      return value;
    });
  }
}

if (typeof module !== 'undefined') {
  module.exports = { Evolution, POPULATION, BALLS_PER_GENERATION };
}
