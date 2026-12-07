'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const REDUCE_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
canvas.width = W * DPR;
canvas.height = H * DPR;
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

const COLORS = {
  bg: '#0c171d', grid: '#14242b', ice: '#a8c7cc', iceDark: '#6f8f96',
  paper: '#dfe9ea', muted: '#8fa4a8', signal: '#e08a4f', good: '#79c7b5',
  ink: '#0f1b21', water: '#102028'
};
const TAU = Math.PI * 2;
const TOLERANCE = 0.11;
const ROTATE_SPEED = 1.5;
const LOCK_TIME = 0.9;
const DAWN_LIMIT = 75;

const LEVELS = [
  {
    name: 'Tutorial Floe',
    hint: 'W/S selects a ring, A/D rotates it. Match the orange notch.',
    dawn: 75,
    rigs: [{ x: 480, y: 268, rings: [{ angle: 3.1, target: 0.55 }, { angle: 5.4, target: 2.3 }] }],
    icebergs: [],
    friction: false
  },
  {
    name: 'Split Channel',
    hint: 'Two rigs. Zero-friction rings keep spinning after release.',
    dawn: 80,
    rigs: [
      { x: 300, y: 268, rings: [{ angle: 1.2, target: 3.3 }, { angle: 4.4, target: 5.7 }] },
      { x: 680, y: 268, rings: [{ angle: 5.6, target: 0.9 }, { angle: 2.5, target: 4.2 }] }
    ],
    icebergs: [{ x: 140, y: 78, speed: 22 }, { x: 620, y: 470, speed: -18 }],
    friction: true
  }
];

const dom = {
  level: document.getElementById('level'),
  locked: document.getElementById('locked'),
  dawn: document.getElementById('dawn'),
  score: document.getElementById('score'),
  rigState: document.getElementById('rigState'),
  friction: document.getElementById('friction'),
  message: document.getElementById('message'),
  restart: document.getElementById('restart')
};
const input = { left: false, right: false };
let levelIndex = 0;
let level = null;
let rigs = [];
let selectedRig = 0;
let selectedRing = 0;
let runState = 'play';
let score = 0;
let elapsed = 0;
let levelTime = 0;
let dawnLeft = DAWN_LIMIT;
let frictionZero = false;
let frictionClock = 0;
let calfClock = 7;
let banner = { text: '', timer: 0 };
let shake = 0;
let accumulator = 0;
let lastTime = 0;
let paused = false;
let hudClock = 0;
let audio = null;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function angDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
function formatTime(seconds) {
  const m = Math.floor(Math.max(0, seconds) / 60);
  const s = Math.max(0, seconds) - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
}
function setMessage(text) {
  dom.message.textContent = text;
  dom.message.classList.toggle('alert', /dawn|ice|drift|fail|lost/i.test(text));
}

function loadLevel(index) {
  levelIndex = index;
  level = LEVELS[index];
  levelTime = 0;
  dawnLeft = level.dawn;
  selectedRig = 0;
  selectedRing = 0;
  frictionZero = false;
  frictionClock = 0;
  calfClock = 7;
  runState = 'play';
  shake = 0;
  banner = { text: level.name, timer: 1.8 };
  rigs = level.rigs.map((rig) => ({
    x: rig.x,
    y: rig.y,
    locked: false,
    lockTimer: 0,
    rings: rig.rings.map((ring) => ({ angle: ring.angle, target: ring.target, vel: 0 }))
  }));
  setMessage(level.hint);
  syncHud();
}

function restartLevel() { loadLevel(levelIndex); }
function startRun() { score = 0; elapsed = 0; loadLevel(0); }

function lockedCount() { return rigs.filter((rig) => rig.locked).length; }

function syncHud() {
  dom.level.textContent = (levelIndex + 1) + ' / 2';
  dom.locked.textContent = lockedCount() + ' / ' + rigs.length;
  dom.dawn.textContent = Math.max(0, dawnLeft).toFixed(1);
  dom.score.textContent = String(score).padStart(4, '0');
  dom.rigState.textContent = 'Rig ' + String.fromCharCode(65 + selectedRig) + ': ring ' + (selectedRing + 1) +
    ' / ' + (rigs[selectedRig].locked ? 'locked' : 'unlocked');
  dom.friction.textContent = level.friction
    ? (frictionZero ? 'Zero friction - ring drifts' : 'High friction')
    : 'High friction';
  dom.friction.classList.toggle('zero', frictionZero);
}
function ensureAudio() {
  if (!audio) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) audio = new AudioCtor();
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function playTone(kind) {
  if (!audio) return;
  const presets = {
    lock: [720, 0.12, 'sine', 0.045],
    ice: [110, 0.2, 'sawtooth', 0.05],
    fail: [120, 0.22, 'sawtooth', 0.05],
    clear: [560, 0.2, 'triangle', 0.05]
  };
  const p = presets[kind];
  if (!p) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = p[2];
  osc.frequency.setValueAtTime(p[0], audio.currentTime);
  gain.gain.setValueAtTime(p[3], audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + p[1]);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + p[1]);
}

function cycleRing(direction) {
  const rig = rigs[selectedRig];
  selectedRing = (selectedRing + direction + rig.rings.length) % rig.rings.length;
  setMessage('Rig ' + String.fromCharCode(65 + selectedRig) + ': ring ' + (selectedRing + 1) + ' selected.');
}
function cycleRig(direction) {
  selectedRig = (selectedRig + direction + rigs.length) % rigs.length;
  selectedRing = 0;
  setMessage('Rig ' + String.fromCharCode(65 + selectedRig) + ' selected.');
}

window.addEventListener('keydown', (event) => {
  ensureAudio();
  if (event.code === 'KeyR') { restartLevel(); return; }
  if (event.code === 'KeyA' || event.code === 'ArrowLeft') input.left = true;
  if (event.code === 'KeyD' || event.code === 'ArrowRight') input.right = true;
  if (event.code === 'KeyW' || event.code === 'ArrowUp') { event.preventDefault(); cycleRing(-1); }
  if (event.code === 'KeyS' || event.code === 'ArrowDown') { event.preventDefault(); cycleRing(1); }
  if (event.code === 'KeyQ') cycleRig(-1);
  if (event.code === 'KeyE') cycleRig(1);
  if (event.code === 'Tab') { event.preventDefault(); cycleRig(1); }
});
window.addEventListener('keyup', (event) => {
  if (event.code === 'KeyA' || event.code === 'ArrowLeft') input.left = false;
  if (event.code === 'KeyD' || event.code === 'ArrowRight') input.right = false;
});
window.addEventListener('blur', () => { input.left = false; input.right = false; paused = true; });
window.addEventListener('focus', () => { paused = false; });
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * W / rect.width;
  let best = 0;
  let distance = Infinity;
  rigs.forEach((rig, index) => {
    const d = Math.abs(rig.x - x);
    if (d < distance) { distance = d; best = index; }
  });
  selectedRig = best;
  selectedRing = 0;
  setMessage('Rig ' + String.fromCharCode(65 + selectedRig) + ' selected.');
});
dom.restart.addEventListener('click', restartLevel);
function updateRotation(dt) {
  if (runState !== 'play') return;
  rigs.forEach((rig, rigIndex) => {
    rig.rings.forEach((ring, ringIndex) => {
      if (rig.locked) return;
      const selected = rigIndex === selectedRig && ringIndex === selectedRing;
      if (!selected) return;
      if (!frictionZero) {
        const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        ring.angle = (ring.angle + direction * ROTATE_SPEED * dt + TAU) % TAU;
        ring.vel = 0;
      } else {
        if (input.left) ring.vel -= 7.5 * dt;
        if (input.right) ring.vel += 7.5 * dt;
        ring.vel *= Math.max(0, 1 - 1.4 * dt);
        ring.angle = (ring.angle + ring.vel * dt + TAU) % TAU;
      }
    });
  });
}

function updateFriction(dt) {
  if (!level.friction || runState !== 'play') return;
  frictionClock += dt;
  if (frictionClock >= 9) {
    frictionClock = 0;
    frictionZero = !frictionZero;
    for (const rig of rigs) for (const ring of rig.rings) ring.vel = 0;
    setMessage(frictionZero ? 'Zero friction. Rings drift; counter-steer gently.' : 'High friction restored.');
  }
}

function updateIcebergs(dt) {
  if (runState !== 'play') return;
  for (const berg of level.icebergs) {
    berg.x += berg.speed * dt;
    if (berg.x < -90) berg.x = W + 90;
    if (berg.x > W + 90) berg.x = -90;
  }
  if (level.icebergs.length === 0) return;
  calfClock -= dt;
  if (calfClock <= 0) {
    calfClock = 7;
    const rig = rigs[selectedRig];
    const ring = rig.rings[selectedRing];
    ring.angle = (ring.angle + (Math.random() < 0.5 ? -0.22 : 0.22) + TAU) % TAU;
    shake = REDUCE_MOTION ? 0 : 1;
    playTone('ice');
    setMessage('Ice calved into the channel. The selected ring slipped.');
  }
}

function updateLocking(dt) {
  if (runState !== 'play') return;
  for (const rig of rigs) {
    if (rig.locked) continue;
    const aligned = rig.rings.every((ring) => Math.abs(angDiff(ring.angle, ring.target)) <= TOLERANCE);
    if (aligned) {
      rig.lockTimer += dt;
      if (rig.lockTimer >= LOCK_TIME) {
        rig.locked = true;
        score += 500;
        playTone('lock');
        setMessage('Rig ' + String.fromCharCode(65 + rigs.indexOf(rig)) + ' locked onto its bearings.');
      }
    } else {
      rig.lockTimer = 0;
    }
  }
  if (rigs.every((rig) => rig.locked)) completeLevel();
}

function updateDawn(dt) {
  if (runState !== 'play') return;
  dawnLeft -= dt;
  if (dawnLeft <= 0) {
    dawnLeft = 0;
    runState = 'fail';
    playTone('fail');
    setMessage('Dawn broke before the bearings locked. Press R to retry.');
  }
}

function completeLevel() {
  score += 1600 + Math.round(dawnLeft * 12);
  playTone('clear');
  if (levelIndex === 0) {
    loadLevel(1);
    setMessage('Split channel. Two rigs, and the rings lose friction.');
  } else {
    runState = 'complete';
    setMessage('Both rigs locked before dawn. Press R to run again.');
  }
}