// Chaque version est téléchargée en entier, puis remplace l'ancienne d'un coup : jamais de mélange, et le jeu marche hors ligne.
// Un fichier inchangé n'est pas téléchargé à nouveau, et un téléchargement coupé reprend où il en était.
// EMPREINTE et FICHIERS sont remplis par « npm run empreintes » : chemin -> empreinte du contenu.
const EMPREINTE = '925c43edf1';
const FICHIERS = {
 "appli.js": "041ad319c2",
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
 "./": "925c43edf1",
 "jeu.js": "ed0732497d",
 "manifest.webmanifest": "8c9efad596",
 "multi.js": "f18bb4a2cc",
 "polices/lexend-500.woff2": "27cf5288dd",
 "polices/lexend-700.woff2": "52dcdaa127",
 "polices/lexend-900.woff2": "2bc0fc49f8",
 "presentateur.webp": "ec60073c67",
 "qrcode.mjs": "ea91d7118a",
 "questions.js": "458bea76ea",
 "retour.js": "2cca284b8a",
 "synchro.js": "db530fc099",
 "textes.js": "83b5c0ac0d",
 "tirage.js": "6adc05f17d",
 "vocal.js": "5fa0ec50c0",
 "voix.js": "b0e65f19a7",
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
 "voix/lot24.mp3": "65e4278302",
 "voix/lot25.mp3": "26f834bec8",
 "voix/lot26.mp3": "a2946a82d6",
 "voix/lot27.mp3": "7aac5d2842",
 "voix/lot28.mp3": "2c840a58c1",
 "voix/lot29.mp3": "c0f9186b1b",
 "voix/lot3.mp3": "f09d61516d",
 "voix/lot30.mp3": "734bb92d7b",
 "voix/lot31.mp3": "137c4dd309",
 "voix/lot32.mp3": "1ef7136748",
 "voix/lot33.mp3": "189b4f44c3",
 "voix/lot4.mp3": "c0a867239c",
 "voix/lot5.mp3": "3af6a6bb8b",
 "voix/lot6.mp3": "df673849a7",
 "voix/lot7.mp3": "760832b03c",
 "voix/lot8.mp3": "618cc4edb6",
 "voix/lot9.mp3": "04aebc4562"
};
const CACHE = 'kikibuzz';
const cle = f => new URL(`${f}?v=${FICHIERS[f]}`, self.registration.scope).href;

// Juste après une mise en ligne, l'hébergeur peut encore servir un ancien fichier : on contrôle le contenu avant de le garder.
async function conforme(r, f) {
  const o = await r.clone().arrayBuffer();
  if (FICHIERS[f] === EMPREINTE) return new TextDecoder().decode(o).includes(`name="empreinte" content="${EMPREINTE}"`);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', o))].map(x => x.toString(16).padStart(2, '0')).join('').startsWith(FICHIERS[f]);
}
async function telecharger() {
  const c = await caches.open(CACHE);
  await Promise.all(Object.keys(FICHIERS).map(async f => {
    const la = await c.match(cle(f)); if (la && await conforme(la, f)) return;
    for (let n = 1; ; n++) {
      const r = await fetch(`${cle(f)}&n=${n}-${Date.now()}`, { cache: 'reload' }).catch(() => null);
      if (r?.ok && !r.redirected && await conforme(r, f)) return c.put(cle(f), r);
      if (n === 4) throw new Error(f); // l'ancienne version reste en place, la page relancera
      await new Promise(ok => setTimeout(ok, 1500 * n));
    }
  }));
}
async function nettoyer() {
  const c = await caches.open(CACHE), bons = new Set(Object.keys(FICHIERS).map(cle));
  await Promise.all((await c.keys()).filter(r => !bons.has(r.url)).map(r => c.delete(r)));
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(telecharger()); });
self.addEventListener('activate', e => e.waitUntil(nettoyer().then(() => self.clients.claim())));
// La page demande quelle version est en place, et la compare à la sienne
self.addEventListener('message', e => { if (e.data === 'version') e.ports[0]?.postMessage(EMPREINTE); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), base = new URL(self.registration.scope).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const f = u.pathname === base ? './' : u.pathname.slice(base.length);
  if (!FICHIERS[f]) return; // le serveur de jeu (/api, /ws) passe toujours par le réseau
  e.respondWith(caches.open(CACHE).then(c => c.match(cle(f))).then(r => r ?? fetch(e.request)));
});
