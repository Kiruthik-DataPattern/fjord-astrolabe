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