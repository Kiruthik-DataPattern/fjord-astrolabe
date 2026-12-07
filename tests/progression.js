'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { harness } = require('./harness');

const h = harness();
vm.createContext(h.sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8'), h.sandbox, { filename: 'game.js' });

function lockAll() {
  vm.runInContext('rigs.forEach(rig => { rig.locked = false; rig.lockTimer = 0; rig.rings.forEach(ring => { ring.angle = ring.target; }); });', h.sandbox);
  h.tick(80);
}

h.tick(10);
lockAll();
if (h.elements.get('level').textContent !== '2 / 2') {
  throw new Error('Level 1 did not lock: ' + h.elements.get('message').textContent);
}
h.tick(10);
lockAll();
if (!h.elements.get('message').textContent.includes('Both rigs locked')) {
  throw new Error('Completion missing: ' + h.elements.get('message').textContent);
}
console.log('progression ok - both rigs locked before dawn');
