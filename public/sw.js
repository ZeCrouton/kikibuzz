// Chaque version est téléchargée en entier, puis remplace l'ancienne d'un coup : jamais de mélange, et le solo marche hors ligne.
// Un fichier inchangé (les voix, par exemple) n'est pas téléchargé à nouveau.
// FICHIERS est rempli par « npm run empreintes » : chemin -> empreinte du contenu.
const FICHIERS = {
 "appli.js": "4c62ab5d32",
 "buzzers.js": "80805df263",
 "buzzers/basse.mp3": "462ae31a05",
 "buzzers/cuivres.mp3": "8f6839eb9c",
 "buzzers/facettes.mp3": "4f3d9f0d69",
 "buzzers/flipper.mp3": "10e457e194",
 "buzzers/guitare.mp3": "bcff530458",
 "buzzers/neon.mp3": "1404920874",
 "buzzers/orchestre.mp3": "c2abd78449",
 "buzzers/platine.mp3": "e6adbc2f68",
 "buzzers/projecteurs.mp3": "94a8b1a304",
 "buzzers/rembobine.mp3": "61c882b81a",
 "buzzers/robot.mp3": "6443966bf9",
 "buzzers/toms.mp3": "33ec95992e",
 "echo.js": "2b4729c6af",
 "fluidite.js": "c00495baff",
 "icones/icone-180.png": "68efaf79f0",
 "icones/icone-192.png": "c21970675c",
 "icones/icone-512.png": "5f2d10c4e6",
 "./": "0154a588d1",
 "jeu.js": "2103a610cb",
 "manifest.webmanifest": "8c9efad596",
 "multi.js": "29099673bb",
 "polices/lexend-500.woff2": "27cf5288dd",
 "polices/lexend-700.woff2": "52dcdaa127",
 "polices/lexend-900.woff2": "2bc0fc49f8",
 "presentateur.webp": "ec60073c67",
 "qrcode.mjs": "ea91d7118a",
 "questions.js": "ca46cd9168",
 "retour.js": "0923aac1d1",
 "synchro.js": "db530fc099",
 "textes.js": "83b5c0ac0d",
 "tirage.js": "5807d3b9ce",
 "vocal.js": "5fa0ec50c0",
 "voix.js": "a3fd458fe6",
 "voix/lot1.mp3": "4da617c641",
 "voix/lot10.mp3": "48b5eccdb0",
 "voix/lot11.mp3": "eb8b4fd430",
 "voix/lot12.mp3": "aa6af55e44",
 "voix/lot13.mp3": "82313bd362",
 "voix/lot14.mp3": "703e359a84",
 "voix/lot15.mp3": "a101efeb92",
 "voix/lot16.mp3": "1e65a412b0",
 "voix/lot17.mp3": "3a434def6b",
 "voix/lot18.mp3": "4be1a88df3",
 "voix/lot19.mp3": "72760fe11b",
 "voix/lot2.mp3": "fa859ea132",
 "voix/lot20.mp3": "5aab6f36ce",
 "voix/lot21.mp3": "6989a5311d",
 "voix/lot22.mp3": "5b004efe66",
 "voix/lot23.mp3": "0ec473975b",
 "voix/lot3.mp3": "f09d61516d",
 "voix/lot4.mp3": "c0a867239c",
 "voix/lot5.mp3": "3af6a6bb8b",
 "voix/lot6.mp3": "df673849a7",
 "voix/lot7.mp3": "760832b03c",
 "voix/lot8.mp3": "618cc4edb6",
 "voix/lot9.mp3": "04aebc4562"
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
