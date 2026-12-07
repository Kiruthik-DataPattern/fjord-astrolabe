'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { harness } = require('./harness');

const h = harness();
vm.createContext(h.sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8'), h.sandbox, { filename: 'game.js' });
h.tick(10);
vm.runInContext('dawnLeft = 0.05;', h.sandbox);
h.tick(10);
if (!h.elements.get('message').textContent.includes('Press R to retry')) {
  throw new Error('Dawn failure missing: ' + h.elements.get('message').textContent);
}
vm.runInContext('restartLevel();', h.sandbox);
const state = vm.runInContext('({ state: runState, dawn: dawnLeft })', h.sandbox);
if (state.state !== 'play' || state.dawn < 70) throw new Error('Recovery failed');
console.log('dawn ok - sunrise failure and restart');
