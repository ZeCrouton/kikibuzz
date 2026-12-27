import test from 'node:test';
import assert from 'node:assert/strict';
import { calculerDecalage } from '../public/synchro.js';
import { trancher } from '../src/arbitre.js';
import { Partie, Arret, creerHorloge } from '../src/partie.js';

// Horloge virtuelle : une partie de cinq minutes se joue en un instant
function horlogeVirtuelle() {
  let t = 1e6, n = 0; const file = new Map();
  return {
    maintenant: () => t, minuter: (f, ms) => { file.set(++n, { f, t: t + ms }); return n; }, annuler: id => file.delete(id),
    async derouler(fini) {
      for (let k = 0; k < 2e5 && !fini(); k++) {
        await new Promise(r => setImmediate(r));
        const [id, o] = [...file].sort((a, b) => a[1].t - b[1].t || a[0] - b[0])[0] ?? [];
        if (!o) { if (fini()) return; continue; }
        file.delete(id); t = Math.max(t, o.t); o.f();
      }
      assert.ok(fini(), 'la partie doit se terminer');
    },
  };
}
// Fait jouer des joueurs ; joue(joueur, scene) renvoie {v|buzz, rt} ou null
async function simuler({ nb = 3, longueur = 5, joue, surScene = () => {} }) {
  const h = horlogeVirtuelle(), scenes = [], joueurs = Array.from({ length: nb }, (_, i) => ({ id: i + 1, nom: 'J' + (i + 1), score: 0, present: true }));
  const partie = new Partie({
    joueurs: () => joueurs, longueur, horloge: h,
    diffuser: m => {
      if (m.t !== 'scene') return;
      scenes.push(structuredClone(m)); surScene(m, joueurs, partie, h);
      const bonne = m.r && Object.values(globalThis.QUESTIONS).flat().find(x => x[0] === m.q)?.[1], b = m.r?.indexOf(bonne);
      for (const j of joueurs) {
        if (!j.present || !m.n) continue;
        if (['tour', 'voleur', 'buzz'].includes(m.k) && m.id !== j.id) continue;
        if (m.k === 'question' && m.hors.includes(j.id)) continue;
        const c = joue(j, m, b); if (!c) continue;
        const ouverture = m.a + (m.k === 'qcm' ? m.lu + 150 : 0);
        h.minuter(() => partie.recevoir(j, m.k === 'question' ? { t: 'buzz', n: m.n, rt: c.rt } : { t: 'rep', n: m.n, v: c.v, rt: c.rt }), ouverture - h.maintenant() + c.rt + (c.retard ?? 0));
      }
    },
  });
  let fini = false, erreur = null;
  partie.jouer().catch(e => { erreur = e; }).finally(() => { fini = true; });
  await h.derouler(() => fini);
  if (erreur && !(erreur instanceof Arret)) throw erreur;
  return { scenes, joueurs, erreur, de: k => scenes.filter(s => s.k === k) };
}

test('le décalage d\'horloge vient de la mesure la plus rapide', () => {
  const r = calculerDecalage([{ envoi: 0, serveur: 5400, retour: 600 }, { envoi: 1000, serveur: 6020, retour: 1040 }]);
  assert.equal(r.decalage, 5000); assert.equal(r.precision, 20);
  assert.equal(calculerDecalage([]), null);
});
test('le plus rapide gagne, égalité tirée au sort', () => {
  assert.equal(trancher([{ id: 'a', rt: 900 }, { id: 'b', rt: 700 }]).gagnant, 'b');
  const b = [{ id: 'a', rt: 500 }, { id: 'b', rt: 500 }];
  assert.equal(trancher(b, () => 0.9).gagnant, 'b'); assert.equal(trancher(b, () => 0).exaequo, true);
  assert.equal(trancher([]).gagnant, null);
});
test('partie complète : quatre manches, podium, bon nombre de questions', async () => {
  const s = await simuler({ joue: (j, m, b) => ({ v: Math.random() < .7 ? b : 0, rt: 500 + Math.random() * 3000 }) });
  assert.equal(s.erreur, null);
  assert.deepEqual(s.de('manche').map(x => x.nom), ['Rapidité', 'Au buzzer', 'Vol de points', 'La bombe']);
  assert.deepEqual(s.de('scores').map(x => [x.nom, x.suivante]), [['Rapidité', 'Au buzzer'], ['Au buzzer', 'Vol de points'], ['Vol de points', 'La bombe']]);
  assert.equal(s.de('qcm').length, 10); assert.equal(s.de('boum').length, 4); assert.equal(s.de('podium').length, 1);
  assert.ok(s.joueurs.every(j => j.score >= 0));
});
test('partie normale : 8 questions par manche et 6 bombes', async () => {
  const s = await simuler({ nb: 8, longueur: 8, joue: (j, m, b) => ({ v: b, rt: 900 }) });
  assert.equal(s.de('qcm').length, 16); assert.equal(s.de('boum').length, 6);
});
test('personne ne touche à rien : la partie va au bout sans points', async () => {
  const s = await simuler({ joue: () => null });
  assert.equal(s.erreur, null); assert.equal(s.de('personne').length, 5);
  assert.ok(s.joueurs.every(j => j.score === 0));
});
test('un buzz plus rapide mais retardé par le réseau gagne', async () => {
  const s = await simuler({ nb: 2, joue: (j, m, b) => m.k === 'question' ? (j.id === 1 ? { rt: 1000 } : { rt: 900, retard: 300 }) : { v: b, rt: 400 } });
  assert.ok(s.de('buzz').every(x => x.id === 2));
});
test('au buzzer, une erreur bloque le joueur et la question reprend où elle en était', async () => {
  const s = await simuler({ nb: 2, joue: (j, m, b) => m.k === 'question' ? { rt: j.id === 1 ? 1000 : 2000 } : m.k === 'buzz' && j.id === 1 ? { v: (b + 1) % 4, rt: 300 } : { v: b, rt: 300 } });
  const [q1, q2] = s.de('question');
  assert.deepEqual(q2.hors, [1]); assert.equal(q2.e, 1000); assert.equal(q2.q, q1.q);
  assert.equal(s.de('exact')[0].id, 2); assert.equal(s.de('buzz')[1].fautes.length, 1);
});
test('vol : le voleur est annoncé, et un choix non fait est signalé', async () => {
  const s = await simuler({ joue: (j, m, b) => m.k === 'voleur' ? null : { v: b, rt: 300 } });
  const vols = s.de('vol'), premiers = s.de('bilan').filter(x => x.premier).map(x => x.premier);
  assert.deepEqual(vols.map(v => v.de), premiers);
  assert.ok(vols.length && vols.every(v => v.hasardee));
});
test('au retour d\'une coupure, la scène en cours est renvoyée, sauf une question commencée sans lui', async () => {
  let vus = 0;
  await simuler({ joue: (j, m, b) => ({ v: b, rt: 800 }), surScene: (m, js, p) => {
    if (m.k === 'qcm' || m.k === 'question') { vus++; assert.equal(p.reprise(1).a, m.a); assert.equal(p.reprise(99), null); }
    if (m.k === 'tour') { vus++; assert.equal(p.reprise(m.id).n, m.n); }
    if (m.k === 'boum') assert.equal(p.reprise(1), null);
  } });
  assert.ok(vus > 10);
});
test('arrivé en cours de question, le nouveau n\'a pas de buzzer', async () => {
  let entre = false;
  const s = await simuler({ nb: 2, joue: (j, m, b) => m.k === 'question' ? { rt: 1000 * j.id } : { v: m.k === 'buzz' ? (b + 1) % 4 : b, rt: 300 },
    surScene: (m, js) => { if (m.k === 'buzz' && !entre) { entre = true; js.push({ id: 3, nom: 'J3', score: 0, present: true }); } } });
  const [, q2, q3] = s.de('question');
  assert.deepEqual(q2.tard, [3]); assert.ok(q2.hors.includes(3)); assert.deepEqual(q3.tard, []);
});
test('égalité au podium : aucun vainqueur annoncé', async () => {
  const s = await simuler({ joue: () => null });
  assert.equal(s.de('podium')[0].mots.length, 1);
});
test('le vol rapporte au plus ce que possède la victime', async () => {
  const s = await simuler({ joue: (j, m, b) => ({ v: m.k === 'voleur' ? 0 : b, rt: 300 * j.id }) });
  for (const v of s.de('vol')) assert.ok(v.butin >= 0 && v.butin <= 200 && v.de !== v.vers);
});
test('le porteur de la bombe qui part ne perd rien, la bombe passe', async () => {
  let parti = false;
  const s = await simuler({ joue: (j, m, b) => ({ v: b, rt: 800 }), surScene: (m, js, p, h) => {
    if (m.k === 'tour' && !parti) { parti = m.id; h.minuter(() => { js.find(j => j.id === m.id).present = false; p.presenceChangee(); }, 500); }
  } });
  assert.equal(s.erreur, null); assert.ok(s.de('boum').every(x => x.id !== parti));
});
test('un seul joueur restant : attente d\'une minute puis fin', async () => {
  const s = await simuler({ nb: 2, joue: () => null, surScene: (m, js, p) => { if (m.k === 'qcm') { js[1].present = false; p.presenceChangee(); } } });
  assert.ok(s.erreur instanceof Arret); assert.equal(s.scenes.at(-1).k, 'attente');
});
test('réponses hors tour, en double ou invalides ignorées ; temps truqué borné', async () => {
  const s = await simuler({ nb: 2, joue: (j, m, b) => m.k === 'qcm' && j.id === 1 ? { v: 9, rt: 100 } : { v: b, rt: 5000 } });
  assert.ok(s.de('bilan').every(x => x.res.find(r => r.id === 1).v === null));
  const p = new Partie({ joueurs: () => [], diffuser() {}, horloge: { maintenant: () => 10000 } });
  assert.equal(p.temps(1, 2000, 10000), 5500); assert.equal(p.temps(NaN, 9000, 10000), 1000); assert.equal(p.temps(99999, 9000, 10000), 1150);
});
// Le bug du 24/12 : minuteur en avance ou heure figée, et les questions de la bombe défilaient sans fin
for (const [nom, avance, figee] of [['minuteur en avance de 1 ms', 1, false], ['heure figée entre les messages', 0, true]]) test(`bombe : ${nom}, aucune rafale`, async () => {
  let t = 1e6, lu = 1e6, n = 0, fini = false; const file = new Map(), tours = [], js = [1, 2, 3].map(id => ({ id, nom: 'J' + id, score: 500, present: true }));
  const poser = (f, ms, reseau) => { file.set(++n, { f, reseau, t: t + Math.max(0, ms) }); return n; };
  const horloge = creerHorloge({ lire: () => figee ? lu : t, poser: (f, ms) => poser(f, ms - avance), retirer: id => file.delete(id) });
  const p = new Partie({ joueurs: () => js, horloge, diffuser: m => { if (m.k === 'tour') { tours.push(t); if (Math.random() < .8) poser(() => p.recevoir(js.find(j => j.id === m.id), { t: 'rep', n: m.n, v: Math.floor(Math.random() * 4), rt: 1 }), 900, true); } } });
  const sync = () => { if (!fini) poser(sync, 1700, true); }; sync();
  p.bombe().finally(() => { fini = true; });
  for (let k = 0; k < 20000 && !fini; k++) { await new Promise(r => setImmediate(r)); const [id, e] = [...file].sort((a, b) => a[1].t - b[1].t || a[0] - b[0])[0] ?? []; if (!e) continue; file.delete(id); t = Math.max(t, e.t); if (e.reseau) lu = t; e.f(); }
  assert.ok(fini); assert.ok(tours.length < 300);
  for (let i = 1; i < tours.length; i++) assert.ok(tours[i] - tours[i - 1] > 800, 'deux questions trop rapprochées');
});
test('200 parties au hasard sans blocage', async () => {
  let finies = 0;
  for (let k = 0; k < 200; k++) {
    const s = await simuler({ nb: 2 + k % 7, joue: (j, m, b) => Math.random() < .15 ? null : { v: Math.random() < .5 ? b : Math.floor(Math.random() * 4), rt: Math.random() * 9000, retard: Math.random() * 900 },
      surScene: (m, js, p, h) => { if (Math.random() < .02) { const j = js[Math.floor(Math.random() * js.length)]; j.present = !j.present; h.minuter(() => { js.forEach(x => { x.present = true; }); p.presenceChangee(); }, Math.random() * 20000); p.presenceChangee(); } } });
    assert.ok(s.joueurs.every(j => j.score >= 0)); if (!s.erreur) finies++;
  }
  assert.ok(finies > 150, `${finies} parties finies`); // les autres : tout le monde est parti
});
test('bombe : annoncée avant de s\'allumer, durée imprévisible', async () => {
  const durees = [];
  for (let k = 0; k < 40; k++) {
    const s = await simuler({ nb: 3, joue: (j, m, b) => ({ v: b, rt: 900 }) }); let debut = 0;
    for (const x of s.scenes) { if (x.k === 'meche') debut = x.a; if (x.k === 'passage' && debut) { assert.ok(x.a - debut >= 2500); durees.push(-x.a); debut = 0; } if (x.k === 'boum') durees[durees.length - 1] += x.a; }
  }
  assert.ok(Math.min(...durees) < 22000 && Math.min(...durees) > 14000, `${Math.min(...durees)}`); assert.ok(Math.max(...durees) > 52000 && Math.max(...durees) < 70000);
});
test('bombe : elle n\'explose pas avant que chacun ait joué, et reste imprévisible ensuite', async () => {
  for (const nb of [4, 8]) {
    const victimes = new Set(), restes = [];
    for (let k = 0; k < 25; k++) {
      const s = await simuler({ nb, joue: (j, m, b) => ({ v: b, rt: 4000 }) }); let servis, complet;
      for (const x of s.scenes) {
        if (x.k === 'meche') { servis = new Set(); complet = 0; }
        if (x.k === 'tour') { servis.add(x.id); if (servis.size === nb) complet ||= x.a; }
        if (x.k === 'boum') { assert.equal(servis.size, nb, 'un joueur n\'a pas joué'); victimes.add(x.id); restes.push(x.a - complet); }
      }
    }
    assert.equal(victimes.size, nb); assert.ok(Math.max(...restes) - Math.min(...restes) > 15000);
  }
});
test('bombe : un joueur qui ne répond pas ne la bloque pas', async () => {
  const s = await simuler({ nb: 8, joue: (j, m, b) => j.id === 3 ? null : { v: b, rt: 4000 } }); let debut;
  assert.equal(s.de('boum').length, 4);
  for (const x of s.scenes) { if (x.k === 'tour') debut = x.a; if (x.k === 'boum') assert.ok(x.a - debut < 62000); }
});
