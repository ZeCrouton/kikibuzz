import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/fluidite.js';
const { suivi, depart, MAX } = FLUIDITE;
const jouer = duree => { let p = MAX, garde = null; const s = suivi(p, { changer: x => { p = x; }, confirmer: x => { garde = x; } }); for (let i = 0; i < 1500; i++) s(duree(p, i)); return { p, garde }; };
test('un téléphone rapide garde le plus beau rendu', () => assert.deepEqual(jouer(() => .0167), { p: MAX, garde: null }));
test('quelques à-coups isolés ne changent rien', () => assert.equal(jouer((p, i) => i % 7 ? .0167 : .06).p, MAX));
test('un téléphone moyen descend juste ce qu’il faut, et on le retient', () => assert.deepEqual(jouer(p => [.012, .014, .016, .0165, .022, .026][p]), { p: 3, garde: 3 }));
test('un téléphone très lent finit au plus léger', () => assert.deepEqual(jouer(p => [.03, .036, .04, .05, .07, .09][p]), { p: 0, garde: 0 }));
test('écran bridé à 30 images par seconde : on revient au beau rendu sans rien retenir', () => assert.deepEqual(jouer(() => .0333), { p: MAX, garde: null }));
test('une absence n’est pas prise pour de la lenteur', () => assert.equal(jouer((p, i) => i % 50 ? .0167 : 5).p, MAX));
test('au lancement : palier retenu, un cran de mieux après une semaine, rien d’illisible', () => {
  assert.equal(depart(null), MAX); assert.equal(depart(null, 0, 2), 3);
  assert.equal(depart({ p: 1, t: 0 }, 1000), 1); assert.equal(depart({ p: 1, t: 0 }, 7e8), 2);
  for (const v of ['zut', { p: 9 }, { p: 1.5 }, { p: -1 }]) assert.equal(depart(v), MAX);
});
