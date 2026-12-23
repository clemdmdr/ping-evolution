/* Petit réseau de neurones : entrées -> une couche cachée -> sorties (tanh). */
const N_IN = 7;
const N_HIDDEN = 10;
const N_OUT = 3;
/* Chaque neurone a un poids par entrée, plus un biais. */
const N_WEIGHTS = (N_IN + 1) * N_HIDDEN + (N_HIDDEN + 1) * N_OUT;

function layer(input, output, weights, offset) {
  let k = offset;
  for (let j = 0; j < output.length; j++) {
    let sum = weights[k++]; // biais
    for (let i = 0; i < input.length; i++) sum += weights[k++] * input[i];
    output[j] = Math.tanh(sum);
  }
  return k;
}

class Network {
  constructor(weights) {
    this.weights = weights;
    this.input = new Float64Array(N_IN);
    this.hidden = new Float64Array(N_HIDDEN);
    this.output = new Float64Array(N_OUT);
  }

  /* Lit this.input et remplit this.output. */
  run() {
    const next = layer(this.input, this.hidden, this.weights, 0);
    layer(this.hidden, this.output, this.weights, next);
    return this.output;
  }
}

if (typeof module !== 'undefined') {
  module.exports = { Network, N_IN, N_HIDDEN, N_OUT, N_WEIGHTS };
}
