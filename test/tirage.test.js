import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/questions.js';
import '../public/voix.js';
import '../public/textes.js';
import '../public/tirage.js';
const { RESERVES, choisir, retenir, reunir, propre, question } = TIRAGE;
test('aucune question ne revient avant les trois quarts de la réserve', () => {
  for (const type of Object.keys(RESERVES)) {
    const R = RESERVES[type], suite = []; let vues = [];
    for (let k = 0; k < R.length * 6; k++) { const c = choisir(type, vues); suite.push(c); vues = retenir(vues, c); }
    assert.equal(new Set(suite.slice(0, R.length)).size, R.length);
    const vu = new Map(); suite.forEach((c, i) => { if (vu.has(c)) assert.ok(i - vu.get(c) >= Math.floor(R.length * .7), `${c} après ${i - vu.get(c)}`); vu.set(c, i); });
  }
});
test('le tirage est équitable : chaque question a la même chance', () => {
  for (const type of Object.keys(RESERVES)) {
    const n = new Map(), R = RESERVES[type], N = R.length * 400; for (let k = 0; k < N; k++) { const c = choisir(type, []); n.set(c, (n.get(c) ?? 0) + 1); }
    assert.ok(R.every(c => n.get(c) > 280 && n.get(c) < 520));
  }
});
test('à plusieurs, la question vue récemment par un seul joueur est écartée', () => {
  const [a, b, c] = RESERVES.buzz;
  assert.deepEqual(reunir([[a, b], [c, a]]).at(0), c); assert.ok(!reunir([[a], [b]]).includes(c));
  const tout = RESERVES.buzz, l = reunir([tout, [...tout].reverse()]);
  assert.equal(new Set(l).size, tout.length); assert.ok(l.indexOf(tout[0]) > tout.length / 2);
});
test('mémoire abîmée ou truquée ignorée', () => {
  assert.deepEqual(propre(null), []); assert.deepEqual(propre(['qcm:0', 'qcm:0', 'qcm:9999', 3, null, '__proto__:1']), ['qcm:0']);
  assert.ok(question('bombe:0')[0]);
});
