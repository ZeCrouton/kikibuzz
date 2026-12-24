// Tout ce que dit le présentateur, partagé par le jeu et par le serveur.
// Une phrase modifiée ici doit être réenregistrée : elle est retrouvée dans voix.js par son texte.
globalThis.TEXTES = (() => {
const MOTS={
 bien:["Ah, ça, c'est du lourd !","J'en ai de la buée sur les lunettes !","Tu as mangé une encyclopédie ?","La classe internationale !","Je n'aurais pas dit mieux. D'ailleurs… je ne savais pas.","Respect. Vraiment… respect !","Ouiii ! Exactement ça !","Mais c'est une machine !","Oh là là, quelle réponse !","Le public est debout !"],
 rate:["Aïe… On coupe au montage ?","On va dire que c'était un échauffement.","C'était presque ça. Enfin… non !","Même mon coiffeur le savait !","L'essentiel, c'est de participer. Il paraît.","Je fais comme si je n'avais rien vu.","Oh non, raté !","Et dire que tu avais l'air si sûr de toi…","Non ! Mais alors, pas du tout !","Ouh là… ça pique."],
 tard:["On s'est endormi ?","J'ai eu le temps de me recoiffer !","La réponse, c'était pour aujourd'hui !","Trop tard ! Le train est parti !"],
 autre:["Bien joué, on applaudit !","Et c'est la bonne réponse !","Voilà quelqu'un qui suit !"],
 autreRate:["Oh, la boulette !","C'est non ! Qui veut sa chance ?","Raté ! La voie est libre !"],
 vol:["Au voleur !","Ni vu, ni connu !","Il y a un pickpocket sur mon plateau !","Oh, le hold-up !"],
 scores:["Bien joué, on applaudit !","Le public est debout !"],
 boum:["Et voilà un brushing offert par la maison !","Ça sent le roussi !","Que quelqu'un ouvre une fenêtre !","Tout le monde va bien ?"]};
// Ce qu'il dit à voix haute au début de chaque manche
const REGLES={'Rapidité':'Première manche : rapidité ! Tout le monde répond. Plus tu es rapide, plus tu marques !','Au buzzer':'Au buzzer ! Le premier qui buzze répond. Mais attention… une erreur coûte cent points !','Vol de points':'Vol de points ! Le plus rapide à trouver vole deux cents points à la victime de son choix !','La bombe':'Et maintenant… la bombe ! Réponds juste pour la refiler au voisin. Elle explose sans prévenir !'};
const BONSOIR=['Bonsoir ! Je suis Jean-Mi Cro ! Les intimes disent… Jean-Mi. Bienvenue dans Kikibuzz !',"Bonsoir à tous ! C'est Jean-Mi, et ce soir, ça va chauffer ! Bienvenue dans Kikibuzz !"];
const PARTI="Tout le monde est prêt ? Alors… c'est parti !", VAINQUEUR='Et nous avons un vainqueur !', REVANCHE='Quelle partie ! On se retrouve pour la revanche ?', RIEN="Il n'y avait rien à prendre !";
const cle=t=>t.toLowerCase().normalize('NFD').replace(/œ/g,'oe').replace(/[^a-z0-9]/g,'');
const duree=t=>globalThis.VOIX[cle(t)]?.[3] ?? t.length*58;
return {MOTS,REGLES,BONSOIR,PARTI,VAINQUEUR,REVANCHE,RIEN,cle,duree};
})();
