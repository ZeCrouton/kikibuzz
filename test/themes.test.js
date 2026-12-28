import test from 'node:test';
import assert from 'node:assert/strict';
import { Partie } from '../src/partie.js';
const { RESERVES, DE_THEME, choisir, retenir, propresThemes, nomThemes } = TIRAGE;
test('chaque question à quatre choix a un thème et un seul', () => {
  const l = Object.values(THEMES).flatMap(([, p]) => p.split(' ').reduce((n, x) => { const [a, b = a] = x.split('-').map(Number); return n + b - a + 1; }, 0));
  assert.equal(l.reduce((a, b) => a + b), QUESTIONS.qcm.length);
  assert.deepEqual([...DE_THEME.keys()].sort(), [...RESERVES.qcm].sort());
});
test('une partie normale tient dans un seul thème, sans question en double', () => {
  for (const t of Object.keys(THEMES)) for (const deja of [[], RESERVES.qcm]) {
    let vues = deja; const vu = new Set();
    for (let k = 0; k < 16; k++) { const c = choisir('qcm', vues, Math.random, [t]); assert.equal(DE_THEME.get(c), t); assert.ok(!vu.has(c), `${t} ${c}`); vu.add(c); vues = retenir(vues, c); }
  }
});
test('à la bombe : jamais un thème écarté, et des questions du thème choisi', () => {
  let vues = [], n = 0;
  for (let k = 0; k < 400; k++) { const c = choisir('bombe', vues, Math.random, ['geo', 'cuisine']); vues = retenir(vues, c); if (DE_THEME.has(c)) { n++; assert.ok(['geo', 'cuisine'].includes(DE_THEME.get(c))); } }
  assert.ok(n > 10);
});
test('au buzzer, les thèmes ne changent rien', () => { assert.ok(RESERVES.buzz.includes(choisir('buzz', [], Math.random, ['tv']))); });
test('choix abîmé ou truqué ignoré ; tout cocher revient à tous les thèmes', () => {
  assert.deepEqual(propresThemes(null), []); assert.deepEqual(propresThemes(['tv', 'x', 3, '__proto__', 'films', 'tv']), ['films', 'tv']);
  assert.deepEqual(propresThemes(Object.keys(THEMES)), []);
  assert.equal(nomThemes([]), 'Tous les thèmes'); assert.equal(nomThemes(['films', 'tv', 'sport']), 'Films et séries, TV et 1 autre');
});
test('à plusieurs, la partie suit les thèmes du salon', () => {
  const p = new Partie({ joueurs: () => [], diffuser() {}, themes: ['mecanique'] });
  for (let k = 0; k < 30; k++) assert.equal(DE_THEME.get(p.pioche('qcm').c), 'mecanique');
});
