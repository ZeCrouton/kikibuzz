export { Salle } from './salle.js';

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O, trop ambigus

function nouveauCode() {
  return [...crypto.getRandomValues(new Uint32Array(4))].map(n => LETTRES[n % LETTRES.length]).join('');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/creer' && req.method === 'POST') {
      for (let i = 0; i < 5; i++) {
        const code = nouveauCode();
        if (await env.SALLES.get(env.SALLES.idFromName(code)).ouvrir()) return Response.json({ code });
      }
      return new Response('Réessaie', { status: 503 });
    }
    if (url.pathname === '/api/etat') return Response.json({ ok: true });
    const m = url.pathname.match(/^\/ws\/([A-Z]{4})$/);
    if (m && req.headers.get('Upgrade') === 'websocket') {
      return env.SALLES.get(env.SALLES.idFromName(m[1])).fetch(req);
    }
    return new Response('Introuvable', { status: 404 });
  },
};
