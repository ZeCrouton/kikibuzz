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
test('voix de secours : codage, réseau irrégulier, silence non envoyé', async () => {
  const { Depart, Arrivee, code, decode } = await import('../public/echo.js');
  for (const v of [0, .003, -.02, .4, -.9]) assert.ok(Math.abs(decode(code(v)) - v) < .003 + Math.abs(v) * .04, `${v} ${decode(code(v))}`);
  for (const hz of [48000, 44100]) {
    const paquets = [], d = new Depart(hz, p => paquets.push(p)), x = Float32Array.from({ length: 128 * 1500 }, (_, i) => Math.sin(i / hz * 2 * Math.PI * 440) * .3);
    for (let i = 0; i < x.length; i += 128) d.bloc(x.subarray(i, i + 128));
    assert.ok(Math.abs(paquets.length - x.length / hz / .06) < 2);
    const a = new Arrivee(hz), y = new Float32Array(x.length); let k = 0;
    for (let i = 0; i < y.length; i += 128) { while (k < paquets.length && i / hz > k * .06 + (k % 3) * .03) a.recevoir(paquets[k++]); a.bloc(y.subarray(i, i + 128)); }
    const f = Math.sqrt(y.subarray(hz, 3 * hz).reduce((s, v) => s + v * v, 0) / (2 * hz)); assert.ok(f > .18 && f < .23, `niveau ${f}`);
    const avant = paquets.length; for (let i = 0; i < 400 * 6; i++) d.bloc(new Float32Array(128)); assert.ok(paquets.length - avant < 8);
  }
});
