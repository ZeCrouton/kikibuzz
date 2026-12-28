// Inscrit dans public/sw.js l'empreinte de chaque fichier du jeu, et dans la page celle de la version. À lancer avant chaque livraison : npm run empreintes
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const racine = new URL('../public/', import.meta.url), HORS = new Set(['sw.js', '_headers', 'polices/LICENCE.txt']);
const META = /(name="empreinte" content=")[^"]*/, page = new URL('index.html', racine), hache = (...l) => { const h = createHash('sha256'); for (const x of l) h.update(x); return h.digest('hex').slice(0, 10); };
// Mêmes fins de ligne que sur GitHub, même si le fichier vient de Windows : sinon le téléphone refuserait le fichier.
const lire = f => { const o = readFileSync(new URL(f, racine)); return /\.(html|js|mjs|webmanifest)$|_headers$/.test(f) ? Buffer.from(o.toString('utf8').replaceAll('\r\n', '\n')) : o; };
// La page porte l'empreinte de toute la version, protections (_headers) comprises : elle change donc à chaque livraison
export function empreintes() {
  const l = readdirSync(racine, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
    .map(f => pathToFileURL(`${f.parentPath}/${f.name}`).href.slice(racine.href.length)).filter(f => !HORS.has(f)).sort();
  const h = Object.fromEntries(l.map(f => f === 'index.html' ? ['./', hache(lire(f).toString().replace(META, '$1'), lire('_headers'))] : [f, hache(lire(f))]));
  h['./'] = hache(JSON.stringify(h), lire('sw.js').toString().replace(MOTIF, '').replace(VERSION, ''));
  return h;
}
const sw = new URL('sw.js', racine), MOTIF = /const FICHIERS = \{[^}]*\};/, VERSION = /EMPREINTE = '[^']*'/;
export const versions = () => [readFileSync(sw, 'utf8').match(VERSION)[0].split("'")[1], readFileSync(page, 'utf8').match(META)[0].split('content="')[1]];
export const inscrites = () => JSON.parse(readFileSync(sw, 'utf8').match(MOTIF)[0].slice('const FICHIERS = '.length, -1));
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const l = empreintes();
  writeFileSync(sw, lire('sw.js').toString().replace(MOTIF, `const FICHIERS = ${JSON.stringify(l, null, 1)};`).replace(VERSION, `EMPREINTE = '${l['./']}'`));
  writeFileSync(page, lire('index.html').toString().replace(META, `$1${l['./']}`));
  console.log(Object.keys(l).length, 'fichiers inscrits dans sw.js');
}
