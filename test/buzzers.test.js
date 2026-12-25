import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import '../public/buzzers.js';
const { NOMS, connu, attribuer } = globalThis.BUZZERS;

test('chaque buzzer a son fichier, sauf le classique', () => {
  for (const c of Object.keys(NOMS)) if (c !== 'classique') assert.ok(existsSync(new URL(`../public/buzzers/${c}.mp3`, import.meta.url)), c);
});
test('huit joueurs qui veulent le même buzzer en ont huit différents', () => {
  const pris = [];
  for (let i = 0; i < 8; i++) pris.push(attribuer('guitare', pris));
  assert.equal(pris[0], 'guitare');
  assert.equal(new Set(pris).size, 8);
  assert.ok(pris.every(connu));
});
test('un choix absent ou inconnu donne un buzzer libre', () => {
  for (const v of [undefined, '', 'toString', 3, null]) assert.equal(attribuer(v, ['classique']), 'projecteurs');
});
