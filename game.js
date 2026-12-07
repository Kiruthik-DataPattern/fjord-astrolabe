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