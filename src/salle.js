// Une salle = un Durable Object : il tient la liste des joueurs et fait tourner la partie.
import { DurableObject } from 'cloudflare:workers';
import { Partie, Arret } from './partie.js';

const DUREE_SALLE = 12 * 3600e3, MAX_JOUEURS = 8, SILENCE_MAX = 15000;
const SALON_OUBLIE = 15 * 60e3; // une salle ouverte consomme le quota gratuit : on ferme celles qui ne jouent pas

export class Salle extends DurableObject {
  joueurs = new Map(); // jeton -> joueur, dans l'ordre d'arrivée
  suivantId = 1;
  reglages = { lieu: 'piece', longueur: 5 };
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
    ws.accept();
    if (!existe) {
      this.refuser(ws, 'Aucune partie avec ce code.');
      return new Response(null, { status: 101, webSocket: client });
    }
    let moi = null;
    setTimeout(() => { if (!moi) try { ws.close(4004, 'muet'); } catch {} }, 10000); // connexion ouverte sans entrer
    ws.addEventListener('message', e => {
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
    if (j) {
      const ancien = j.ws;
      j.ws = ws;
      if (ancien) try { ancien.close(4000, 'remplacé'); } catch {}
    } else {
      if (this.joueurs.size >= MAX_JOUEURS) { this.refuser(ws, 'La partie est complète (8 joueurs).'); return null; }
      const prises = new Set(this.liste().map(x => x.couleur));
      // Arrivé en cours de partie : il démarre avec le score le plus bas du moment
      const score = this.partie ? Math.min(...this.liste().map(x => x.score)) : 0;
      j = { jeton, id: this.suivantId++, ws, score, couleur: [0, 1, 2, 3, 4, 5, 6, 7].find(c => !prises.has(c)) };
      this.joueurs.set(jeton, j);
    }
    Object.assign(j, { nom, present: true, vu: Date.now() });
    this.activite = Date.now();
    this.veille ??= setInterval(() => this.surveiller(), 5000);
    this.diffuserEtat();
    this.partie?.presenceChangee();
    return j;
  }

  // Pendant une partie, l'absent garde sa place et son score ; au salon, il disparaît de la liste
  absent(j) {
    j.present = false;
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
    if (m.t !== 'quitter') this.activite = Date.now();
    if (m.t === 'quitter') {
      const ws = j.ws;
      this.absent(j);
      try { ws.close(1000, 'quitter'); } catch {}
    } else if (m.t === 'reglages' && j === this.hote() && !this.partie) {
      if (['piece', 'distance'].includes(m.lieu)) this.reglages.lieu = m.lieu;
      if ([5, 8].includes(m.longueur)) this.reglages.longueur = m.longueur;
      this.diffuserEtat();
    } else if (m.t === 'lancer' && j === this.hote() && !this.partie && this.presents().length > 1) {
      this.lancer(m.vues);
    } else {
      this.partie?.recevoir(j, m);
    }
  }

  async lancer(vues) {
    const propre = l => (Array.isArray(l) ? l.filter(Number.isInteger).slice(0, 500) : []);
    const partie = this.partie = new Partie({
      joueurs: () => this.liste(),
      diffuser: m => this.diffuser(m),
      longueur: this.reglages.longueur,
      vues: { qcm: propre(vues?.qcm), buzz: propre(vues?.buzz), bombe: propre(vues?.bombe) },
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
    const joueurs = this.liste().map(({ id, nom, couleur, score, present }) => ({ id, nom, couleur, score, present }));
    for (const j of this.presents()) this.envoyer(j.ws, { t: 'etat', toi: j.id, hote: hote?.id, joueurs, enJeu: !!this.partie, ...this.reglages });
  }
  diffuser(m) { const s = JSON.stringify(m); for (const j of this.presents()) try { j.ws.send(s); } catch {} }
  envoyer(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
  refuser(ws, texte) { this.envoyer(ws, { t: 'erreur', texte }); try { ws.close(4004, 'refus'); } catch {} }
}
