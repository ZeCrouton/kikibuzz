import test from 'node:test';
import assert from 'node:assert/strict';
import { AntiEcho } from '../public/echo.js';
// Bruit rythmé comme de la parole
function parole(n, graine) { const y = new Float32Array(n); let s = graine, b = 0; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; b += ((s / 2147483647 - .5) - b) * .15; y[i] = b * Math.max(0, Math.sin(i / 48000 * (7 + graine % 3)) + .25) * 1.6; } return y; }
const force = (x, a, b) => Math.sqrt(x.subarray(a * 48000, b * 48000).reduce((s, v) => s + v * v, 0) / ((b - a) * 48000));
test('l\'écho du haut-parleur est coupé, la voix proche passe', () => {
  const N = 48000 * 16, hp = parole(N, 7), voix = parole(N, 12345), mic = new Float32Array(N), y = new Float32Array(N), f = new AntiEcho(48000), o = new Float32Array(128);
  for (let i = 0; i < N; i++) { if (i > 48000 * 10) hp[i] = 0; mic[i] = (i > 7000 ? hp[i - 7000] * .12 : 0) + (i > 48000 * 11 ? voix[i] * .3 : 0); }
  for (let i = 0; i + 128 <= N; i += 128) { f.bloc(mic.subarray(i, i + 128), hp.subarray(i, i + 128), o); y.set(o, i); }
  const echo = force(y, 5, 10), v = force(y, 13, 16);
  assert.ok(v > .04, `voix ${v}`); assert.ok(echo < v / 10, `écho ${echo}, voix ${v}`); assert.ok(y.every(x => Number.isFinite(x) && Math.abs(x) <= 1));
});
