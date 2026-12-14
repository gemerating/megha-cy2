// noprotect
let samples = [];
let sheetCols = [];
let grain = [];
let whiteParticles = [];
let baseCols = [];
let seed;
const EXPORT_PIXELS = 3600; // 12 inches at 300 DPI
let exporting = false;

const STEPS = 500;
const LAYERS = 30;
let SIZE = 150;
const MAX_LEN = 190;
let WAVE_ALPHA = 227;       // about 89% base opacity
let GRAIN_ALPHA = 227;
let WHITE_ALPHA = 255;
let FIELD_STRENGTH = 0.72;
let FLOW_SPEED = 0.65;
let FADE_START = 0.875;     // fade through the last half of the blue section
let GRAINS = 20000;
let GOLDEN_CYCLES = 4;
let TAN_BEND = [0.7, 1.3];
let CHROME_STRENGTH = 0.72;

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
let GRAIN_SIZE = 0.22;
let WHITE_PARTICLE_COUNT = 6000;
const GRAIN_SPREAD = 10;
const GRAIN_NEAR_RED = 0.15;

const MODE = 'golden';
const PALETTE = ['#E65540', '#E8ECC2', '#65A8A6', '#79896D'];

const FULLSCREEN_VERTEX_SHADER = `
precision highp float;
attribute vec3 aPosition;
attribute vec2 aTexCoord;
varying vec2 vTexCoord;
void main() {
  vTexCoord = aTexCoord;
  gl_Position = vec4(aPosition.xy, 0.0, 1.0);
}`;

const LIQUID_FIELD_FRAGMENT_SHADER = `
precision highp float;
varying vec2 vTexCoord;
uniform vec2 uResolution;
uniform float uTime;
uniform float uStrength;
uniform float uFlowSpeed;

void main() {
  vec2 p = (vTexCoord - 0.5) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  float t = uTime * uFlowSpeed;

  vec2 flow = vec2(
    sin(p.y * 3.6 + t * 0.70 + sin(p.x * 2.4 - t * 0.30)),
    cos(p.x * 3.0 - t * 0.60 + sin(p.y * 2.8 + t * 0.40))
  );
  vec2 q = p + flow * 0.13;
  float foldA = sin(q.x * 4.1 + sin(q.y * 2.8 + t * 0.55) * 0.8 + t * 0.25);
  float foldB = cos(q.y * 4.7 - q.x * 1.9 - t * 0.20);
  float phase = q.x * 1.5 + q.y * 1.2 + foldA * 0.38 + foldB * 0.30 + t * 0.20;
  float palettePosition = fract(phase * 0.18 + 0.5) * 3.0;
  float paletteIndex = floor(palettePosition);
  float paletteBlend = smoothstep(0.12, 0.88, fract(palettePosition));
  vec3 paletteA = paletteIndex < 1.0 ? vec3(0.902, 0.333, 0.251) :
                  paletteIndex < 2.0 ? vec3(0.910, 0.925, 0.761) : vec3(0.396, 0.659, 0.651);
  vec3 paletteB = paletteIndex < 1.0 ? vec3(0.910, 0.925, 0.761) :
                  paletteIndex < 2.0 ? vec3(0.396, 0.659, 0.651) : vec3(0.475, 0.537, 0.427);
  vec3 film = mix(paletteA, paletteB, paletteBlend);
  float broad = 0.5 + 0.5 * sin(phase * 2.2 + foldB);
  float silver = pow(max(0.0, 1.0 - abs(sin(q.x * 2.3 - q.y * 1.6 + t * 0.16 + foldA * 0.35))), 18.0);
  float ribbon = pow(max(0.0, cos(q.x * 1.2 + q.y * 0.9 + t * 0.11)), 14.0);

  vec3 cream = vec3(0.910, 0.925, 0.761);
  vec3 col = mix(cream * 0.24, film, 0.38 + 0.62 * broad * uStrength);
  col = mix(col, cream, silver * uStrength * 0.30);
  col = mix(col, vec3(0.475, 0.537, 0.427), ribbon * uStrength * 0.18);
  col *= 0.58 + uStrength * 0.42;
  gl_FragColor = vec4(col, 1.0);
}`;

let liquidFieldShader;

function setup() {
  const holder = document.getElementById('canvas');
  createCanvas(holder.clientWidth, holder.clientHeight, WEBGL).parent(holder);
  pixelDensity(1);
  frameRate(30);
  liquidFieldShader = createShader(FULLSCREEN_VERTEX_SHADER, LIQUID_FIELD_FRAGMENT_SHADER);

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
    ['chrome', 'chrome-value', value => `${value}%`, value => { CHROME_STRENGTH = Number(value) / 100; }],
    ['field', 'field-value', value => `${value}%`, value => { FIELD_STRENGTH = Number(value) / 100; }],
    ['flow-speed', 'flow-speed-value', value => `${Number(value).toFixed(2)}×`, value => { FLOW_SPEED = Number(value); }],
    ['wave-opacity', 'wave-opacity-value', value => `${value}%`, value => { WAVE_ALPHA = round(Number(value) * 2.55); }],
    ['grain-opacity', 'grain-opacity-value', value => `${value}%`, value => { GRAIN_ALPHA = round(Number(value) * 2.55); }],
    ['white-opacity', 'white-opacity-value', value => `${value}%`, value => { WHITE_ALPHA = round(Number(value) * 2.55); }],
    ['grain-size', 'grain-size-value', value => Number(value).toFixed(2), value => { GRAIN_SIZE = Number(value); }],
    ['fade', 'fade-value', value => `${value}%`, value => { FADE_START = Number(value) / 100; }],
    ['grain', 'grain-value', value => grainCountFromControl(value) === 0 ? 'Off' : grainCountFromControl(value).toLocaleString(), value => { GRAINS = grainCountFromControl(value); }],
    ['white-particles', 'white-particles-value', value => Number(value) === 0 ? 'Off' : Number(value).toLocaleString(), value => { WHITE_PARTICLE_COUNT = Number(value); }]
  ];

  let timer;
  for (const [inputId, outputId, format, apply] of bindings) {
    const input = document.getElementById(inputId);
    const output = document.getElementById(outputId);
    input.addEventListener('input', () => {
      output.value = format(input.value);
      output.textContent = format(input.value);
      apply(input.value);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (inputId === 'white-particles') {
          buildWhiteWhirlpool();
        } else if (inputId !== 'white-opacity' && inputId !== 'chrome' && inputId !== 'field' && inputId !== 'flow-speed' && inputId !== 'grain-size') {
          newPiece(seed);
        }
      }, 180);
    });
  }

  document.getElementById('new-piece').addEventListener('click', () => {
    newPiece(floor(Math.random() * 1e9));
  });
  document.getElementById('save-image').addEventListener('click', () => {
    exportHighResJPG();
  });
}

function grainCountFromControl(value) {
  const fraction = Number(value) / 100;
  return Math.round(80000 * fraction * fraction);
}

async function exportHighResJPG() {
  if (exporting) return;
  exporting = true;
  const button = document.getElementById('save-image');
  const oldLabel = button.textContent;
  button.disabled = true;
  button.textContent = 'Rendering…';

  const oldDensity = pixelDensity();
  try {
    // Keep the logical canvas and camera unchanged; only increase its pixel density.
    pixelDensity(EXPORT_PIXELS / min(width, height));
    newPiece(seed);
    draw();

    const canvas = document.querySelector('#canvas canvas');
    const jpg = await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('JPG export failed')), 'image/jpeg', 0.98);
    });
    const taggedJpg = await addJpegDpi(jpg, 300);
    const url = URL.createObjectURL(taggedJpg);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tzins-wave-${seed}-300dpi.jpg`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error(error);
    alert('The high-resolution export failed. Try closing other tabs and saving again.');
  } finally {
    pixelDensity(oldDensity);
    exporting = false;
    newPiece(seed);
    draw();
    button.disabled = false;
    button.textContent = oldLabel;
  }
}

async function addJpegDpi(blob, dpi) {
  const jpg = new Uint8Array(await blob.arrayBuffer());
  if (jpg[0] !== 0xff || jpg[1] !== 0xd8) throw new Error('Invalid JPEG data');

  let offset = 2;
  while (offset + 4 < jpg.length && jpg[offset] === 0xff) {
    const marker = jpg[offset + 1];
    const length = (jpg[offset + 2] << 8) | jpg[offset + 3];
    if (marker === 0xe0 && jpg[offset + 4] === 0x4a && jpg[offset + 5] === 0x46 && jpg[offset + 6] === 0x49 && jpg[offset + 7] === 0x46) {
      jpg[offset + 11] = 1; // JFIF density units: dots per inch
      jpg[offset + 12] = (dpi >> 8) & 0xff;
      jpg[offset + 13] = dpi & 0xff;
      jpg[offset + 14] = (dpi >> 8) & 0xff;
      jpg[offset + 15] = dpi & 0xff;
      return new Blob([jpg], { type: 'image/jpeg' });
    }
    if (marker === 0xda || marker === 0xd9) break;
    offset += 2 + length;
  }

  // Insert a JFIF APP0 segment after SOI when the browser omitted one.
  const jfif = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10,
    0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
    (dpi >> 8) & 0xff, dpi & 0xff, (dpi >> 8) & 0xff, dpi & 0xff,
    0x00, 0x00
  ]);
  const result = new Uint8Array(jpg.length + jfif.length);
  result.set(jpg.subarray(0, 2), 0);
  result.set(jfif, 2);
  result.set(jpg.subarray(2), 2 + jfif.length);
  return new Blob([result], { type: 'image/jpeg' });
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
  buildWhiteWhirlpool();
}

function buildWhiteWhirlpool() {
  whiteParticles = [];
  randomSeed(seed + 991);
  const densityScale = exporting ? pixelDensity() * pixelDensity() : 1;
  const particleCount = Math.round(WHITE_PARTICLE_COUNT * densityScale);

  for (let i = 0; i < particleCount; i++) {
    const drift = createVector(randomGaussian(), randomGaussian(), randomGaussian()).normalize();
    whiteParticles.push({
      id: i,
      start: random(),
      speed: random(0.0012, 0.0022),
      angle: random(TWO_PI),
      drift
    });
  }
}

function pointOnSheet(t, across) {
  const location = ((t % 1) + 1) % 1 * STEPS;
  const i = floor(location) % STEPS;
  const j = (i + 1) % STEPS;
  const blend = location - floor(location);
  const a = samples[i];
  const b = samples[j];
  const radius = lerp(a.R, b.R, blend);
  const px = lerp(a.p.x, b.p.x, blend);
  const py = lerp(a.p.y, b.p.y, blend);
  const pz = lerp(a.p.z, b.p.z, blend);
  const nx = lerp(a.N.x, b.N.x, blend);
  const ny = lerp(a.N.y, b.N.y, blend);
  const nz = lerp(a.N.z, b.N.z, blend);

  return createVector(
    px + nx * radius * across,
    py + ny * radius * across,
    pz + nz * radius * across
  );
}

function drawWhiteWhirlpool(time, driftX, driftY) {
  const particleTime = frameCount;
  noFill();
  strokeWeight(whiteParticlePointSize());
  beginShape(POINTS);

  for (const particle of whiteParticles) {
    const progress = (particle.start + particleTime * particle.speed) % 1;
    const angle = particle.angle + progress * TWO_PI * 2.6;
    const orbit = 0.035 + progress * 0.38;
    const along = 0.5 + cos(angle) * orbit * 0.62 + progress * 0.06;
    const across = 0.48 + progress * 0.70 + sin(angle) * orbit * 0.32;
    const outside = max(0, across - 1);
    const position = pointOnSheet(along, min(across, 1));

    if (outside > 0) {
      const turbulence = (noise(particle.id * 0.013, particleTime * 0.006) - 0.5) * 18 * outside;
      position.add(p5.Vector.mult(particle.drift, outside * 58));
      position.add(turbulence, -turbulence * 0.55, turbulence * 0.35);
    }

    const flowed = flowLiquidPoint(position.x, position.y, position.z, time, min(across, 1), driftX, driftY);
    const alpha = WHITE_ALPHA * (0.65 + 0.35 * sin(progress * PI)) * max(0.3, 1 - outside * 0.55);
    stroke(255, alpha);
    vertex(flowed.x, flowed.y, flowed.z);
  }

  endShape();
}

function particlePointSize() {
  return GRAIN_SIZE * pixelDensity();
}

function liquidChromeColor(baseColor, x, y, z, nx, ny, nz, time) {
  const grazing = 1 - abs(nz);
  const flowPhase = x * 0.018 + y * 0.014 + z * 0.024 + time * 0.82 +
    sin(x * 0.027 - y * 0.021 + time * 0.38) * 1.15;
  const film = flowPhase + grazing * 2.35 + sin(nz * 2.2 + time * 0.22) * 0.35;
  const palettePosition = ((film * 0.18 + 0.5) % 1 + 1) % 1 * (PALETTE.length - 1);
  const paletteIndex = floor(palettePosition);
  const paletteTint = lerpColor(
    color(PALETTE[paletteIndex]),
    color(PALETTE[min(paletteIndex + 1, PALETTE.length - 1)]),
    palettePosition - paletteIndex
  );

  const reflection = 0.34 + 0.66 * (0.5 + 0.5 * cos(flowPhase * 0.56 + x * 0.012 - y * 0.009));
  const mixAmount = CHROME_STRENGTH * (0.38 + grazing * 0.62);
  const studioA = pow(max(0, cos(y * 0.032 + z * 0.024 + nx * 1.35 - ny * 0.82 + time * 0.52)), 24);
  const studioB = pow(max(0, 1 - abs(sin(x * 0.013 - y * 0.018 + z * 0.020 + time * 0.31))), 20);
  const silverGlint = 0.62 * studioA + 0.38 * studioB;

  const shade = 0.42 + reflection * 0.72;
  const chrome = lerpColor(baseColor, paletteTint, mixAmount);
  const cream = color(PALETTE[1]);
  const highlighted = lerpColor(chrome, cream, min(0.42, silverGlint * 0.42));
  return color(
    constrain(red(highlighted) * shade, 0, 255),
    constrain(green(highlighted) * shade, 0, 255),
    constrain(blue(highlighted) * shade, 0, 255),
    alpha(baseColor)
  );
}

function whiteParticlePointSize() {
  return particlePointSize() * 1.2;
}

function flowLiquidPoint(x, y, z, time, across, driftX, driftY) {
  const strength = 0.32 + 0.68 * across;
  const wave = sin(x * 0.012 + y * 0.009 + z * 0.006 - time * 0.72);
  const curl = cos(y * 0.014 - x * 0.008 + time * 0.43);
  return {
    x: x + wave * 18 * strength + driftX,
    y: y + curl * 14 * strength + driftY,
    z: z + wave * 24 * strength + curl * 10 * strength
  };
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
          WAVE_ALPHA * fadeAt(u) * modulation
        )
      );
    }

    sheetCols.push(row);
  }

  const LEVELS = [0.3, 0.6, 1.0];
  const buckets = {};

  const densityScale = exporting ? pixelDensity() * pixelDensity() : 1;
  const grainCount = Math.round(GRAINS * densityScale);
  for (let g = 0; g < grainCount; g++) {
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
          GRAIN_ALPHA * LEVELS[level] * fadeAt(layer / LAYERS)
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
  const chromeTime = millis() * 0.00082;

  shader(liquidFieldShader);
  liquidFieldShader.setUniform('uResolution', [width, height]);
  liquidFieldShader.setUniform('uTime', millis() * 0.001);
  liquidFieldShader.setUniform('uStrength', FIELD_STRENGTH);
  liquidFieldShader.setUniform('uFlowSpeed', FLOW_SPEED);
  noStroke();
  rectMode(CORNER);
  rect(-1, -1, 2, 2);
  resetShader();

  noStroke();
  const flowTime = millis() * 0.001 * FLOW_SPEED;
  const driftX = sin(flowTime * 0.22) * 28;
  const driftY = cos(flowTime * 0.17) * 18;

  for (let i = 0; i < STEPS; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % STEPS];
    const colorsA = sheetCols[i];
    const colorsB = sheetCols[(i + 1) % STEPS];

    beginShape(TRIANGLE_STRIP);

    for (let s = 0; s <= LAYERS; s++) {
      const u = s / LAYERS;
      const baseAx = a.p.x + a.N.x * a.R * u;
      const baseAy = a.p.y + a.N.y * a.R * u;
      const baseAz = a.p.z + a.N.z * a.R * u;
      const baseBx = b.p.x + b.N.x * b.R * u;
      const baseBy = b.p.y + b.N.y * b.R * u;
      const baseBz = b.p.z + b.N.z * b.R * u;
      const pa = flowLiquidPoint(baseAx, baseAy, baseAz, flowTime, u, driftX, driftY);
      const pb = flowLiquidPoint(baseBx, baseBy, baseBz, flowTime, u, driftX, driftY);

      fill(liquidChromeColor(colorsA[s], pa.x, pa.y, pa.z, a.N.x, a.N.y, a.N.z, chromeTime));
      vertex(pa.x, pa.y, pa.z);

      fill(liquidChromeColor(colorsB[s], pb.x, pb.y, pb.z, b.N.x, b.N.y, b.N.z, chromeTime));
      vertex(pb.x, pb.y, pb.z);
    }

    endShape();
  }

  noFill();
  strokeWeight(particlePointSize());

  for (const bucket of grain) {
    stroke(bucket.col);
    beginShape(POINTS);

    const points = bucket.pts;
    for (let k = 0; k < points.length; k += 3) {
      const flowed = flowLiquidPoint(points[k], points[k + 1], points[k + 2], flowTime, 1, driftX, driftY);
      vertex(flowed.x, flowed.y, flowed.z);
    }

    endShape();
  }

  drawWhiteWhirlpool(flowTime, driftX, driftY);
}

// N = new piece, S = save PNG (click the canvas first)
function keyPressed() {
  if (key === 'n' || key === 'N') {
    newPiece(floor(Math.random() * 1e9));
  }

  if (key === 's' || key === 'S') {
    exportHighResJPG();
  }
}

function windowResized() {
  const holder = document.getElementById('canvas');
  resizeCanvas(holder.clientWidth, holder.clientHeight);
}

// u in 0..1 -> colour along the gradient
function gradient(u) {
  const stops = PALETTE;
  const segment = u * (stops.length - 1);
  const i = min(floor(segment), stops.length - 2);

  return lerpColor(
    color(stops[i]),
    color(stops[i + 1]),
    segment - i
  );
}
