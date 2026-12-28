/* Le bouton retour du téléphone : il agit dans le jeu au lieu de fermer l'appli.
   On pose des crans d'avance dans l'historique : chaque appui en consomme un, et le doigt suivant sur l'écran refait le plein.
   Ils sont posés pendant un geste du joueur, sinon Chrome les ignore et ferme quand même. */
const adresse=(()=>{
const CRANS=15; let cran=history.state?.cran??0, url=location.href, vide=false;
const remplir=()=>{if(vide)return;try{while(cran<CRANS){history.pushState({cran:cran+1},'');cran++}}catch{}}; // trop d'un coup : au prochain geste
for(const n of['pointerup','touchend','click','keydown'])addEventListener(n,e=>{if(e.isTrusted)remplir()},true);
// Vrai si l'appui a servi dans le jeu. On ne quitte jamais une partie ou un salon par ce bouton seul
function agir(){
 if(!$('choixThemes').hidden)fermerThemes();
 else if(!$('sortir').hidden)sortie(true);
 else if(!$('salon').hidden)VOCAL.avis('Touche « Quitter » en bas pour sortir de la partie.');
 else if(!$('entrer').hidden)$('retour').click();
 else return false;
 return true}
addEventListener('popstate',e=>{cran=e.state?.cran??0;history.replaceState(e.state,'',url);
 if(vide){vide=false;return}
 // À l'accueil : on redescend tout en bas, et l'appui suivant ferme pour de bon
 if(!agir()){VOCAL.avis('Appuie encore une fois sur retour pour quitter.');if(cran){vide=true;history.go(-cran)}}});
// Change l'adresse affichée (code de la salle) sans perdre le compte des crans
return u=>{history.replaceState(history.state,'',u);url=location.href}})();
