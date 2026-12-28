/* Partie à plusieurs : la salle, la connexion, l'horloge commune et les scènes envoyées par le serveur.
   Le serveur décide de tout ; ce fichier affiche chaque scène à l'heure commune et renvoie les appuis. */
const COULEURS=['#ffd23e','#2fe07a','#35b6ff','#ff5fb0','#ff8a2a','#b98bff','#38f0e0','#ffffff'];
const AVANT_REGLE={'Rapidité':['rapide','Tout le monde répond. Plus tu es rapide, plus tu marques !'],'Au buzzer':['buzz','Le premier qui buzze répond. Une erreur coûte 100 points !'],'Vol de points':['vol','Le plus rapide à trouver vole 200 points à la victime de son choix !'],'La bombe':['bombe','Réponds juste pour la refiler au voisin. Elle explose sans prévenir !']};
let ws=null, code='', salle=null, entre=false, essais=0, mesures=[], calage=null, file=[], voixChoisie=null, tictac=false, scenesVues=0;
let calculer=null; import('./synchro.js').then(m=>{calculer=m.calculerDecalage});

const envoyer=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))};
const heure=(t=performance.now())=>t+(calage?.decalage??0);
const rang=id=>J.findIndex(j=>j.id===id);
const nomme2=id=>J[rang(id)]?.n??'Un joueur';
const montre=id=>{fermerThemes(false);for(const s of['titre','entrer','salon'])$(s).hidden=s!==id;const jeu=!id;$('ecran').hidden=$('pupitre').hidden=$('joueurs').hidden=$('sortir').hidden=!jeu};

/* ---------- Entrer dans une salle ---------- */
// Gardé sur le téléphone : l'app fermée puis rouverte retrouve sa place et son score
let jeton=lire('jeton',null);
if(!jeton){jeton=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');ecrire('jeton',jeton)}
const message=t=>{$('message').textContent=t};
function ouvrirEntree(){accueil();montre('entrer');$('nom').value=lire('prenom','');message('')}
function monNom(){const n=$('nom').value.trim();if(!n){message('Écris ton prénom pour entrer.');$('nom').focus();return''}ecrire('prenom',n);$('prenom').value=n;nomme();return n}
$('plusieurs').onclick=ouvrirEntree;
$('retour').onclick=()=>{if(ws)sortirSalle();adresse(location.pathname);montre('titre')};
$('creer').onclick=async()=>{if(!monNom())return;ouvreSon();$('creer').disabled=true;message('Création…');
 try{const r=await fetch('/api/creer',{method:'POST'});if(!r.ok)throw 0;const c=(await r.json()).code;if(!$('entrer').hidden){code=c;connecter()}}catch{message('Création impossible. Vérifie ta connexion et réessaie.')}$('creer').disabled=false};
$('rejoindre').onclick=()=>{if(!monNom())return;const c=$('code').value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(c)){message('Le code contient 4 lettres.');return}ouvreSon();code=c;connecter()};
$('code').onkeydown=e=>{if(e.key==='Enter')$('rejoindre').click()};

function connecter(){message('Connexion…');clearTimeout(connecter.attente);
 const s=ws=new WebSocket(`${location.protocol==='http:'?'ws':'wss'}://${location.host}/ws/${code}`);
 s.binaryType='arraybuffer';s.onopen=()=>{if(s!==ws)return;envoyer({t:'entrer',jeton,nom:lire('prenom','')||'Joueur',buzzer:lire('buzzer',''),vues:lireVues()});VOCAL.repart();caler()};
 s.onmessage=e=>{if(s!==ws)return;if(typeof e.data==='string')recevoir(JSON.parse(e.data));else VOCAL.paquet(e.data)};
 s.onclose=e=>{if(s!==ws||!code)return;
  if(e.code===4004)return;
  if(e.code===4000)return sortirSalle('Cette partie est ouverte dans une autre fenêtre.');
  if(!entre&&essais>=3)return sortirSalle('Connexion impossible. Réessaie.');
  if(entre)reseau('Connexion perdue, je te reconnecte…');
  connecter.attente=setTimeout(()=>{if(s===ws&&code)connecter()},Math.min(400*2**essais++,4000))}}
const reseau=t=>{$('reseau').hidden=!t;$('reseau').textContent=t};
function sortirSalle(t=''){const s=ws;ws=null;code='';entre=false;salle=null;enLigne=false;muet=discret=false;file=[];tictac=false;reseau('');essais=0;voixChoisie=null;
 if(s&&s.readyState<2)s.close();J.splice(0,J.length,...SOLO.map(j=>({...j,s:0})));nomme();buzzersSolo();accueil();ouvrirEntree();VOCAL.fin();message(t);adresse(location.pathname)}
function quitterSalle(){envoyer({t:'quitter'});sortirSalle('Tu as quitté la partie.')}
$('quitterSalon').onclick=quitterSalle;
addEventListener('pagehide',()=>{if(ws)ws.close()});
addEventListener('pageshow',e=>{if(e.persisted&&code)connecter()});

/* ---------- Horloge commune ---------- */
async function caler(){const s=ws;mesures=[];for(let i=0;i<12&&s===ws;i++){envoyer({t:'sync',c:performance.now()});await new Promise(r=>setTimeout(r,i<4?60:120))}}
setInterval(()=>envoyer({t:'sync',c:performance.now()}),5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ws?.readyState===1)caler()});

/* ---------- Messages du serveur ---------- */
let derniereScene=0;
function recevoir(m){
 if(m.t==='sync'){mesures.push({envoi:m.c,serveur:m.s,retour:performance.now()});if(mesures.length>40)mesures.shift();if(mesures.length>=4||!calage)calage=calculer?.(mesures)??calage}
 else if(m.t==='erreur')sortirSalle(m.texte);
 else if(m.t==='etat')recevoirEtat(m);
 else if(m.t==='rtc')VOCAL.signal(m);
 else if(m.t==='repondu'){const j=J[rang(m.id)];if(j){j.on=j.bz=true;scores()}}
 else if(m.t==='scene'){if(m.a===derniereScene)return;derniereScene=m.a; // au retour d'une coupure, le serveur renvoie la scène en cours
  for(const t of textesDe(m))charge(t);planifier(m.a,retard=>jouer(m,retard),m.k)}}
const textesDe=m=>[m.mot,m.k==='qcm'||m.k==='question'||m.k==='tour'?m.q:null,m.k==='manche'?REGLES[m.nom]:null,...(m.mots?Object.values(m.mots):[])].filter(Boolean);

function recevoirEtat(m){const avant=salle;salle=m;entre=true;essais=0;reseau('');enLigne=true;
 // Mon téléphone d'abord, puis les autres dans l'ordre d'arrivée
 const l=[...m.joueurs].sort((a,b)=>(b.id===m.toi)-(a.id===m.toi)||a.id-b.id), vieux=new Map(J.map(j=>[j.id,j]));
 J.splice(0,J.length,...l.map(j=>Object.assign(vieux.get(j.id)??{s:j.score},{id:j.id,n:j.nom,k:COULEURS[j.couleur],buzzer:j.buzzer,absent:!j.present,vocal:j.vocal,micro:j.micro,hote:j.id===m.hote})));
 regleSon();scores();
 if(!m.enJeu){if(avant?.enJeu||!avant||$('salon').hidden)auSalon(!!avant?.enJeu&&scenesVues>0);afficherSalon()}
 else if(!avant?.enJeu||!$('salon').hidden||!$('entrer').hidden){porteur=-1;montre('');garderAllume();net();if(avant?.enJeu===undefined){plan('hote',true);texte('La partie est en cours : tu entres à la prochaine question.')}}
 VOCAL.etat()}
function regleSon(){const seul=salle.lieu==='piece', hote=salle.hote===salle.toi;muet=!(voixChoisie??(!seul||hote));discret=seul&&muet;$('parle').checked=!muet}
$('parle').onchange=()=>{voixChoisie=$('parle').checked;regleSon()};

/* ---------- Salon ---------- */
function auSalon(revanche){file=[];tictac=false;ecoute=chrono=null;chut();net();range();ambiance(revanche?'or':'base');montre('salon');plan('titre',true);scenesVues=0;envoyer({t:'vues',vues:lireVues()})}
function afficherSalon(){const m=salle, hote=m.hote===m.toi, n=m.joueurs.length;
 if($('codeSalle').textContent!==code||!$('qr').firstChild){$('codeSalle').textContent=code;adresse('#'+code);
  import('./qrcode.mjs').then(({default:qrcode})=>{const q=qrcode(0,'M');q.addData(location.href);q.make();$('qr').innerHTML=q.createSvgTag({scalable:true,margin:0})}).catch(()=>{})}
 $('presents').classList.toggle('serre',n>4);
 $('presents').replaceChildren(...J.map((j,i)=>{const e=document.createElement('li'),p=document.createElement('small');e.style.setProperty('--k',j.k);e.textContent=j.n+(i?'':' (toi)');e.className=[j.vocal&&'vocal',j.cause&&'cause',j.sourd&&'sourd'].filter(Boolean).join(' ');p.textContent=(j.sourd?'voix coupée':j.liaison?'connexion…':j.micro?'micro ouvert':j.vocal?'écoute':j.hote?'mène la partie':'prêt')+(j.s?`, ${j.s} pts`:'');e.append(p);return e}));
 const b=$('buzzerSalon');for(const o of b.options){const x=J.find((j,i)=>i&&j.buzzer===o.value);o.disabled=!!x;o.textContent=BUZZERS.NOMS[o.value]+(x?` (${x.n})`:'')}b.value=BUZZERS.connu(J[0].buzzer)?J[0].buzzer:monBuzzer();
 $('choixHote').hidden=$('lancer').hidden=!hote;$('lieu').value=m.lieu;$('longueur').value=m.longueur;$('themesSalon').textContent=TIRAGE.nomThemes(m.themes??[]);$('themesSalon').disabled=!hote;if(!hote)fermerThemes(false);$('lancer').disabled=n<2;
 $('etatSalon').textContent=n<2?'Il faut au moins deux joueurs. Donne le code ou fais scanner l’image.':hote?`${n} joueurs. Tu peux lancer.`:`${nomme2(m.hote)} lance la partie.`}
for(const id of['lieu','longueur'])$(id).onchange=()=>envoyer({t:'reglages',lieu:$('lieu').value,longueur:+$('longueur').value});
$('themesSalon').onclick=()=>choisirThemes(salle.themes??[],l=>envoyer({t:'reglages',themes:l}));
$('lancer').onclick=()=>{ouvreSon();envoyer({t:'lancer'})};
$('partager').onclick=async()=>{const b=$('partager');try{if(navigator.share)await navigator.share({title:'Kikibuzz',text:`Rejoins ma partie de Kikibuzz, code ${code}`,url:location.href});else{await navigator.clipboard.writeText(location.href);b.textContent='Lien copié';setTimeout(()=>{b.textContent='Inviter avec un lien'},2000)}}catch{}};

/* ---------- Scènes ---------- */
// file : actions à faire à une heure commune précise ; vidée à chaque image par le moteur
const planifier=(a,f,k='')=>{file.push({a,f,k});file.sort((x,y)=>x.a-y.a)};
// Après un accroc (téléphone en veille, réseau coupé), on saute les questions déjà dépassées au lieu de les faire défiler
const FUGACES=['tour','verdict','passage','qcm','question','buzz','voleur'];
function defiler(){const h=heure()+4;while(file.length&&file[0].a<=h){const{a,f,k}=file.shift();if(FUGACES.includes(k)&&h-a>700&&file.some(x=>x.k&&x.a<=h))continue;f(Math.max(0,heure()-a))}}
const dit=(t,retard=0,depuis=0)=>{if(t&&retard<1500)dire(t,depuis+retard)};
const chronometre=(ms,ecoule)=>{chrono={d:T-ecoule,ms}};
function prendsScores(s){let bouge=false;for(const[id,n]of s){const j=J[rang(id)];if(j&&j.s!==n){j.gain=n-j.s;if(j.gain>0)j.saut=1.6;j.s=n;bouge=true}}if(bouge)scores()}
// Ouvre les quatre touches et envoie l'appui avec son temps, mesuré sur ce téléphone
function repondre(n,ouverture,ms,interdites=[]){touches(true);interdites.forEach(i=>document.querySelectorAll(`[data-i="${i}"]`).forEach(b=>{b.disabled=true;b.classList.add('non')}));
 chronometre(ms,heure()-ouverture);const c=chrono;planifier(ouverture+ms,()=>{if(ecoute===moi){ecoute=null;touches(false)}if(chrono===c)chrono=null});
 const moi=(v,t)=>{if(v==='buzz'||interdites.includes(v))return;ecoute=chrono=null;touches(false);marque(v);monBruit(SONS.buzz);navigator.vibrate?.(30);envoyer({t:'rep',n,v,rt:heure(t)-ouverture})};ecoute=moi}
const monBruit=f=>{const d=discret;discret=false;f();discret=d};
const enAttente=()=>{touches(false);$('reponses').classList.add('attente')};
// La phrase commune dans la même pièce, une phrase pour chacun à distance
const phrase=(mots,cat)=>mots?salle.lieu==='piece'?mots.tous:mots[cat]:'';

const JOUE={
 bonsoir(m,r){montre('');J.forEach(j=>{j.s=0});net();range();plan('hote',true);SONS.manche();texte(m.mot);annonce('Jean-Mi');humeur='joie';planifier(m.a+900,r2=>{humeur='';dit(m.mot,r2)})},
 parti(m,r){texte(m.mot);annonce('Prêts ?');dit(m.mot,r)},
 manche(m,r){net();porteur=-1;tictac=false;const[amb,regle]=AVANT_REGLE[m.nom];ambiance(amb);plan('large');SONS.manche();annonce(m.nom);texte(regle);humeur='joie';J.forEach(j=>{j.saut=1});planifier(m.a+900,r2=>{humeur='';plan('hote');dit(REGLES[m.nom],r2)})},
 attente(){net();tictac=false;porteur=-1;plan('hote');annonce('On t’attend…');texte('Tu es seul dans la partie. J’attends le retour des autres pendant une minute.')},
 qcm(m,r){retient(m.c);net();plan('hote');dit(m.q,r);taper(m.q,m.lu*.85/m.q.length);saisie.d-=r;const o=m.a+m.lu+150;planifier(o,()=>{montreRep(m.r);SONS.passe();repondre(m.n,o,m.duree)})},
 bilan(m){ecoute=chrono=null;touches(false);J.forEach(j=>{j.on=false});texte(m.q);montreRep(m.r);const res=J.map(j=>m.res.find(x=>x.id===j.id)??{ok:false,v:null,rt:0}),x=res[0];if(x.v!=null)marque(x.v);revele(m.b);plusRapide(res,rang(m.premier));
  if(!m.res.some(x=>x.id===J[0].id)){annonce('','Tu joues à la prochaine question.');if(m.mots&&salle.lieu==='piece')dit(m.mots.tous);return}
  if(!m.mots)return annonce(x.ok?'Bien vu !':x.v==null?'Trop tard !':'Raté !');
  const mot=phrase(m.mots,x.ok?'bien':x.v==null?'tard':'rate');reagir(x.ok,x.ok?'Bien vu !':x.v==null?'Trop tard !':'Raté !',mot)},
 voleur(m,r){const g=rang(m.id);plan(g?g:'large');montreRep([0,1,2,3].map(i=>{const j=J[rang(m.cibles[i])];return j?`${j.n}, ${j.s} pts`:''}));SONS.bien();if(J[g]){J[g].on=true;J[g].saut=1;scores()}
  if(g){annonce(`${J[g]?.n??'Un joueur'} va voler…`);texte(`${J[g]?.n??'Il'} choisit sa victime.`);enAttente()}
  else{annonce('À toi de voler !');texte('Qui veux-tu dépouiller ?');repondre(m.n,m.a,m.duree,[0,1,2,3].filter(i=>m.cibles[i]===undefined))}},
 vol(m,r){ecoute=chrono=null;touches(false);J.forEach(j=>{j.on=false});scores();const de=rang(m.de),v=rang(m.vers);plan(v,false);resultatVol(de,v,m.butin,m.hasardee);SONS.passe();annonce(m.butin?`${de?J[de]?.n??'Il':'Tu'} ${de?'vole':'voles'} ${v?J[v]?.n??'':'tes points'} !`:'Poches vides !',m.mot);humeur=v?'joie':'aie';apres(2200,()=>{humeur=''});dit(m.mot,r)},
 question(m,r){if(!m.e){retient(m.c);net()}else{$('annonce').textContent='';montreRep(null);J.forEach(j=>{j.bz=j.on=false});scores()}
  plan('hote',!!m.e);dit(m.q,r,Math.max(0,m.e-300));if(!audible(m.q))parle=T+Math.max(0,m.q.length*m.ms-m.e);taper(m.q,m.ms,Math.min(m.q.length,Math.floor(m.e/m.ms)));saisie.d-=r;
  const libre=!m.hors.includes(J[0].id);buzzer(libre);if(!libre)annonce('',m.tard?.includes(J[0].id)?'Tu joues à la prochaine question.':'Tu as déjà tenté ta chance.')
  if(libre)ecoute=(v,t)=>{if(v!=='buzz')return;ecoute=null;envoyer({t:'buzz',n:m.n,rt:heure(t)-m.a});saisie=null;buzzer(false);$('buzz').classList.add('bas');monBruit(()=>buzzDe(J[0]));navigator.vibrate?.(40)}},
 buzz(m,r){ecoute=null;saisie=null;buzzer(false);chut();const q=rang(m.id),j=J[q];if(r<500&&q)buzzDe(j);flash();if(j){j.on=j.bz=true;j.saut=.6}scores();plan(q<0?'hote':q,true);secousse=.12;annonce(q?`${j?.n??'Un joueur'} a buzzé !`:'À toi !',m.exaequo?'Égalité, tirage au sort !':'');montreRep(m.r);
  m.fautes.forEach(f=>document.querySelector(`#reponses [data-i="${f}"]`).classList.add('non'));if(q)enAttente();else{repondre(m.n,m.a,m.duree);m.fautes.forEach(f=>document.querySelector(`#reponses [data-i="${f}"]`).classList.add('non'))}},
 exact(m){fermer();marque(m.v);texte(m.q);montreRep(m.r);marque(m.v);revele(m.b);lacher(0,1.6,60,4);SONS.bien();annonce('Exact !');const q=rang(m.id);planifier(m.a+1000,()=>{plan('hote',true);reagir(true,q?`Bravo ${J[q]?.n??''} !`:'Bien joué !',salle.lieu==='piece'||q?m.mots.tous:m.mots.bien)})},
 faux(m,r){fermer();if(m.v!=null)marque(m.v);SONS.rate();annonce(m.v==null?'Trop tard !':'Raté !',m.mot??'');humeur='aie';apres(900,()=>{humeur=''});dit(m.mot,r)},
 personne(m){fermer();buzzer(false);saisie=null;texte(m.q);montreRep(m.r);revele(m.b);reagir(false,'Personne !',m.mot)},
 meche(m){tictac=false;nouvelleBombe(m.numero,m.total)},
 // « À toi ! » n'est dit que par le téléphone du joueur concerné
 passage(m){meche();etatBombe(indice(m.id),rang(m.suivant),'passe')},
 tour(m,r){retient(m.c);meche();const i=indice(m.id);etatBombe(i,rang(m.suivant),'joue');texte(m.q);montreRep(m.r);dit(m.q,r);if(i){ecoute=chrono=null;enAttente()}else{repondre(m.n,m.a,70000);chrono=null}},
 verdict(m){ecoute=chrono=null;touches(false);$('reponses').classList.add('attente');marque(m.v);const moi=rang(m.id)===0;(m.ok?SONS.juste:SONS.rate)();$('tour').textContent=m.ok?(moi?'BIEN JOUÉ !':'Bonne réponse !'):moi?'RATÉ ! ENCORE À TOI':'Raté, encore une question'},
 boum(m){tictac=false;net();fermer();chut();porteur=-1;SONS.boum();flash();secousse=calme?0:.7;lacher(0,2.3,90,7);humeur='aie';const i=rang(m.id);annonce('Boum !',m.mot);if(!i)navigator.vibrate?.(250);planifier(m.a+900,r2=>{plan(i<0?'hote':i);dit(m.mot,r2);texte((i?`${J[i]?.n??'Un joueur'} a gardé la bombe trop longtemps.`:'Tu as gardé la bombe trop longtemps.')+resteBombes(m.reste))})},
 scores(m){tictac=false;prendsScores(m.scores);finDeManche(m.nom,m.suivante,debutDe(m),m.mot)},
 podium(m){net();tictac=false;prendsScores(m.scores);const c=[...J].sort((a,b)=>b.s-a.s),place=j=>c.filter(x=>x.s>j.s).length+1,ex=c.filter(j=>j.s===c[0].s);ambiance('or');plan('podium',true);humeur='joie';regard=.6;SONS.manche();lacher();
  ecranScores('Classement final',debutDe(m),place(J[0])===1?'Tu termines en tête !':`Tu finis ${place(J[0])}e sur ${c.length}.`);annonce(ex.length>1?'Égalité !':ex[0]===J[0]?'Tu as gagné !':`${c[0].n} gagne !`);
  planifier(m.a+900,r=>dit(m.mots[0],r));if(m.mots[1])planifier(m.a+1200+TEXTES.duree(m.mots[0]),r=>dit(m.mots[1],r));for(let k=1;k<5;k++)apres(k*1900,()=>{c[0].saut=2;if(k==2)lacher()})}};
const debutDe=m=>J.map(j=>m.avant.find(x=>x[0]===j.id)?.[1]??j.s);
const fermer=()=>{ecoute=chrono=null;$('buzz').classList.remove('bas');$('anneau').style.setProperty('--t',1);touches(false);J.forEach(j=>{j.on=false});scores()};
function reagir(ok,titre,mot){humeur=ok?'joie':'aie';regard=ok?.35:.7;annonce(titre,mot);(ok?SONS.bien:SONS.rate)();if(ok)lacher(0,2.5,70,5);dit(mot);apres(Math.max(1900,TEXTES.duree(mot)),()=>{humeur=''})}
const indice=id=>{const i=rang(id);return i<0?1:i}, meche=()=>{plan('bombe');if(!tictac){tictac=true;battre()}};
function battre(){if(!tictac||!enLigne)return;SONS.tic();apres(hasard(260,420),battre)}
function jouer(m,retard){if(!enLigne||!salle)return;scenesVues++;if(!$('salon').hidden||!$('entrer').hidden){montre('');VOCAL.rendu()}VOCAL.enonce(['manche','qcm','question','tour'].includes(m.k));const texteScores=['bilan','vol','exact','faux','boum','podium','qcm','question','tour','passage'];JOUE[m.k]?.(m,retard);if(texteScores.includes(m.k))prendsScores(m.scores)}

/* ---------- Le mode à plusieurs n'apparaît que si le serveur du jeu répond ---------- */
fetch('/api/etat').then(r=>r.ok&&r.json()).then(r=>{if(!r?.ok)return;$('plusieurs').hidden=false;$('soustitre').textContent='Jean-Mi t’attend sur le plateau, seul ou à plusieurs.';
 const c=location.hash.slice(1).toUpperCase();if(/^[A-Z]{4}$/.test(c)){ouvrirEntree();$('code').value=c;message('Écris ton prénom puis touche Rejoindre.')}}).catch(()=>{});
