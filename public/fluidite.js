/* Fluidité : le jeu mesure la durée de ses images et choisit seul le palier de qualité que le téléphone tient. */
// px : finesse maximale | maille : 1 = Jean-Mi au plus fin, 2 = maillage allégé | fond : finesse du décor LED, 1 = dessiné directement
// rythme : le décor LED est refait toutes les n images | papier : part des confettis | leger : touches allumées sans clignoter
globalThis.FLUIDITE=(()=>{
const PALIERS=[
 {px:.7,maille:2,fond:.5,rythme:2,papier:.4,leger:true},
 {px:.85,maille:2,fond:.55,rythme:2,papier:.5,leger:true},
 {px:1,maille:2,fond:.65,rythme:1,papier:.7,leger:true},
 {px:1.25,maille:1,fond:.7,rythme:1,papier:1,leger:false},
 {px:1.6,maille:1,fond:1,rythme:1,papier:1,leger:false},
 {px:2,maille:1,fond:1,rythme:1,papier:1,leger:false}];
const MAX=PALIERS.length-1,SEMAINE=6048e5,LENT=.0215,TRES_LENT=.036,PAQUET=45,GARDEES=37;
// Palier du lancement : celui retenu la dernière fois. Une fois par semaine, on retente un cran plus beau
const depart=(v,maintenant=Date.now(),memoire=8)=>Number.isInteger(v?.p)&&v.p>=0&&v.p<=MAX?(maintenant-v.t>SEMAINE?Math.min(MAX,v.p+1):v.p):memoire<=3?3:MAX;
// changer(palier) : à appliquer tout de suite. confirmer(palier) : son effet est prouvé, on peut le retenir
function suivi(palier,{changer,confirmer}){const debut=palier;let images=[],saut=60,avant=0,fixe=false,retenu=false;
 return duree=>{if(fixe)return;
  if(duree>.4){images=[];saut=10;return} // retour dans l'app, chargement : ça ne dit rien du téléphone
  if(saut>0){saut--;return}
  images.push(duree);if(images.length<PAQUET)return;
  const m=images.sort((a,b)=>a-b).slice(0,GARDEES).reduce((a,b)=>a+b)/GARDEES;images=[]; // les à-coups isolés ne comptent pas
  if(m<LENT){if(avant&&!retenu){retenu=true;confirmer(palier)}return}
  avant||=m;retenu=false;
  if(palier>0)palier=Math.max(0,palier-(m>TRES_LENT?2:1));
  else{fixe=true;if(m<avant*.92){confirmer(0);return}if(palier===debut)return;palier=debut} // aucun gain : c'est l'écran qui est bridé, autant garder le beau rendu
  saut=12;changer(palier)}}
return{PALIERS,MAX,depart,suivi}})();
