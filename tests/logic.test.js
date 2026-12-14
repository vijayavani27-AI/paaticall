// Run with:  node tests/logic.test.js   (no dependencies)
const assert = require('assert');
require('../js/i18n.js'); require('../js/classify.js'); require('../js/logic.js');
const PC = globalThis.PaatiCall;
let n = 0;
function ok(name, fn) { fn(); n++; console.log('ok -', name); }

ok('classifier: english yes/no', () => {
  assert.strictEqual(PC.classify('q1', 'yes I took it').value, 'yes');
  assert.strictEqual(PC.classify('q2', "I didn't eat").value, 'no');
  assert.strictEqual(PC.classify('q2', 'not yet').value, 'no');
});
ok('classifier: tamil script and romanised', () => {
  assert.strictEqual(PC.classify('q1', 'ஆம், போட்டேன்').value, 'yes');
  assert.strictEqual(PC.classify('q2', 'சாப்பிடவில்லை').value, 'no');
  assert.strictEqual(PC.classify('q2', 'illai').value, 'no');
  assert.strictEqual(PC.classify('q1', 'aam').value, 'yes');
});
ok('classifier: pain question', () => {
  assert.strictEqual(PC.classify('q3', 'no pain').value, 'no');
  assert.strictEqual(PC.classify('q3', 'வலி இல்லை').value, 'no');
  assert.strictEqual(PC.classify('q3', 'no pain but I feel dizzy').value, 'unclear');   // conservative: keypad decides
  assert.strictEqual(PC.classify('q3', 'no pain but I fell').value, 'unclear');
  assert.strictEqual(PC.classify('q3', 'illai').value, 'no');
  assert.strictEqual(PC.classify('q3', 'I feel dizzy').value, 'yes');
  assert.strictEqual(PC.classify('q3', 'நான் கீழே விழுந்துட்டேன்').emergency, true);
  assert.strictEqual(PC.classify('q3', 'I fell down').value, 'yes');
});
ok('classifier: gibberish is unclear', () => {
  assert.strictEqual(PC.classify('q1', 'hmm weather is hot').value, 'unclear');
  assert.strictEqual(PC.classify('q1', '').value, 'unclear');
});
ok('status rules', () => {
  assert.strictEqual(PC.computeStatus({ q1: 'yes', q2: 'yes', q3: 'no' }), 'green');
  assert.strictEqual(PC.computeStatus({ q1: 'no', q2: 'yes', q3: 'no' }), 'amber');
  assert.strictEqual(PC.computeStatus({ q1: 'yes', q2: 'yes', q3: 'unclear' }), 'amber');
  assert.strictEqual(PC.computeStatus({ q1: 'yes', q2: 'yes', q3: 'yes' }), 'red');
  assert.strictEqual(PC.computeStatus({ q1: 'yes', q2: 'yes', q3: 'no', emergency: true }), 'red');
  assert.strictEqual(PC.computeStatus(null), 'missed');
});
ok('escalation ladder', () => {
  const elder = { id: 'e1' };
  const calls = [{ elderId: 'e1', date: '2026-12-01', status: 'missed' }];
  let s = PC.escalate(elder, calls[0], calls);
  assert.deepStrictEqual(s.map(x => x.kind + ':' + x.to), ['missed1:family']);
  calls.push({ elderId: 'e1', date: '2026-12-02', status: 'missed' });
  s = PC.escalate(elder, calls[1], calls);
  assert.deepStrictEqual(s.map(x => x.to).sort(), ['family', 'neighbour']);
  const red = { elderId: 'e1', date: '2026-12-03', status: 'red', answers: { q1: 'yes', q2: 'yes', q3: 'yes' } };
  s = PC.escalate(elder, red, calls.concat(red));
  assert.deepStrictEqual(s.map(x => x.kind + ':' + x.to), ['daily:family', 'red:neighbour']);
});
ok('dates, weekly summary, priority', () => {
  assert.strictEqual(PC.addDays('2026-12-31', 1), '2027-01-01');
  const calls = [
    { elderId: 'a', date: '2026-12-08', status: 'green', answers: { q1: 'yes', q2: 'yes', q3: 'no' } },
    { elderId: 'a', date: '2026-12-09', status: 'amber', answers: { q1: 'no', q2: 'yes', q3: 'no' } },
    { elderId: 'a', date: '2026-12-10', status: 'missed' }, { elderId: 'a', date: '2026-12-11', status: 'missed' }
  ];
  const w = PC.weekSummary(calls, 'a', '2026-12-14');
  assert.strictEqual(w.answered, 2); assert.strictEqual(w.med, 1); assert.strictEqual(w.missed, 2); assert.strictEqual(w.days.length, 7);
  assert.strictEqual(PC.priority(calls, 'a').action, 'a_visit');
  assert.strictEqual(PC.priority([], 'zzz').status, 'none');
});
console.log('\n' + n + ' test groups passed');
