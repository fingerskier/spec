const millivolts = Number(require('node:fs').readFileSync('output-mV.txt','utf8'))
require('node:assert/strict').ok(millivolts >= 4750 && millivolts <= 5250)
