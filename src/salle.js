// Une salle = un Durable Object : il tient la liste des joueurs et fait tourner la partie.
import { DurableObject } from 'cloudflare:workers';
import { Partie, Arret } from './partie.js'; // charge aussi TIRAGE
import '../public/buzzers.js';

const DUREE_SALLE = 12 * 3600e3, MAX_JOUEURS = 8, SILENCE_MAX = 15000;
const SALON_OUBLIE = 15 * 60e3; // une salle ouverte consomme le quota gratuit : on ferme celles qui ne jouent pas

export class Salle extends DurableObject {
  joueurs = new Map(); // jeton -> joueur, dans l'ordre d'arrivée
  suivantId = 1;
  reglages = { lieu: 'piece', longueur: 5, themes: [] };
  partie = null;
  veille = null;
  activite = Date.now(); // dernière chose faite au salon

  async ouvrir() {
    if (await this.ctx.storage.get('cree')) return false;
    await this.ctx.storage.put('cree', Date.now());
    await this.ctx.storage.setAlarm(Date.now() + DUREE_SALLE);
    return true;
  }
  async alarm() {
    if (this.joueurs.size) return this.ctx.storage.setAlarm(Date.now() + 3600e3);
    await this.ctx.storage.deleteAll();
  }

  async fetch() {
    const existe = !!(await this.ctx.storage.get('cree'));
    const [client, ws] = Object.values(new WebSocketPair());
    ws.binaryType = 'arraybuffer';
    ws.accept();
    if (!existe) {
      this.refuser(ws, 'Aucune partie avec ce code.');
      return new Response(null, { status: 101, webSocket: client });
    }
    let moi = null;
    setTimeout(() => { if (!moi) try { ws.close(4004, 'muet'); } catch {} }, 10000); // connexion ouverte sans entrer
    ws.addEventListener('message', e => {
      if (typeof e.data !== 'string') { if (moi && moi.ws === ws) this.relayer(moi, e.data); return; }
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'sync') {
        if (moi) moi.vu = Date.now();
        return this.envoyer(ws, { t: 'sync', c: m.c, s: Date.now() });
      }
      if (m.t === 'entrer' && !moi) { moi = this.entrer(ws, m); return; }
      if (moi && moi.ws === ws) this.recevoir(moi, m);
    });
    const partir = () => { if (moi && moi.ws === ws) this.absent(moi); };
    ws.addEventListener('close', partir);
    ws.addEventListener('error', partir);
    return new Response(null, { status: 101, webSocket: client });
  }

  liste() { return [...this.joueurs.values()]; }
  presents() { return this.liste().filter(j => j.present); }
  hote() { return this.presents()[0]; }

  entrer(ws, m) {
    const jeton = String(m.jeton || '').slice(0, 64);
    const nom = String(m.nom || '').replace(/[<>&"'`]/g, '').trim().slice(0, 10);
    if (!jeton || !nom) { this.refuser(ws, 'Il faut un prénom.'); return null; }
    let j = this.joueurs.get(jeton);
    const revient = !!j;
    if (j) {
      const ancien = j.ws;
      j.ws = ws;
      if (ancien) try { ancien.close(4000, 'remplacé'); } catch {}
    } else {
      if (this.joueurs.size >= MAX_JOUEURS) { this.refuser(ws, 'La partie est complète (8 joueurs).'); return null; }
      const prises = new Set(this.liste().map(x => x.couleur));
      // Arrivé en cours de partie : il démarre avec le score le plus bas du moment
      const score = this.partie ? Math.min(...this.liste().map(x => x.score)) : 0;
      const buzzer = globalThis.BUZZERS.attribuer(m.buzzer, this.liste().map(x => x.buzzer));
      j = { jeton, id: this.suivantId++, ws, score, buzzer, couleur: [0, 1, 2, 3, 4, 5, 6, 7].find(c => !prises.has(c)) };
      this.joueurs.set(jeton, j);
    }
    Object.assign(j, { nom, present: true, vocal: false, micro: false, vu: Date.now(), vues: globalThis.TIRAGE.propre(m.vues) });
    this.activite = Date.now();
    this.veille ??= setInterval(() => this.surveiller(), 5000);
    this.diffuserEtat();
    const scene = revient && this.partie?.reprise(j.id);
    if (scene) this.envoyer(ws, scene);
    this.partie?.presenceChangee();
    return j;
  }

  // Pendant une partie, l'absent garde sa place et son score ; au salon, il disparaît de la liste
  absent(j) {
    j.present = j.vocal = j.micro = false;
    j.ws = null;
    if (!this.partie) this.joueurs.delete(j.jeton);
    if (!this.presents().length) {
      this.partie?.arreter();
      this.joueurs.clear();
      clearInterval(this.veille); this.veille = null;
      return;
    }
    this.diffuserEtat();
    this.partie?.presenceChangee();
  }

  surveiller() {
    if (!this.partie && Date.now() - this.activite > SALON_OUBLIE) {
      for (const j of this.presents()) { const ws = j.ws; this.absent(j); this.refuser(ws, 'Salle fermée après 15 minutes sans jouer.'); }
      return;
    }
    for (const j of this.presents()) {
      if (Date.now() - j.vu <= SILENCE_MAX) continue;
      const ws = j.ws;
      this.absent(j);
      try { ws.close(4001, 'silence'); } catch {}
    }
  }

  recevoir(j, m) {
    j.vu = Date.now();
    if (!['quitter', 'vues', 'rtc'].includes(m.t)) this.activite = Date.now();
    if (m.t === 'quitter') {
      const ws = j.ws;
      this.absent(j);
      try { ws.close(1000, 'quitter'); } catch {}
    } else if (m.t === 'reglages' && j === this.hote() && !this.partie) {
      if (['piece', 'distance'].includes(m.lieu)) this.reglages.lieu = m.lieu;
      if (this.reglages.lieu === 'piece') for (const x of this.liste()) x.vocal = x.micro = false;
      if ([5, 8].includes(m.longueur)) this.reglages.longueur = m.longueur;
      if (Array.isArray(m.themes)) this.reglages.themes = globalThis.TIRAGE.propresThemes(m.themes);
      this.diffuserEtat();
    } else if (m.t === 'lancer' && j === this.hote() && !this.partie && this.presents().length > 1) {
      this.lancer();
    } else if (m.t === 'buzzer') {
      if (globalThis.BUZZERS.connu(m.c) && !this.liste().some(x => x !== j && x.buzzer === m.c)) j.buzzer = m.c;
      this.diffuserEtat(); // même refusé : la liste du joueur revient à son vrai buzzer
    } else if (m.t === 'vues') {
      j.vues = globalThis.TIRAGE.propre(m.vues);
    } else if (m.t === 'vocal' && this.reglages.lieu === 'distance') {
      j.vocal = !!m.on;
      j.micro = !!(m.on && m.micro);
      this.diffuserEtat();
    } else if (m.t === 'rtc' && this.reglages.lieu === 'distance') {
      // Mise en relation de deux téléphones pour le vocal : le serveur passe le mot sans le lire, le son ne passe pas par lui
      const s = JSON.stringify({ t: 'rtc', de: j.id, d: m.d }), a = this.presents().find(x => x.id === m.a);
      if (a && a !== j && a.vocal && j.vocal && s.length < 20000) try { a.ws.send(s); } catch {}
    } else {
      this.partie?.recevoir(j, m);
    }
  }

  // Voix de secours, quand deux téléphones ne se joignent pas directement : le paquet est passé aux destinataires, rien n'est gardé
  relayer(j, b) {
    const t = Date.now();
    j.jetons = Math.min(40, (j.jetons ?? 40) + (t - (j.passe ?? t)) / 1000 * 25); j.passe = t; // 17 paquets par seconde en parlant ; au-delà de 25, on jette
    if (!j.vocal || !(b instanceof ArrayBuffer) || b.byteLength > 1100 || b.byteLength < 4 || j.jetons < 1) return;
    j.jetons--; j.vu = t;
    const o = new Uint8Array(b), n = o[0], debut = 1 + n * 2;
    if (!n || n >= MAX_JOUEURS || debut >= o.length) return;
    const ids = new Set(Array.from({ length: n }, (_, i) => o[1 + i * 2] << 8 | o[2 + i * 2])), p = new Uint8Array(o.length - debut + 2);
    p[0] = j.id >> 8; p[1] = j.id & 255; p.set(o.subarray(debut), 2);
    for (const a of this.presents()) if (a !== j && a.vocal && ids.has(a.id)) try { a.ws.send(p); } catch {}
  }

  async lancer() {
    const partie = this.partie = new Partie({
      joueurs: () => this.liste(),
      diffuser: m => this.diffuser(m),
      longueur: this.reglages.longueur,
      themes: this.reglages.themes,
      vues: globalThis.TIRAGE.reunir(this.presents().map(j => j.vues)), // ce que chacun a déjà vu, pas seulement l'hôte
    });
    this.diffuserEtat();
    try {
      await partie.jouer();
    } catch (e) {
      if (!(e instanceof Arret)) console.error(e);
    }
    partie.arreter();
    this.partie = null;
    this.activite = Date.now();
    for (const j of this.liste()) if (!j.present) this.joueurs.delete(j.jeton);
    this.diffuserEtat();
  }

  diffuserEtat() {
    const hote = this.hote();
    const joueurs = this.liste().map(({ id, nom, couleur, score, present, vocal, micro, buzzer }) => ({ id, nom, couleur, score, present, vocal, micro, buzzer }));
    for (const j of this.presents()) this.envoyer(j.ws, { t: 'etat', toi: j.id, hote: hote?.id, joueurs, enJeu: !!this.partie, ...this.reglages });
  }
  diffuser(m) { const s = JSON.stringify(m); for (const j of this.presents()) try { j.ws.send(s); } catch {} }
  envoyer(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
  refuser(ws, texte) { this.envoyer(ws, { t: 'erreur', texte }); try { ws.close(4004, 'refus'); } catch {} }
}
