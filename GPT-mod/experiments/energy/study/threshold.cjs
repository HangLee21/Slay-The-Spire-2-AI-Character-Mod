'use strict';
// Keep the comparison anchored to the archived 5/3 rules and old card table.
const fs=require('node:fs'),path=require('node:path');
require('./old5/threshold.cjs');
fs.copyFileSync(path.join(__dirname,'old5/换气四挡对照.json'),path.join(__dirname,'换气四挡对照.json'));
