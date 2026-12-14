// noprotect
let samples = [];
let sheetCols = [];
let grain = [];
let baseCols = [];
let seed;

const STEPS = 500;
const LAYERS = 30;
let SIZE = 150;
const MAX_LEN = 190;
let ALPHA = 227;            // about 89% base opacity
let FADE_START = 0.875;     // fade through the last half of the blue section
let GRAINS = 120000;
let GOLDEN_CYCLES = 4;
let TAN_BEND = [0.7, 1.3];

// ---------- golden ratio ----------
const PHI = (1 + Math.sqrt(5)) / 2;
const GOLDEN_ANGLE = 2 * Math.PI * (1 - 1 / PHI);

// Wave controls
const GOLDEN_TERMS = 2;
const GOLDEN_DECAY = 3.2;

// Free-mode wave controls
const KINDS = ['sin', 'cos', 'tan', 'fm'];
const FM_DEPTH = [0.8, 3.0];

// Texture controls
const STREAK_AMOUNT = 0.95;
const STREAK_ALONG = 0.12;
const STREAK_ACROSS = 0.18;
const SPECKLE = 0.45;
const NOISE_START = 0.08;
const NOISE_FULL = 0.65;
const GRAIN_SIZE = 1.0;
const GRAIN_SPREAD = 10;
const GRAIN_NEAR_RED = 0.15;

const MODE = 'golden';

function setup() {
  const holder = document.getElementById('canvas');
  createCanvas(holder.clientWidth, holder.clientHeight, WEBGL).parent(holder);
  pixelDensity(1);

  for (let s = 0; s <= LAYERS; s++) {
    baseCols.push(gradient(s / LAYERS));
  }

  newPiece(floor(Math.random() * 1e9));
  bindControls();
}

function bindControls() {
  const bindings = [
    ['cycles', 'cycles-value', value => `${value}`, value => { GOLDEN_CYCLES = Number(value); }],
    ['size', 'size-value', value => `${value}`, value => { SIZE = Number(value); }],
    ['bend', 'bend-value', value => Number(value).toFixed(2), value => { const bend = Number(value); TAN_BEND = [bend * 0.7, bend]; }],
    ['opacity', 'opacity-value', value => `${value}%`, value => { ALPHA = round(Number(value) * 2.55); }],
    ['fade', 'fade-value', value => `${value}%`, value => { FADE_START = Number(value) / 100; }],
    ['grain', 'grain-value', value => `${value}k`, value => { GRAINS = Number(value) * 1000; }]
  ];

  let rebuildTimer;
  for (const [inputId, outputId, format, apply] of bindings) {
    const input = document.getElementById(inputId);
    const output = document.getElementById(outputId);
    input.addEventListener('input', () => {
      output.value = format(input.value);
      output.textContent = format(input.value);
      apply(input.value);
      clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(() => newPiece(seed), 180);
    });
  }

  document.getElementById('new-piece').addEventListener('click', () => {
    newPiece(floor(Math.random() * 1e9));
  });
  document.getElementById('save-image').addEventListener('click', () => {
    saveCanvas('tzins-wave-' + seed, 'png');
  });
}

function fadeAt(u) {
  const f = constrain((u - FADE_START) / (1 - FADE_START), 0, 1);
  return 1 - f * f * (3 - 2 * f);
}

function noiseAmt(u) {
  const f = constrain((u - NOISE_START) / (NOISE_FULL - NOISE_START), 0, 1);
  return f * f * (3 - 2 * f);
}

// ---------- one "attempt" = one seed ----------
function newPiece(s) {
  seed = s;
  randomSeed(seed);
  noiseSeed(seed);

  const axes = makeAxes();
  console.log(
    'seed:',
    seed,
    '| waves:',
    axes.map(axis => axis.map(term => term.kind + term.f).join('+')).join(' / ')
  );

  sampleCurve(axes);
  buildTexture();
}

// ---------- the waves ----------
function makeAxes() {
  let mode = MODE;

  if (mode === 'mixed') {
    mode = random() < 0.5 ? 'golden' : 'free';
  }

  return mode === 'golden' ? makeGoldenAxes() : makeFreeAxes();
}

// Each axis gets bounded tangent waves with 4 or 5 main cycles.
// The second frequency is quieter, adding a little detail.
function makeGoldenAxes() {
  const bases = [GOLDEN_CYCLES, GOLDEN_CYCLES, GOLDEN_CYCLES];

  return bases.map(base => {
    const offset = random(TWO_PI);
    const terms = [];

    for (let k = 0; k < GOLDEN_TERMS; k++) {
      terms.push({
        kind: 'tan',
        A: Math.pow(PHI, -GOLDEN_DECAY * k),
        f: base + k,
        ph: offset + k * GOLDEN_ANGLE,
        a: random(TAN_BEND[0], TAN_BEND[1])
      });
    }

    return terms;
  });
}

function makeTerm(A, f) {
  const kind = random(KINDS);
  const term = { kind, A, f, ph: random(TWO_PI) };

  if (kind === 'tan') {
    term.a = random(TAN_BEND[0], TAN_BEND[1]);
  }

  if (kind === 'fm') {
    term.m = random(FM_DEPTH[0], FM_DEPTH[1]);
    term.g = floor(random(1, 7));
    term.ph2 = random(TWO_PI);
  }

  return term;
}

function makeFreeAxes() {
  const pool = shuffle([2, 3, 4, 5, 6, 7, 8], true);
  const axes = [];

  for (let axis = 0; axis < 3; axis++) {
    const terms = [makeTerm(1, pool[axis])];

    if (random() < 0.6) {
      terms.push(makeTerm(random(0.25, 0.6), floor(random(1, 10))));
    }

    axes.push(terms);
  }

  return axes;
}

// Value, first derivative, and second derivative of one term.
function evalTerm(tm, t) {
  const { kind, A, f, ph } = tm;
  const u = f * t + ph;

  if (kind === 'sin') {
    return [
      A * sin(u),
      A * f * cos(u),
      -A * f * f * sin(u)
    ];
  }

  if (kind === 'cos') {
    return [
      A * cos(u),
      -A * f * sin(u),
      -A * f * f * cos(u)
    ];
  }

  if (kind === 'tan') {
    // Bounded tangent wave: a*sin(u) stays below PI/2.
    const a = tm.a;
    const s = sin(u);
    const c = cos(u);
    const y = tan(a * s);
    const w = 1 + y * y;

    return [
      A * y,
      A * a * f * c * w,
      A * a * f * f * w * (-s + 2 * a * y * c * c)
    ];
  }

  const { m, g, ph2 } = tm;
  const v = g * t + ph2;
  const th = u + m * sin(v);
  const th1 = f + m * g * cos(v);
  const th2 = -m * g * g * sin(v);

  return [
    A * sin(th),
    A * cos(th) * th1,
    A * (-sin(th) * th1 * th1 + cos(th) * th2)
  ];
}

function evalAxis(terms, t) {
  let value = 0;
  let first = 0;
  let second = 0;

  for (const term of terms) {
    const [v, d1, d2] = evalTerm(term, t);
    value += v;
    first += d1;
    second += d2;
  }

  return [value, first, second];
}

function sampleCurve(axes) {
  const raw = [];
  const maxValues = [0, 0, 0];

  for (let i = 0; i < STEPS; i++) {
    const t = TWO_PI * i / STEPS;
    const evaluated = axes.map(axis => evalAxis(axis, t));
    raw.push(evaluated);

    for (let axis = 0; axis < 3; axis++) {
      maxValues[axis] = max(maxValues[axis], abs(evaluated[axis][0]));
    }
  }

  const scales = maxValues.map(value => SIZE / max(value, 1e-6));
  samples = [];

  for (const evaluated of raw) {
    const p = createVector(
      evaluated[0][0] * scales[0],
      evaluated[1][0] * scales[1],
      evaluated[2][0] * scales[2]
    );

    const d1 = createVector(
      evaluated[0][1] * scales[0],
      evaluated[1][1] * scales[1],
      evaluated[2][1] * scales[2]
    );

    const d2 = createVector(
      evaluated[0][2] * scales[0],
      evaluated[1][2] * scales[1],
      evaluated[2][2] * scales[2]
    );

    const tangent = d1.copy().normalize();
    const curvatureVector = p5.Vector
      .sub(d2, p5.Vector.mult(tangent, d2.dot(tangent)))
      .div(d1.magSq());
    const curvature = curvatureVector.mag();

    const normal =
      curvature > 1e-9
        ? curvatureVector.copy().normalize()
        : createVector(0, 0, 0);

    const radius = curvature > 1e-9
      ? min(1 / curvature, MAX_LEN)
      : MAX_LEN;

    samples.push({ p, N: normal, R: radius });
  }
}

// ---------- texture: noisy sheet colours + grain dust ----------
function buildTexture() {
  sheetCols = [];

  for (let i = 0; i < STEPS; i++) {
    const row = [];

    for (let s = 0; s <= LAYERS; s++) {
      const u = s / LAYERS;
      const amount = noiseAmt(u);
      const n = noise(i * STREAK_ALONG, s * STREAK_ACROSS);

      let modulation = map(n, 0.2, 0.8, 0.1, 1.15);
      modulation = lerp(1, constrain(modulation, 0, 1.2), STREAK_AMOUNT * amount);
      modulation *= 1 - SPECKLE * amount * random();

      const base = baseCols[s];
      row.push(
        color(
          red(base),
          green(base),
          blue(base),
          ALPHA * fadeAt(u) * modulation
        )
      );
    }

    sheetCols.push(row);
  }

  const LEVELS = [0.3, 0.6, 1.0];
  const buckets = {};

  for (let g = 0; g < GRAINS; g++) {
    let u = 0;
    let tries = 0;

    do {
      u = pow(random(), 0.85);
      tries++;
    } while (
      random() > lerp(GRAIN_NEAR_RED, 1, noiseAmt(u)) &&
      tries < 20
    );

    const fractionalIndex = random(STEPS);
    const i = floor(fractionalIndex);
    const j = (i + 1) % STEPS;
    const fraction = fractionalIndex - i;
    const a = samples[i];
    const b = samples[j];

    const radius = lerp(a.R, b.R, fraction);
    const spread = 0.6 + GRAIN_SPREAD * u;

    const x =
      lerp(a.p.x, b.p.x, fraction) +
      lerp(a.N.x, b.N.x, fraction) * radius * u +
      randomGaussian() * spread;

    const y =
      lerp(a.p.y, b.p.y, fraction) +
      lerp(a.N.y, b.N.y, fraction) * radius * u +
      randomGaussian() * spread;

    const z =
      lerp(a.p.z, b.p.z, fraction) +
      lerp(a.N.z, b.N.z, fraction) * radius * u +
      randomGaussian() * spread;

    const layer = round(u * LAYERS);
    const level = floor(random(3));
    const key = layer * 3 + level;

    if (!buckets[key]) {
      const base = baseCols[layer];
      buckets[key] = {
        col: color(
          red(base),
          green(base),
          blue(base),
          ALPHA * LEVELS[level] * fadeAt(layer / LAYERS)
        ),
        pts: []
      };
    }

    buckets[key].pts.push(x, y, z);
  }

  grain = Object.values(buckets);
}

function draw() {
  background(10);
  orbitControl();
  noLights();
  drawingContext.disable(drawingContext.DEPTH_TEST);

  noStroke();

  for (let i = 0; i < STEPS; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % STEPS];
    const colorsA = sheetCols[i];
    const colorsB = sheetCols[(i + 1) % STEPS];

    beginShape(TRIANGLE_STRIP);

    for (let s = 0; s <= LAYERS; s++) {
      const u = s / LAYERS;

      fill(colorsA[s]);
      vertex(
        a.p.x + a.N.x * a.R * u,
        a.p.y + a.N.y * a.R * u,
        a.p.z + a.N.z * a.R * u
      );

      fill(colorsB[s]);
      vertex(
        b.p.x + b.N.x * b.R * u,
        b.p.y + b.N.y * b.R * u,
        b.p.z + b.N.z * b.R * u
      );
    }

    endShape();
  }

  noFill();
  strokeWeight(GRAIN_SIZE);

  for (const bucket of grain) {
    stroke(bucket.col);
    beginShape(POINTS);

    const points = bucket.pts;
    for (let k = 0; k < points.length; k += 3) {
      vertex(points[k], points[k + 1], points[k + 2]);
    }

    endShape();
  }
}

// N = new piece, S = save PNG (click the canvas first)
function keyPressed() {
  if (key === 'n' || key === 'N') {
    newPiece(floor(Math.random() * 1e9));
  }

  if (key === 's' || key === 'S') {
    saveCanvas('piece-' + seed, 'png');
  }
}

function windowResized() {
  const holder = document.getElementById('canvas');
  resizeCanvas(holder.clientWidth, holder.clientHeight);
}

// u in 0..1 -> colour along the gradient
function gradient(u) {
  const stops = ['#FF0000', '#FFFF00', '#00FF00', '#0000FF', '#0000FF'];
  const segment = u * (stops.length - 1);
  const i = min(floor(segment), stops.length - 2);

  return lerpColor(
    color(stops[i]),
    color(stops[i + 1]),
    segment - i
  );
}
