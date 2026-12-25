// Les bruits de buzzer, partagés par le jeu et par le serveur. Chacun a son fichier buzzers/<clé>.mp3, sauf le classique, fabriqué par le jeu.
// Dans une même partie, chaque joueur a le sien : on reconnaît à l'oreille qui a buzzé.
globalThis.BUZZERS = (() => {
const NOMS={classique:'Classique',klaxon:'Klaxon',chien:'Chien',chat:'Chat',coq:'Coq',vache:'Vache',mouton:'Mouton',cochon:'Cochon',atchoum:'Atchoum',rire:'Fou rire',verre:'Verre cassé',chasse:'Chasse d’eau',cloche:'Cloche'};
const connu=c=>typeof c==='string'&&Object.hasOwn(NOMS,c);
// Le bruit voulu s'il est libre, sinon le premier de la liste que personne n'a
const attribuer=(voulu,pris)=>connu(voulu)&&!pris.includes(voulu)?voulu:Object.keys(NOMS).find(c=>!pris.includes(c));
return {NOMS,connu,attribuer};
})();
