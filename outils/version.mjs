// Inscrit dans public/sw.js l'empreinte de chaque fichier du jeu. À lancer avant chaque livraison : npm run empreintes
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const racine = new URL('../public/', import.meta.url), HORS = new Set(['sw.js', '_headers', 'polices/LICENCE.txt']);
// La page est gardée en mémoire avec ses protections (_headers) : son empreinte change aussi quand elles changent
export function empreintes() {
  const l = readdirSync(racine, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
    .map(f => pathToFileURL(`${f.parentPath}/${f.name}`).href.slice(racine.href.length)).filter(f => !HORS.has(f)).sort();
  return Object.fromEntries(l.map(f => [f === 'index.html' ? './' : f, createHash('sha256').update(readFileSync(new URL(f, racine))).update(f === 'index.html' ? readFileSync(new URL('_headers', racine)) : '').digest('hex').slice(0, 10)]));
}
const sw = new URL('sw.js', racine), MOTIF = /const FICHIERS = \{[^}]*\};/;
export const inscrites = () => JSON.parse(readFileSync(sw, 'utf8').match(MOTIF)[0].slice('const FICHIERS = '.length, -1));
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(sw, readFileSync(sw, 'utf8').replace(MOTIF, `const FICHIERS = ${JSON.stringify(empreintes(), null, 1)};`));
  console.log(Object.keys(empreintes()).length, 'fichiers inscrits dans sw.js');
}
