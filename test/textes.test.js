import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/questions.js';
import '../public/voix.js';
import '../public/textes.js';
const { cle, MOTS, REGLES, BONSOIR, PARTI, VAINQUEUR, REVANCHE, RIEN } = TEXTES, toutes = Object.values(QUESTIONS).flat();
test('chaque phrase et chaque question a sa voix', () => {
  const dites = [...Object.values(MOTS).flat(), ...Object.values(REGLES), ...BONSOIR, ...PARTI, VAINQUEUR, REVANCHE, RIEN, ...toutes.map(q => q[0])];
  assert.deepEqual(dites.filter(t => !VOIX[cle(t)]), []);
});
test('aucune question en double, quatre réponses différentes', () => {
  assert.equal(new Set(toutes.map(q => cle(q[0]))).size, toutes.length);
  for (const q of toutes) assert.equal(new Set(q.slice(1)).size, 4, q[0]);
});
