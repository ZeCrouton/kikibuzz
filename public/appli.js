/* L'application : mise à jour toute seule, installation, et pas de rechargement en glissant vers le bas. */

/* ---------- Mise à jour automatique ---------- */
// On cherche au lancement, à chaque retour dans l'app puis régulièrement. La nouvelle version s'applique depuis l'accueil, jamais en pleine partie.
// La page compare sa propre version à celle en place : même un signal manqué se rattrape à la vérification suivante.
if('serviceWorker'in navigator&&isSecureContext){
 const sw=navigator.serviceWorker, ici=document.querySelector('meta[name="empreinte"]').content; let r=null, prete='', enCours=false, minuteur, rates=0, doigt=-9999;
 const auPlus=(p,ms)=>Promise.race([p,new Promise((_,non)=>setTimeout(non,ms))]);
 const version=w=>auPlus(new Promise(ok=>{const c=new MessageChannel();c.port1.onmessage=e=>ok(e.data);w.postMessage('version',[c.port2])}),4000).catch(()=>'');
 const comparer=async()=>{for(const w of[r?.waiting,r?.active]){const v=w&&await version(w);if(v&&v!==ici){prete=v;return}}}; // « waiting » : téléchargée, mais le navigateur attend que l'ancienne ait fini un échange ; le rechargement la libère
 const chercher=async()=>{if(enCours)return;enCours=true;clearTimeout(minuteur);let ok=true,arrive=false;
  if(!document.hidden)try{r??=await sw.register('sw.js',{updateViaCache:'none'});await comparer();if(!prete){await auPlus(r.update(),20000);arrive=!!(r.installing||r.waiting);await comparer()}}catch{ok=false}
  // Réseau pas encore revenu, ou version en cours de téléchargement : on repasse vite, puis de moins en moins souvent si ça coince
  rates=ok&&!arrive?0:rates+1;enCours=false;minuteur=setTimeout(chercher,rates?Math.min(3000*1.5**rates,300000):$('titre').hidden?300000:60000)};
 const revenir=()=>{if(!document.hidden){rates=0;chercher()}};
 // Trois essais au plus par version, pour ne jamais tourner en rond
 const applique=()=>{try{const[v,k]=(sessionStorage.getItem('kikibuzz-essais')??'').split(' '),n=v===prete?+k:0;if(n>2)return;sessionStorage.setItem('kikibuzz-essais',`${prete} ${n+1}`)}catch{return}location.reload()};
 addEventListener('pointerdown',()=>{doigt=performance.now()},true);
 sw.addEventListener('controllerchange',comparer);document.addEventListener('visibilitychange',revenir);for(const n of['online','pageshow'])addEventListener(n,revenir);
 setInterval(()=>{if(prete&&!document.hidden&&!$('titre').hidden&&!enLigne&&document.activeElement!==$('prenom')&&performance.now()-doigt>1500)applique()},1000);
 chercher()}

/* ---------- Installation sur l'écran d'accueil ---------- */
let invite=null; const installee=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true, integree=self!==top;
const majInstaller=()=>{$('installer').hidden=installee()||integree||$('titre').hidden};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;majInstaller()});
addEventListener('appinstalled',()=>{invite=null;$('installer').remove()});
new MutationObserver(()=>{if($('installer'))majInstaller()}).observe($('titre'),{attributes:true,attributeFilter:['hidden']});
$('installer').onclick=async()=>{if(invite){const i=invite;invite=null;i.prompt();return}
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 $('soustitre').textContent=ios?'Touche Partager, puis « Sur l’écran d’accueil ».':'Ouvre le menu du navigateur, puis « Installer » ou « Ajouter à l’écran d’accueil ».'};
majInstaller();

/* ---------- Glisser vers le bas ne recharge pas la page ---------- */
// En plus du réglage CSS, que certains navigateurs ignorent. Les panneaux trop hauts défilent toujours.
let doigtY=0; addEventListener('touchstart',e=>{doigtY=e.touches[0].clientY},{passive:true});
document.addEventListener('touchmove',e=>{if(e.touches.length>1||!e.cancelable)return;const d=e.target.closest?.('.panneau,#titre'),dy=e.touches[0].clientY-doigtY;
 const defile=d&&d.scrollHeight>d.clientHeight+1&&(dy>0?d.scrollTop>0:d.scrollTop+d.clientHeight<d.scrollHeight-1);if(!defile)e.preventDefault()},{passive:false});

/* ---------- Pas de sélection de texte ni de fenêtre « définition » de Google en tapant l'écran ---------- */
addEventListener('contextmenu',e=>{if(!e.target.closest('input'))e.preventDefault()});
for(const id of['ecran','pupitre','bilan','scene','fx','joueurs'])$(id).addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
