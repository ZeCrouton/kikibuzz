// Tout ce que dit le présentateur, partagé par le jeu et par le serveur.
// Une phrase modifiée ici doit être réenregistrée : elle est retrouvée dans voix.js par son texte.
globalThis.TEXTES = (() => {
const MOTS={
 bien:["Ah, ça, c'est du lourd !","J'en ai de la buée sur les lunettes !","Tu as mangé une encyclopédie ?","La classe internationale !","Je n'aurais pas dit mieux. D'ailleurs… je ne savais pas.","Respect. Vraiment… respect !","Ouiii ! Exactement ça !","Mais c'est une machine !","Oh là là, quelle réponse !","Le public est debout !","Alors là, chapeau !", "Tu m'as coupé le sifflet !", "Mais où est-ce que tu ranges tout ça ?", "Parfait ! Rien à redire !"],
 rate:["Aïe… On coupe au montage ?","On va dire que c'était un échauffement.","C'était presque ça. Enfin… non !","Même mon coiffeur le savait !","L'essentiel, c'est de participer. Il paraît.","Je fais comme si je n'avais rien vu.","Oh non, raté !","Et dire que tu avais l'air si sûr de toi…","Non ! Mais alors, pas du tout !","Ouh là… ça pique.","Ah non, pas ça !", "Bon… on ne le dira à personne.", "Tu y étais presque. À peu près.", "Même au hasard, tu aurais pu l'avoir !"],
 tard:["On s'est endormi ?","J'ai eu le temps de me recoiffer !","La réponse, c'était pour aujourd'hui !","Trop tard ! Le train est parti !","Allô ? Il y a quelqu'un ?", "Top ! C'est fini !"],
 autre:["Bien joué, on applaudit !","Et c'est la bonne réponse !","Voilà quelqu'un qui suit !"],
 autreRate:["Oh, la boulette !","C'est non ! Qui veut sa chance ?","Raté ! La voie est libre !","Aïe ! Qui prend la suite ?", "Eh non ! À qui le tour ?"],
 vol:["Au voleur !","Ni vu, ni connu !","Il y a un pickpocket sur mon plateau !","Oh, le hold-up !","Mains en l'air, c'est un hold-up !", "Allez hop, dans la poche !"],
 atoi:["À toi ! Vite !", "Attention… elle est pour toi !", "Attrape la bombe !"],
 scores:["Fin de la manche ! Regardons les scores !", "Et voici… le classement !", "Quelle manche ! Voyons qui mène la danse.", "On souffle un peu… et on regarde les scores !"],
 boum:["Et voilà un brushing offert par la maison !","Ça sent le roussi !","Que quelqu'un ouvre une fenêtre !","Tout le monde va bien ?","Boum ! Et voilà le travail !", "Mon beau costume !", "On va avoir besoin d'un aspirateur."]};
// Ce qu'il dit à voix haute au début de chaque manche
const REGLES={'Rapidité':'Première manche : rapidité ! Tout le monde répond. Plus tu es rapide, plus tu marques !','Au buzzer':'Au buzzer ! Le premier qui buzze répond. Mais attention… une erreur coûte cent points !','Vol de points':'Vol de points ! Le plus rapide à trouver vole deux cents points à la victime de son choix !','La bombe':'Et maintenant… la bombe ! Réponds juste pour la refiler au voisin. Elle explose sans prévenir !'};
const BONSOIR=['Bonsoir ! Je suis Jean-Mi Cro ! Les intimes disent… Jean-Mi. Bienvenue dans Kikibuzz !',"Bonsoir à tous ! C'est Jean-Mi, et ce soir, ça va chauffer ! Bienvenue dans Kikibuzz !",
"Bonsoir, bonsoir ! Jean-Mi Cro pour vous servir ! Installez-vous, Kikibuzz commence !",
"Mais qui voilà ? Mes candidats préférés ! C'est Jean-Mi, et vous êtes dans Kikibuzz !",
"Bonsoir la compagnie ! J'ai mis mon plus beau costume, alors soyez à la hauteur ! C'est Kikibuzz !",
"Ah, vous revoilà ! Je n'ai pas bougé, j'ai juste refait mon brushing. Bienvenue dans Kikibuzz !",
"En direct du plateau, voici Kikibuzz ! Et moi, c'est Jean-Mi. Oui, le célèbre !",
"Bonsoir ! Chauffez vos pouces, réveillez vos neurones, Jean-Mi est dans la place !",
"Mesdames, messieurs… et les autres ! Bienvenue dans Kikibuzz, le quiz qui buzze plus vite que son ombre !",
"Coucou ! C'est votre Jean-Mi ! J'espère que vous avez révisé, moi pas du tout !",
"Silence sur le plateau… Moteur… Et bienvenue dans Kikibuzz, avec votre serviteur, Jean-Mi Cro !",
"Bonsoir ! On m'annonce que le niveau sera très élevé ce soir. On m'a peut-être menti. C'est Kikibuzz !",
"Quelle joie de vous accueillir ! Posez les chips, attrapez le buzzer, c'est l'heure de Kikibuzz !",
"Salut à toutes et à tous ! Ici Jean-Mi Cro, l'homme dont les lunettes en savent plus que vous !"];
const PARTI=["Tout le monde est prêt ? Alors… c'est parti !",
"Vous êtes prêts ? Moi, je suis né prêt ! On y va !",
"Les pouces sur les touches… Que le meilleur gagne !",
"Plus un bruit ! La première question arrive !",
"Allez, assez bavardé. Enfin, surtout moi. C'est parti !",
"Trois… deux… un… buzzez !"];
const VAINQUEUR='Et nous avons un vainqueur !', REVANCHE='Quelle partie ! On se retrouve pour la revanche ?', RIEN="Il n'y avait rien à prendre !";
const cle=t=>t.toLowerCase().normalize('NFD').replace(/œ/g,'oe').replace(/[^a-z0-9]/g,'');
const duree=t=>globalThis.VOIX[cle(t)]?.[3] ?? t.length*58;
return {MOTS,REGLES,BONSOIR,PARTI,VAINQUEUR,REVANCHE,RIEN,cle,duree};
})();
