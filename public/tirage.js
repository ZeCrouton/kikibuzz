// Choix des questions, partagé par le jeu et par le serveur.
// Une question est désignée par sa clé, 'bombe:12'. « vues » : clés déjà posées, de la plus ancienne à la plus récente.
globalThis.TIRAGE = (() => {
const Q=globalThis.QUESTIONS, D=globalThis.TEXTES.duree;
const cles=(type,garde=()=>true)=>Q[type].map((q,i)=>garde(q)?`${type}:${i}`:'').filter(Boolean);
// La bombe consomme une cinquantaine de questions par partie : elle pioche aussi dans les questions courtes des manches à quatre choix
const courte=q=>D(q[0])<=2700&&q[0].length<=52&&q.slice(1).every(r=>r.length<=17);
const RESERVES={qcm:cles('qcm'),buzz:cles('buzz'),bombe:[...cles('bombe'),...cles('qcm',courte)]};
const connues=new Set([...RESERVES.qcm,...RESERVES.buzz,...RESERVES.bombe]);
const propre=l=>Array.isArray(l)?[...new Set(l.filter(c=>connues.has(c)))]:[];
const question=c=>{const[t,i]=c.split(':');return Q[t][i]};
// D'abord les questions jamais vues ; ensuite au hasard dans le quart le plus ancien, jamais dans les récentes
const choisir=(type,vues,hasard=Math.random)=>{const rang=new Map(vues.map((c,i)=>[c,i])),R=RESERVES[type];let l=R.filter(c=>!rang.has(c));
 if(!l.length)l=[...R].sort((a,b)=>rang.get(a)-rang.get(b)).slice(0,Math.ceil(R.length/4));return l[Math.floor(hasard()*l.length)]};
const retenir=(vues,c)=>[...vues.filter(x=>x!==c),c];
// Mémoire commune de plusieurs joueurs : une question compte comme récente dès que l'un d'eux l'a vue récemment
const reunir=listes=>{const r=new Map;for(const l of listes)l.forEach((c,i)=>r.set(c,Math.max(r.get(c)??-Infinity,i-l.length)));return[...r].sort((a,b)=>a[1]-b[1]).map(x=>x[0])};
return {RESERVES,propre,question,choisir,retenir,reunir};
})();
