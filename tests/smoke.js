'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { harness } = require('./harness');

const h = harness();
vm.createContext(h.sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8'), h.sandbox, { filename: 'game.js' });
h.tick(30);
vm.runInContext('input.left = true;', h.sandbox);
h.tick(60);
vm.runInContext('input.left = false; cycleRing(1); cycleRig(1); restartLevel();', h.sandbox);
h.tick(30);
const state = vm.runInContext('({ level: levelIndex, state: runState, ring: selectedRing, rig: selectedRig })', h.sandbox);
if (state.level !== 0 || state.state !== 'play' || state.ring !== 0 || state.rig !== 0) {
  throw new Error('Restart failed: ' + JSON.stringify(state));
}
console.log('smoke ok - rotation, selection and restart');
