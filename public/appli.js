/* L'application : mise à jour toute seule, installation, et pas de rechargement en glissant vers le bas. */

/* ---------- Mise à jour automatique ---------- */
// On regarde au lancement et à chaque retour dans l'app. La nouvelle version s'applique depuis l'accueil, jamais en pleine partie.
let majPrete=false; const appliqueMaj=()=>{if(majPrete&&!$('titre').hidden&&!enLigne&&document.activeElement!==$('prenom')){majPrete=false;location.reload()}};
if('serviceWorker'in navigator&&isSecureContext){const sw=navigator.serviceWorker;let dejaLa=!!sw.controller, dernier=0;
 sw.addEventListener('controllerchange',()=>{if(!dejaLa){dejaLa=true;return}majPrete=true;appliqueMaj()});
 sw.register('sw.js',{updateViaCache:'none'}).then(r=>{const chercher=()=>{if(document.hidden||Date.now()-dernier<60000)return;dernier=Date.now();r.update().catch(()=>{})};
  chercher();document.addEventListener('visibilitychange',chercher);addEventListener('online',chercher);setInterval(chercher,300000)}).catch(()=>{});
 // L'accueil réapparaît (fin de partie, bouton Quitter ou Retour) : c'est le bon moment
 new MutationObserver(()=>setTimeout(appliqueMaj,1500)).observe($('titre'),{attributes:true,attributeFilter:['hidden']});
 $('prenom').addEventListener('blur',()=>setTimeout(appliqueMaj,300))}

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
