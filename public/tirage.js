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
// Clé de question -> thème (voir THEMES dans questions.js)
const DE_THEME=new Map(Object.entries(globalThis.THEMES).flatMap(([t,[,l]])=>l.split(' ').flatMap(p=>{const[a,b=a]=p.split('-').map(Number);return Array.from({length:b-a+1},(_,i)=>[`qcm:${a+i}`,t])})));
// Thèmes reçus d'un téléphone ou de sa mémoire : les inconnus sont écartés ; tous cochés, c'est comme aucun
const propresThemes=l=>{const r=Array.isArray(l)?Object.keys(globalThis.THEMES).filter(t=>l.includes(t)):[];return r.length===Object.keys(globalThis.THEMES).length?[]:r};
const nomThemes=l=>{const n=l.map(t=>globalThis.THEMES[t][0]);return!n.length?'Tous les thèmes':n.length<3?n.join(' et '):`${n[0]}, ${n[1]} et ${n.length-2} autre${n.length>3?'s':''}`};
// D'abord les questions jamais vues ; ensuite au hasard dans le quart le plus ancien, jamais dans les récentes
// Un petit thème garde au moins 15 questions d'écart : une partie normale en pose 16, sans doublon
// themes : ceux que les joueurs ont choisis, liste vide pour tous. Les énigmes du buzzer n'ont pas de thème.
// À la bombe, une fois sur deux une question des thèmes choisis tant qu'il en reste d'inédites, sinon une question éclair
const choisir=(type,vues,hasard=Math.random,themes=[])=>{const rang=new Map(vues.map((c,i)=>[c,i]));let R=RESERVES[type];
 if(themes.length&&type!=='buzz'){const voulu=c=>themes.includes(DE_THEME.get(c));if(type==='qcm')R=R.filter(voulu);
  else{const T=R.filter(voulu);R=hasard()<.5&&T.some(c=>!rang.has(c))?T:R.filter(c=>!DE_THEME.has(c)||voulu(c))}}
 let l=R.filter(c=>!rang.has(c));
 if(!l.length)l=[...R].sort((a,b)=>rang.get(a)-rang.get(b)).slice(0,Math.max(1,Math.min(Math.ceil(R.length/4),R.length-15)));return l[Math.floor(hasard()*l.length)]};
const retenir=(vues,c)=>[...vues.filter(x=>x!==c),c];
// Mémoire commune de plusieurs joueurs : une question compte comme récente dès que l'un d'eux l'a vue récemment
const reunir=listes=>{const r=new Map;for(const l of listes)l.forEach((c,i)=>r.set(c,Math.max(r.get(c)??-Infinity,i-l.length)));return[...r].sort((a,b)=>a[1]-b[1]).map(x=>x[0])};
return {RESERVES,propre,question,choisir,retenir,reunir,DE_THEME,propresThemes,nomThemes};
})();
