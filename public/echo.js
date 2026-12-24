// Anti-écho maison, pour Android. L'anti-écho du téléphone ferait passer tout le son au volume d'appel, trop faible.
// Entrée 0 : le micro. Entrée 1 : ce que joue le haut-parleur. Sortie : le micro, rendu presque muet quand il n'entend que le haut-parleur.
// 1) Soustraction : on apprend comment le son du haut-parleur revient dans le micro (filtre adaptatif en fréquence), et on le retire.
const PAS = .7, L = 512, T = 1024, H = 513;
const REV = Uint16Array.from({ length: T }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= (i >> b & 1) << (9 - b); return r; });
const COS = Float32Array.from({ length: L }, (_, i) => Math.cos(2 * Math.PI * i / T)), SIN = Float32Array.from({ length: L }, (_, i) => Math.sin(2 * Math.PI * i / T));
function fft(re, im, inverse) {
  for (let i = 0; i < T; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let m = 2; m <= T; m *= 2) for (let h = m / 2, pas = T / m, k = 0; k < T; k += m) for (let j = 0; j < h; j++) {
    const c = COS[j * pas], s = inverse ? SIN[j * pas] : -SIN[j * pas], u = k + j, v = u + h, a = re[v] * c - im[v] * s, b = re[v] * s + im[v] * c;
    re[v] = re[u] - a; im[v] = im[u] - b; re[u] += a; im[u] += b;
  }
  if (inverse) for (let i = 0; i < T; i++) { re[i] /= T; im[i] /= T; }
}
export class Soustraction {
  constructor(hz) {
    this.P = Math.ceil(.42 * hz / L); const t = () => Array.from({ length: this.P }, () => new Float32Array(H));
    this.xr = t(); this.xi = t(); this.wr = t(); this.wi = t(); this.somme = new Float32Array(H); this.tete = 0; this.tour = 0;
    this.avant = new Float32Array(L); this.re = new Float32Array(T); this.im = new Float32Array(T); this.er = new Float32Array(T); this.ei = new Float32Array(T);
    this.yy = this.dd = this.yd = this.ee = 1e-9; this.appris = 0; this.hz = hz;
  }
  // x : haut-parleur, d : micro, e : résultat ; blocs de 512
  bloc(x, d, e) {
    const { P, re, im, er, ei, somme } = this, h = this.tete = (this.tete + P - 1) % P;
    re.set(this.avant); re.set(x, L); im.fill(0); this.avant.set(x); fft(re, im);
    const X = this.xr[h], Y = this.xi[h]; for (let k = 0; k < H; k++) { somme[k] += re[k] * re[k] + im[k] * im[k] - X[k] * X[k] - Y[k] * Y[k]; X[k] = re[k]; Y[k] = im[k]; }
    re.fill(0); im.fill(0);
    for (let p = 0; p < P; p++) { const q = (h + p) % P, a = this.xr[q], b = this.xi[q], c = this.wr[p], s = this.wi[p]; for (let k = 0; k < H; k++) { re[k] += a[k] * c[k] - b[k] * s[k]; im[k] += a[k] * s[k] + b[k] * c[k]; } }
    for (let k = 1; k < L; k++) { re[T - k] = re[k]; im[T - k] = -im[k]; }
    fft(re, im, true);
    let xx = 0, yy = 0, dd = 0, yd = 0, ee = 0;
    for (let i = 0; i < L; i++) { const y = re[L + i], v = d[i] - y; er[i] = 0; er[L + i] = v; yy += y * y; dd += d[i] * d[i]; yd += y * d[i]; ee += v * v; xx += x[i] * x[i]; }
    const m = .75; this.yy = this.yy * m + yy; this.dd = this.dd * m + dd; this.yd = this.yd * m + yd; this.ee = this.ee * m + ee;
    const mieux = this.ee < this.dd; for (let i = 0; i < L; i++) e[i] = mieux ? er[L + i] : d[i];
    let actif = 0; for (let k = 2; k < 200; k++) actif += somme[k];
    if (actif < 1) return;
    // On apprend vite au début, puis seulement quand le micro ressemble à l'écho attendu : une voix proche ne doit pas dérégler le filtre
    this.appris += L / this.hz; const accord = Math.max(0, this.yd) ** 2 / (this.yy * this.dd + 1e-12);
    const mu = this.appris < 2.5 ? PAS : Math.min(PAS, .02 + PAS * accord * accord);
    // Déréglé pour de bon (le téléphone a changé de sortie, par exemple) : on repart de zéro
    this.pire = this.ee > this.dd * 2 && this.dd > .02 ? (this.pire ?? 0) + 1 : 0;
    if (this.pire > 30) { for (const w of [...this.wr, ...this.wi]) w.fill(0); this.appris = this.pire = 0; return; }
    ei.fill(0); fft(er, ei);
    for (let p = 0; p < P; p++) { const q = (h + p) % P, a = this.xr[q], b = this.xi[q], c = this.wr[p], s = this.wi[p]; for (let k = 0; k < H; k++) { const g = mu / (somme[k] + .5); c[k] += g * (a[k] * er[k] + b[k] * ei[k]); s[k] += g * (a[k] * ei[k] - b[k] * er[k]); } }
    for (let z = 0; z < 3; z++) {
      const p = this.tour = (this.tour + 1) % P, c = this.wr[p], s = this.wi[p]; re.fill(0); im.fill(0);
      for (let k = 0; k < H; k++) { re[k] = c[k]; im[k] = s[k]; if (k && k < L) { re[T - k] = c[k]; im[T - k] = -s[k]; } }
      fft(re, im, true); re.fill(0, L); im.fill(0); fft(re, im); for (let k = 0; k < H; k++) { c[k] = re[k]; s[k] = im[k]; }
    }
  }
}
// 2) Porte : ce qui reste de l'écho est presque coupé quand personne ne parle près du micro, puis la voix est mise au bon niveau.
export class Filtre {
  constructor(hz) {
    this.pas = 128 / hz; this.memoire = new Float32Array(Math.round(.35 / this.pas)); this.pos = 0; // l'écho revient jusqu'à 0,35 s après
    this.mic = 0; this.part = .5; this.fond = .0004; this.porte = 1; this.tenue = 0; this.niveau = 0; this.gain = 10;
    this.retard = new Float32Array(256); // le début d'un mot n'est pas mangé
  }
  bloc(x, ref, y) {
    let e = 0, r = 0; const n = x.length, dt = this.pas;
    for (let i = 0; i < n; i++) e += x[i] * x[i];
    if (ref) for (let i = 0; i < n; i++) r += ref[i] * ref[i];
    e = Math.sqrt(e / n); r = Math.sqrt(r / n);
    this.mic += (e - this.mic) * (e > this.mic ? .5 : .06);
    this.memoire[this.pos = (this.pos + 1) % this.memoire.length] = r;
    let fort = 0; for (const v of this.memoire) if (v > fort) fort = v;
    this.fond = Math.min(.01, this.mic < this.fond ? this.fond + (this.mic - this.fond) * .05 : this.fond * (1 + dt * .25) + 1e-8);
    const joue = fort > .006;
    if (joue) {
      // part : quelle fraction du haut-parleur revient dans le micro, apprise en continu. Bien au-dessus, c'est quelqu'un qui parle
      const q = Math.max(1e-4, (this.mic - this.fond) / fort);
      this.part *= Math.exp(q < this.part ? -.9 * dt : q < this.part * 2.5 ? 4 * dt : .12 * dt);
      this.part = Math.min(2, Math.max(.003, this.part));
    }
    const parle = this.mic > this.fond * 3 + .0003 && (!joue || this.mic > this.fond * 2 + this.part * fort * 1.9);
    if (parle) this.tenue = joue ? .16 : .35; else this.tenue -= dt;
    const ouvert = this.tenue > 0, but = ouvert ? 1 : joue ? .03 : .3;
    if (parle && this.mic > .0006) { this.niveau += (this.mic - this.niveau) * (this.niveau ? dt * 1.5 : 1); this.gain += (Math.min(45, Math.max(1, .13 / this.niveau)) - this.gain) * Math.min(1, dt * 4); }
    const R = this.retard, pente = (but > this.porte ? .35 : .1) / 1;
    const a = this.porte * this.gain, b = (this.porte += (but - this.porte) * pente) * this.gain;
    for (let i = 0; i < n; i++) { const v = R[i] * (a + (b - a) * i / n); y[i] = Math.abs(v) < .6 ? v : Math.sign(v) * (.6 + .38 * Math.tanh((Math.abs(v) - .6) / .38)); }
    R.copyWithin(0, n); R.set(x, R.length - n);
  }
}
// Les deux étapes à la suite, par petits blocs de 128
export class AntiEcho {
  constructor(hz) { this.s = new Soustraction(hz); this.f = new Filtre(hz); this.x = new Float32Array(L); this.d = new Float32Array(L); this.e = new Float32Array(L); this.n = 0; }
  bloc(mic, ref, y) {
    const n = this.n; this.f.bloc(this.e.subarray(n, n + 128), this.xprec?.subarray(n, n + 128), y);
    this.d.set(mic, n); if (ref) this.x.set(ref, n); else this.x.fill(0, n, n + 128);
    if ((this.n = (n + 128) % L) === 0) { this.s.bloc(this.x, this.d, this.e); (this.xprec ??= new Float32Array(L)).set(this.x); }
  }
}
// 3) Secours : quand deux téléphones ne se joignent pas directement, la voix passe par le serveur du jeu,
// en 16 kHz et un octet par échantillon (loi mu), par paquets de 60 ms, et seulement quand on parle.
const PAQUET = 960, MU = 255;
export const code = v => { const a = Math.min(1, Math.abs(v)), m = Math.round(Math.log1p(MU * a) / Math.log1p(MU) * 127); return v < 0 ? 128 + m : m; };
export const decode = o => { const a = Math.expm1((o & 127) / 127 * Math.log1p(MU)) / MU; return o > 127 ? -a : a; };
export class Depart {
  constructor(hz, envoyer) { this.r = hz / 16000; this.envoyer = envoyer; this.t = 0; this.a = this.b = this.c = this.d = this.der = 0; this.k = 1 - Math.exp(-2 * Math.PI * 6500 / hz); this.p = new Uint8Array(PAQUET); this.n = 0; this.e = 0; this.reste = 0; }
  bloc(x) {
    for (const v of x) {
      this.a += (v - this.a) * this.k; this.b += (this.a - this.b) * this.k; const w = this.b;
      if ((this.t += 1) >= this.r) { this.t -= this.r; const u = w + (this.der - w) * this.t; this.p[this.n++] = code(u); this.e += u * u;
        if (this.n === PAQUET) { if (Math.sqrt(this.e / PAQUET) > .006) this.reste = 6; if (this.reste-- > 0) this.envoyer(this.p.slice()); this.n = this.e = 0; } }
      this.der = w;
    }
  }
}
export class Arrivee {
  constructor(hz) { this.r = 16000 / hz; this.m = new Float32Array(16384); this.w = 0; this.l = 0; this.joue = false; this.g = 0; }
  recevoir(o) { for (const v of o) this.m[this.w++ & 16383] = decode(v); if (this.w - this.l > 8000) this.l = this.w - 2400; } // plus d'une demi-seconde de retard : on rattrape
  bloc(y) {
    if (!this.joue && this.w - this.l >= 1920) this.joue = true; // 120 ms d'avance avant de jouer
    for (let i = 0; i < y.length; i++) {
      if (this.joue && this.l + 2 >= this.w) this.joue = false;
      this.g += ((this.joue ? 1 : 0) - this.g) * .02;
      if (!this.joue) { y[i] = 0; continue; }
      const j = Math.floor(this.l), f = this.l - j; y[i] = (this.m[j & 16383] * (1 - f) + this.m[j + 1 & 16383] * f) * this.g; this.l += this.r;
    }
  }
}
if (globalThis.registerProcessor) {
  registerProcessor('depart', class extends AudioWorkletProcessor { d = new Depart(sampleRate, p => this.port.postMessage(p, [p.buffer])); process([[x]]) { if (x) this.d.bloc(x); return true; } });
  registerProcessor('arrivee', class extends AudioWorkletProcessor { a = new Arrivee(sampleRate); constructor() { super(); this.port.onmessage = e => this.a.recevoir(e.data); } process(_, [[y]]) { this.a.bloc(y); return true; } });
}
if (globalThis.registerProcessor) registerProcessor('anti-echo', class extends AudioWorkletProcessor {
  filtre = new AntiEcho(sampleRate);
  process([mic, ref], [[y]]) { if (mic[0]) this.filtre.bloc(mic[0], ref[0], y); return true; }
});
