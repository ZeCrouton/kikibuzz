// Chaque version est téléchargée en entier, puis remplace l'ancienne d'un coup : jamais de mélange, et le solo marche hors ligne.
// Un fichier inchangé (les voix, par exemple) n'est pas téléchargé à nouveau.
// FICHIERS est rempli par « npm run empreintes » : chemin -> empreinte du contenu.
const FICHIERS = {
 "appli.js": "f6c3ca7643",
 "icones/icone-180.png": "68efaf79f0",
 "icones/icone-192.png": "c21970675c",
 "icones/icone-512.png": "5f2d10c4e6",
 "./": "928b935337",
 "jeu.js": "4b80f329b8",
 "manifest.webmanifest": "8c9efad596",
 "multi.js": "60d1de2ffb",
 "polices/lexend-500.woff2": "27cf5288dd",
 "polices/lexend-700.woff2": "52dcdaa127",
 "polices/lexend-900.woff2": "2bc0fc49f8",
 "presentateur.webp": "ec60073c67",
 "qrcode.mjs": "ea91d7118a",
 "questions.js": "141be7709b",
 "synchro.js": "db530fc099",
 "textes.js": "81aa8849be",
 "voix.js": "f374a86d6c",
 "voix/lot1.mp3": "4da617c641",
 "voix/lot2.mp3": "fa859ea132",
 "voix/lot3.mp3": "f09d61516d",
 "voix/lot4.mp3": "c0a867239c",
 "voix/lot5.mp3": "3af6a6bb8b",
 "voix/lot6.mp3": "df673849a7",
 "voix/lot7.mp3": "760832b03c",
 "voix/lot8.mp3": "618cc4edb6"
};
const CACHE = 'kikibuzz';
const cle = f => new URL(`${f}?v=${FICHIERS[f]}`, self.registration.scope).href;

async function telecharger() {
  const c = await caches.open(CACHE);
  await Promise.all(Object.keys(FICHIERS).map(async f => {
    if (await c.match(cle(f))) return;
    const r = await fetch(cle(f), { cache: 'reload' });
    if (!r.ok || r.redirected) throw new Error(f);
    await c.put(cle(f), r);
  }));
}
async function nettoyer() {
  const c = await caches.open(CACHE), bons = new Set(Object.keys(FICHIERS).map(cle));
  await Promise.all((await c.keys()).filter(r => !bons.has(r.url)).map(r => c.delete(r)));
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(telecharger()); });
self.addEventListener('activate', e => e.waitUntil(nettoyer().then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), base = new URL(self.registration.scope).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const f = u.pathname === base ? './' : u.pathname.slice(base.length);
  if (!FICHIERS[f]) return; // le serveur de jeu (/api, /ws) passe toujours par le réseau
  e.respondWith(caches.open(CACHE).then(c => c.match(cle(f))).then(r => r ?? fetch(e.request)));
});
