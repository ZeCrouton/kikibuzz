// Déroulé d'une partie. Le serveur décide de tout et envoie des « scènes » datées :
// chaque téléphone les joue à la même heure commune. Aucun accès au réseau ici, pour pouvoir tester.
import '../public/questions.js';
import '../public/voix.js';
import '../public/textes.js';
import '../public/tirage.js';
import { trancher } from './arbitre.js';

const { MOTS, REGLES, BONSOIR, PARTI, VAINQUEUR, REVANCHE, RIEN, duree } = globalThis.TEXTES;
const TIRAGE = globalThis.TIRAGE;

export const PRESENTER = 1200;   // avance d'envoi d'une question, pour les connexions lentes
export const ENCHAINER = 300;    // avance des scènes sans enjeu de vitesse
export const RATTRAPAGE = 400;   // attend les buzz plus rapides mais arrivés plus tard
const MARGE = 600;               // retard réseau toléré en fin de chronomètre
const TOUS_REPONDENT = 10000, REPONSE_BUZZ = 5000, CHOIX_VICTIME = 6000, FIN_LECTURE = 4500;
const MECHE_MIN = 15000, MECHE_MAX = 60000, PASSAGE = 1100; // durée d'une bombe, tirée au hasard ; temps d'annonce du porteur suivant
const ANNONCE_BOMBE = 2600; // la grande annonce « Nouvelle bombe ! » ; la mèche ne s'allume qu'après

// Tant que tout le monde n'a pas joué, celui qui reçoit la bombe pour la première fois a au moins ce temps-là.
// Si la mèche a dû être rallongée pour ça, sa fin est retirée au hasard après le premier tour, pour rester imprévisible.
const PREMIER_TOUR = 20000, SURPRISE_MIN = 5000, SURPRISE_MAX = 30000;

export class Arret extends Error {}

// Chez Cloudflare, Date.now() peut rester figé entre deux messages et un minuteur peut sonner un peu tôt.
// Un minuteur échu fait donc avancer l'heure au moins jusqu'à son échéance.
export function creerHorloge({ lire = () => Date.now(), poser = setTimeout, retirer = clearTimeout } = {}) {
  let plancher = 0;
  const maintenant = () => Math.max(lire(), plancher);
  return {
    maintenant,
    minuter: (f, ms) => { const due = maintenant() + ms; return poser(() => { plancher = Math.max(plancher, due); f(); }, ms); },
    annuler: id => retirer(id),
  };
}

export class Partie {
  // joueurs() : tous les joueurs de la salle, dans l'ordre d'arrivée : {id, nom, score, present}
  constructor({ joueurs, diffuser, longueur = 5, vues = [], themes = [], hasard = Math.random, horloge = creerHorloge() }) {
    Object.assign(this, { joueurs, diffuser, longueur, hasard, horloge });
    this.themes = themes; // thèmes choisis par l'hôte ; vide : tous
    this.vues = vues; // clés des questions déjà vues par les joueurs, la plus récente en dernier
    this.numero = 0;
    this.finie = false;
    this.attentes = new Set();
  }

  // --- Outils
  tire(l) { return l[Math.floor(this.hasard() * l.length)]; }
  melange(l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(this.hasard() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; }
  presents() { return this.joueurs().filter(j => j.present); }
  joueur(id) { return this.joueurs().find(j => j.id === id); }
  gagne(j, n) { if (j) j.score = Math.max(0, j.score + n); }
  mot(cat) { const m = this.tire(MOTS[cat].filter(x => x !== this.dernier)); this.dernier = m; return m; }

  pioche(type) {
    const c = TIRAGE.choisir(type, this.vues, this.hasard, this.themes);
    this.vues = TIRAGE.retenir(this.vues, c);
    const [q, bonne, ...autres] = TIRAGE.question(c), r = this.melange([bonne, ...autres]);
    return { c, q, r, b: r.indexOf(bonne) };
  }

  scene(k, donnees = {}, avance = ENCHAINER) {
    const a = this.horloge.maintenant() + avance;
    this.derniere = { t: 'scene', k, a, scores: this.joueurs().map(j => [j.id, j.score]), ...donnees };
    this.diffuser(this.derniere);
    return a;
  }

  // La scène en cours, pour un joueur qui revient d'une coupure ; null si elle ne le concerne pas
  reprise(id) {
    const s = this.derniere;
    if (!s || !['qcm', 'question', 'buzz', 'voleur', 'passage', 'tour', 'scores', 'podium'].includes(s.k)) return null;
    return ['qcm', 'question'].includes(s.k) && !this.inscrits.has(id) ? null : s;
  }

  // Attend une échéance (renvoie 'temps'), ou que complet() soit vrai (renvoie 'complet'). recu(joueur, message) traite les messages.
  attendre(echeance, recu = () => {}, complet = () => false) {
    if (this.finie) return Promise.reject(new Arret());
    return new Promise((ok, ko) => {
      const o = { recu, verifier: () => { if (complet()) finir(ok, 'complet'); }, stop: () => finir(ko, new Arret()), avancer: h => { if (h < fin) armer(h); } };
      let fin, minuteur;
      const armer = h => { fin = h; this.horloge.annuler(minuteur); minuteur = this.horloge.minuter(() => finir(ok, 'temps'), Math.max(0, h - this.horloge.maintenant())); };
      const finir = (f, x) => { if (!this.attentes.delete(o)) return; this.horloge.annuler(minuteur); f(x); };
      this.attentes.add(o);
      this.attente = o;
      armer(echeance);
      o.verifier();
    });
  }
  pause(ms) { return this.attendre(this.horloge.maintenant() + ms); }

  recevoir(j, m) { for (const o of [...this.attentes]) { o.recu(j, m); o.verifier(); } }
  presenceChangee() { for (const o of [...this.attentes]) o.verifier(); }
  arreter() { this.finie = true; for (const o of [...this.attentes]) o.stop(); }

  // Temps de réponse annoncé par le téléphone, borné par ce que le serveur a vu passer
  temps(rt, ouverture, max) {
    const ecoule = this.horloge.maintenant() - ouverture;
    if (!Number.isFinite(rt)) rt = ecoule;
    return Math.round(Math.max(0, Math.min(max, ecoule + 150, Math.max(rt, ecoule - 2500))));
  }

  // Seul dans la salle : on attend une minute le retour des autres
  async assezDeMonde() {
    if (this.presents().length > 1) return;
    this.scene('attente');
    await this.attendre(this.horloge.maintenant() + 60000, () => {}, () => this.presents().length > 1);
    if (this.presents().length < 2) throw new Arret();
  }

  // --- Partie complète
  async jouer() {
    for (const j of this.joueurs()) j.score = 0;
    const bonsoir = this.tire(BONSOIR);
    this.scene('bonsoir', { mot: bonsoir }, PRESENTER);
    await this.pause(PRESENTER + 900 + duree(bonsoir) + 300);
    const parti = this.tire(PARTI);
    this.scene('parti', { mot: parti });
    await this.pause(ENCHAINER + duree(parti) + 300);
    const manches = [['Rapidité', () => this.rapidite()], ['Au buzzer', () => this.auBuzzer()], ['Vol de points', () => this.vol()], ['La bombe', () => this.bombe()]];
    let avant;
    for (const [k, [nom, jouer]] of manches.entries()) {
      avant = this.joueurs().map(j => [j.id, j.score]);
      await jouer();
      if (k === manches.length - 1) break;
      this.scene('scores', { nom, suivante: manches[k + 1][0], avant, mot: this.mot('scores') }, 400);
      await this.pause(400 + 6500);
    }
    const s = this.joueurs().map(j => j.score), egalite = s.filter(x => x === Math.max(...s)).length > 1;
    this.scene('podium', { avant, mots: egalite ? [REVANCHE] : [VAINQUEUR, REVANCHE] }, 500);
    await this.pause(11000);
  }

  async manche(nom) {
    await this.assezDeMonde();
    this.scene('manche', { nom });
    await this.pause(ENCHAINER + 900 + Math.max(2500, duree(REGLES[nom]) + 300));
  }

  // Tout le monde répond ; renvoie {q, r, b, res} avec res = [{id, ok, rt, v}]
  async tousRepondent() {
    await this.assezDeMonde();
    const { c, q, r, b } = this.pioche('qcm'), n = ++this.numero, lu = duree(q), rep = new Map();
    const inscrits = this.inscrits = new Set(this.presents().map(j => j.id));
    const ouverture = this.scene('qcm', { n, c, q, r, lu, duree: TOUS_REPONDENT }, PRESENTER) + lu + 150;
    await this.attendre(ouverture + TOUS_REPONDENT + MARGE, (j, m) => {
      if (m.t !== 'rep' || m.n !== n || !inscrits.has(j.id) || rep.has(j.id) || ![0, 1, 2, 3].includes(m.v)) return;
      rep.set(j.id, { v: m.v, rt: this.temps(m.rt, ouverture, TOUS_REPONDENT) });
      this.diffuser({ t: 'repondu', id: j.id });
    }, () => [...inscrits].every(id => rep.has(id) || !this.joueur(id)?.present));
    await this.pause(450);
    const res = [...inscrits].map(id => ({ id, ok: rep.get(id)?.v === b, rt: rep.get(id)?.rt ?? null, v: rep.get(id)?.v ?? null }));
    return { q, r, b, res };
  }
  // Une phrase par situation (à distance), et une seule pour tout le monde (même pièce)
  phrases(res) {
    const m = { bien: this.mot('bien'), rate: this.mot('rate'), tard: this.mot('tard') };
    m.tous = res.some(x => x.ok) ? this.mot('autre') : res.some(x => x.v !== null) ? m.rate : m.tard;
    return m;
  }
  async commenter(bilan) {
    const mots = this.phrases(bilan.res);
    this.scene('bilan', { ...bilan, mots });
    await this.pause(ENCHAINER + Math.max(2300, ...Object.values(mots).map(m => duree(m) + 400)));
  }

  async rapidite() {
    await this.manche('Rapidité');
    for (let k = 0; k < this.longueur; k++) {
      const bilan = await this.tousRepondent();
      for (const x of bilan.res) if (x.ok) this.gagne(this.joueur(x.id), Math.round(200 - x.rt / 100));
      await this.commenter(bilan);
    }
  }

  async vol() {
    await this.manche('Vol de points');
    for (let k = 0; k < this.longueur; k++) {
      const bilan = await this.tousRepondent();
      const bons = bilan.res.filter(x => x.ok && this.joueur(x.id)?.present).sort((a, b) => a.rt - b.rt);
      const premiers = bons.filter(x => x.rt === bons[0].rt), voleur = bons.length && this.tire(premiers).id;
      const cibles = this.presents().filter(j => j.id !== voleur).sort((a, b) => b.score - a.score).slice(0, 4).map(j => j.id);
      if (!bons.length || !cibles.length) { await this.commenter(bilan); continue; }
      this.scene('bilan', { ...bilan, premier: voleur });
      await this.pause(ENCHAINER + 1500);
      let victime = cibles[0], hasardee = false;
      if (cibles.length > 1) {
        const n = ++this.numero, a = this.scene('voleur', { n, id: voleur, cibles, duree: CHOIX_VICTIME });
        let choix = null;
        await this.attendre(a + CHOIX_VICTIME + MARGE, (j, m) => {
          if (m.t === 'rep' && m.n === n && j.id === voleur && choix === null && cibles[m.v] !== undefined) choix = m.v;
        }, () => choix !== null || !this.joueur(voleur)?.present);
        hasardee = choix === null;
        victime = cibles[choix ?? Math.floor(this.hasard() * cibles.length)];
      }
      const butin = Math.min(200, this.joueur(victime)?.score ?? 0), mot = butin ? this.mot('vol') : RIEN;
      this.gagne(this.joueur(victime), -butin);
      this.gagne(this.joueur(voleur), butin);
      this.scene('vol', { de: voleur, vers: victime, butin, mot, hasardee });
      await this.pause(ENCHAINER + Math.max(2500, duree(mot) + 400));
    }
  }

  async auBuzzer() {
    await this.manche('Au buzzer');
    for (let k = 0; k < this.longueur; k++) {
      await this.assezDeMonde();
      const { c, q, r, b } = this.pioche('buzz'), ms = duree(q) / q.length, total = q.length * ms + FIN_LECTURE;
      const inscrits = this.inscrits = new Set(this.presents().map(j => j.id)), hors = new Set(), fautes = [];
      const peut = id => inscrits.has(id) && !hors.has(id) && this.joueur(id)?.present;
      let e = 0, trouve = false;
      while (!trouve && [...inscrits].some(peut)) {
        const n = ++this.numero, buzz = [];
        const tard = this.joueurs().map(j => j.id).filter(id => !inscrits.has(id)); // arrivés en cours de question : pas de buzzer
        const a = this.scene('question', { n, c, q, ms, e, hors: [...hors, ...tard], tard }, e ? 700 : PRESENTER);
        await this.attendre(a + total - e + MARGE, (j, m) => {
          if (m.t !== 'buzz' || m.n !== n || !peut(j.id) || buzz.some(x => x.id === j.id)) return;
          buzz.push({ id: j.id, rt: this.temps(m.rt, a, total - e), arrivee: buzz.length + 1 });
          this.attente.avancer(this.horloge.maintenant() + RATTRAPAGE);
        }, () => ![...inscrits].some(peut) || [...inscrits].filter(peut).every(id => buzz.some(x => x.id === id)));
        const { gagnant, exaequo } = trancher(buzz, this.hasard);
        if (gagnant === null) break;
        e = Math.min(total, e + buzz.find(x => x.id === gagnant).rt);

        const nr = ++this.numero, ar = this.scene('buzz', { n: nr, id: gagnant, exaequo, q, r, fautes, duree: REPONSE_BUZZ }, 250);
        let v = null;
        await this.attendre(ar + REPONSE_BUZZ + MARGE, (j, m) => {
          if (m.t === 'rep' && m.n === nr && j.id === gagnant && v === null && [0, 1, 2, 3].includes(m.v)) v = m.v;
        }, () => v !== null || !this.joueur(gagnant)?.present);
        const parti = !this.joueur(gagnant)?.present;
        trouve = v === b;
        if (!(parti && v === null)) this.gagne(this.joueur(gagnant), trouve ? 250 : -100);
        if (trouve) {
          const mots = { bien: this.mot('bien'), tous: this.mot('autre') };
          this.scene('exact', { id: gagnant, q, r, v, b, mots });
          await this.pause(ENCHAINER + 1000 + Math.max(2100, duree(mots.bien) + 350, duree(mots.tous) + 350));
        } else {
          hors.add(gagnant);
          if (v !== null) fautes.push(v);
          const encore = [...inscrits].some(peut), mot = encore ? this.mot('autreRate') : null;
          this.scene('faux', { id: gagnant, v, mot });
          await this.pause(ENCHAINER + (mot ? Math.max(1200, duree(mot) + 100) : 1200));
        }
      }
      if (!trouve) {
        const mot = this.mot('tard');
        this.scene('personne', { q, r, b, mot });
        await this.pause(ENCHAINER + Math.max(2300, duree(mot) + 400));
      }
    }
  }

  async bombe() {
    await this.manche('La bombe');
    const maintenant = this.horloge.maintenant;
    const suivant = id => { const l = this.presents(), k = this.joueurs().findIndex(j => j.id === id); return (this.joueurs().slice(k + 1).find(j => j.present) ?? l[0])?.id; };
    let id = null;
    const total = this.longueur > 5 ? 6 : 4;
    for (let k = 0; k < total; k++) {
      await this.assezDeMonde();
      if (!this.joueur(id)?.present) id = this.tire(this.presents()).id;
      this.scene('meche', { numero: k + 1, total });
      await this.pause(ENCHAINER + ANNONCE_BOMBE - 200);
      let fin = maintenant() + MECHE_MIN + this.hasard() * (MECHE_MAX - MECHE_MIN), prolongee = false, explose = false, retenue = false;
      const servis = new Set(); // ceux qui ont déjà eu cette bombe
      // Annonce à qui passe la bombe, avant que sa question apparaisse
      const passer = async de => {
        const mot = this.mot('atoi');
        this.scene('passage', { id, de, suivant: suivant(id), mot }, 200);
        await this.pause(200 + Math.max(PASSAGE, duree(mot) + 100));
        if (!servis.has(id)) {
          servis.add(id);
          if (fin - maintenant() < PREMIER_TOUR) { retenue = true; fin = maintenant() + PREMIER_TOUR; }
        } else if (retenue) {
          retenue = false; prolongee = true;
          fin = maintenant() + SURPRISE_MIN + this.hasard() * (SURPRISE_MAX - SURPRISE_MIN);
        }
        // Une seule fois : celui qui la reçoit in extremis a le temps de lire et de répondre
        if (!prolongee && fin - maintenant() < 4000) { prolongee = true; fin = maintenant() + 5000; }
      };
      await passer(null);
      while (!explose) {
        if (!this.joueur(id)?.present) {
          const de = id;
          id = suivant(id);
          if (id === undefined) throw new Arret();
          await passer(de);
        }
        const { c, q, r, b } = this.pioche('bombe'), n = ++this.numero;
        let v = null;
        this.scene('tour', { n, c, id, suivant: suivant(id), q, r });
        const issue = await this.attendre(fin, (j, m) => {
          if (m.t === 'rep' && m.n === n && j.id === id && v === null && [0, 1, 2, 3].includes(m.v)) v = m.v;
        }, () => v !== null || !this.joueur(id)?.present);
        // C'est la fin du minuteur qui fait exploser, jamais une comparaison d'heures : sinon les questions défilent
        if (v === null) { explose = issue === 'temps'; continue; }
        this.scene('verdict', { id, v, ok: v === b }, 60);
        await this.pause(v === b ? 650 : 1100);
        if (v === b) { const de = id; id = suivant(id); await passer(de); } else if (maintenant() >= fin) explose = true;
      }
      this.gagne(this.joueur(id), -300);
      const mot = this.mot('boum');
      this.scene('boum', { id, mot, reste: total - k - 1 }, 150);
      await this.pause(150 + 900 + Math.max(2400, duree(mot) + 400));
      id = suivant(id);
    }
  }
}
