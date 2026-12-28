'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const patch = require('./rules.cjs');
const adapt = require('./regression.cjs');
const training = path.resolve(__dirname, '../../../design/training');
const read = name => fs.readFileSync(path.join(training, name), 'utf8');
const load = createRequire(path.join(training, 'test_engine.cjs'));
const cards = require('../data/cards.json');
new Function(patch(read('engine.js')))();
new Function('require', adapt(read('test_engine.cjs')))(key => {
  if (key === './engine.js') return globalThis.LiuEngine;
  if (key === '../data/cards.json') return cards;
  return load(key);
});
