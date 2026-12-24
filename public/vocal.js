/* Se parler à distance. Les voix vont directement d'un téléphone à l'autre (WebRTC) ;
   le serveur ne transmet que les messages de mise en relation.
   Coupé par défaut : tant qu'un joueur n'a pas activé la discussion, il n'entend personne et personne ne l'entend. Entre deux joueurs, le plus petit numéro appelle. */
const VOCAL=(()=>{
const RELAIS={iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]}, liens=new Map, fils=new Map, sourds=new Set;
let flux=null, piste=null, oreille=null, bus=null, dedans=false, demande=false, enonce=false, suite=0;
const possible=()=>!!(navigator.mediaDevices?.getUserMedia&&self.RTCPeerConnection), distance=()=>enLigne&&salle?.lieu==='distance';
const appelle=id=>salle.toi<id, utile=j=>distance()&&j&&!j.absent&&j.id!==salle.toi&&dedans&&!!j.vocal;
const dis=(id,d)=>envoyer({t:'rtc',a:id,d});

/* ---------- Liaisons ---------- */
function fermer(id){const l=liens.get(id);if(!l)return;liens.delete(id);clearTimeout(l.garde);if(l.pc){l.pc.onconnectionstatechange=l.pc.ontrack=l.pc.onicecandidate=null;l.pc.close()}l.src?.disconnect();l.gain?.disconnect();if(l.audio)l.audio.srcObject=null;const j=J[rang(id)];if(j)j.cause=false}
function ouvrir(id,c,echecs){fermer(id);const pc=new RTCPeerConnection(RELAIS),l={id,c,pc,echecs,ne:performance.now(),attendus:[]};liens.set(id,l);
 pc.onicecandidate=e=>{if(e.candidate)dis(id,{c,cand:e.candidate.toJSON()})};
 pc.ontrack=e=>ecouter(l,e.track);
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='connected'){clearTimeout(l.garde);l.echecs=0;rendu()}else if(pc.connectionState==='failed')echec(l)};
 l.garde=setTimeout(()=>{if(pc.connectionState!=='connected')echec(l)},15000);return l}
async function appeler(id,echecs=0){const l=ouvrir(id,`${++suite}-${Math.random().toString(36).slice(2,8)}`,echecs);
 try{l.tr=l.pc.addTransceiver('audio',{direction:'sendrecv'});await l.tr.sender.replaceTrack(piste);await l.pc.setLocalDescription(await l.pc.createOffer());if(liens.get(id)===l)dis(id,{c:l.c,sdp:l.pc.localDescription.toJSON()})}catch{if(liens.get(id)===l)echec(l)}}
// Celui qui n'appelle pas patiente, puis réclame l'appel s'il ne vient pas
function patienter(id,echecs=0,ms=3000){fermer(id);const l={id,echecs,ne:performance.now()};liens.set(id,l);l.garde=setTimeout(()=>{if(liens.get(id)!==l)return;if(!utile(J[rang(id)]))return fermer(id);if(appelle(id))return appeler(id,echecs);dis(id,{redo:1});patienter(id,echecs,Math.min(ms*2,30000))},ms)}
function echec(l){if(liens.get(l.id)!==l)return;const n=l.echecs+1,j=J[rang(l.id)];
 if(n===2&&j)avis(`La voix ne passe pas avec ${j.n} : vos deux réseaux ne se joignent pas. Essayez en Wi-Fi.`);
 if(n<2&&appelle(l.id))appeler(l.id,n);else patienter(l.id,n,n<2?3000:30000);rendu()}
function accorder(){for(const id of[...liens.keys()])if(!utile(J[rang(id)]))fermer(id);for(const j of J)if(utile(j)&&!liens.has(j.id))appelle(j.id)?appeler(j.id):patienter(j.id)}
async function traiter(id,d){if(!distance()||rang(id)<1)return;let l=liens.get(id);
 if(d.redo){if(appelle(id)&&utile(J[rang(id)])&&!(l?.pc&&performance.now()-l.ne<2500))await appeler(id,l?.echecs);return}
 if(d.sdp?.type==='offer'){if(appelle(id))return;l=ouvrir(id,d.c,l?.echecs??0);await l.pc.setRemoteDescription(d.sdp);l.tr=l.pc.getTransceivers()[0];l.tr.direction='sendrecv';await l.tr.sender.replaceTrack(piste);
  await l.pc.setLocalDescription(await l.pc.createAnswer());dis(id,{c:l.c,sdp:l.pc.localDescription.toJSON()})}
 else if(!l?.pc||l.c!==d.c)return;
 else if(d.sdp)await l.pc.setRemoteDescription(d.sdp);
 else if(d.cand){if(l.pc.remoteDescription)await l.pc.addIceCandidate(d.cand);else l.attendus.push(d.cand);return}
 while(l.attendus.length)await l.pc.addIceCandidate(l.attendus.shift())}
// Les messages d'un même joueur sont traités l'un après l'autre
const signal=m=>{if(m.d&&typeof m.d==='object')fils.set(m.de,(fils.get(m.de)??Promise.resolve()).then(()=>traiter(m.de,m.d)).catch(()=>{}))};

/* ---------- Son ---------- */
const analyseur=()=>{const a=AC.createAnalyser();a.fftSize=512;a.onde=new Float32Array(512);return a};
// On amplifie les voix, puis un limiteur évite la saturation
function sortieVoix(){if(bus)return;bus=AC.createGain();const serre=AC.createDynamicsCompressor(),plafond=AC.createDynamicsCompressor(),pousse=AC.createGain(),fin=AC.createGain();
 serre.threshold.value=-28;serre.knee.value=12;serre.ratio.value=5;serre.attack.value=.004;serre.release.value=.18;pousse.gain.value=1.6;
 plafond.threshold.value=-5;plafond.knee.value=0;plafond.ratio.value=20;plafond.attack.value=.001;plafond.release.value=.1;fin.gain.value=.85;
 bus.connect(serre).connect(pousse).connect(plafond).connect(fin).connect(hautParleur())}
// Chacun est ramené au même niveau, qu'il parle fort ou loin du micro
function doser(l){if(!l.gain)return;if(l.force>.014)l.moyenne=l.moyenne?l.moyenne*.93+l.force*.07:l.force;const g=sourds.has(l.id)?0:l.moyenne?Math.min(6,Math.max(1,.13/l.moyenne)):2;l.gain.gain.setTargetAtTime(g,AC.currentTime,g?.25:.02)}
function ecouter(l,t){ouvreSon();if(!AC)return;sortieVoix();
 const s=new MediaStream([t]);l.audio=new Audio;l.audio.muted=true;l.audio.srcObject=s;l.audio.play().catch(()=>{}); // sans cet élément muet, Chrome ne livre pas le son à WebAudio
 l.src=AC.createMediaStreamSource(s);l.ana=analyseur();l.gain=AC.createGain();l.gain.gain.value=sourds.has(l.id)?0:2;l.src.connect(l.ana);l.src.connect(l.gain).connect(bus)}
const entend=(o,a)=>{if(!a)return false;a.getFloatTimeDomainData(a.onde);let e=0;for(const x of a.onde)e+=x*x;o.force=Math.sqrt(e/512);if(o.force>.014)o.dernier=performance.now();return performance.now()-(o.dernier??-1e9)<350};
// Témoin « il parle », et voix des joueurs baissées pendant que Jean-Mi énonce une question
setInterval(()=>{if(!enLigne||!(piste||liens.size))return;
 J.forEach((j,i)=>{const l=liens.get(j.id),c=i?!!j.micro&&!sourds.has(j.id)&&!!l&&entend(l,l.ana):!!piste&&entend(j,oreille?.ana);if(c===!!j.cause)return;j.cause=c;for(const z of['joueurs','presents'])$(z).children[i]?.classList.toggle('cause',c)});
 if(!bus)return;for(const l of liens.values())doser(l);bus.gain.setTargetAtTime(son()==='non'?0:enonce&&parle>T?.35:1,AC.currentTime,.07)},100);

/* ---------- Mon micro ---------- */
const annoncer=()=>{if(J[0]){J[0].vocal=dedans;J[0].micro=!!piste}envoyer({t:'vocal',on:dedans,micro:!!piste})};
function poserPiste(t){piste=t;for(const l of liens.values())l.tr?.sender.replaceTrack(t).catch(()=>{});annoncer()}
function lacherFlux(){oreille?.src.disconnect();if(oreille?.filtre){try{hautParleur().disconnect(oreille.filtre)}catch{}oreille.filtre.disconnect()}oreille=null;flux?.getTracks().forEach(t=>{t.onended=null;t.stop()});flux=null}
function couper(){if(!piste)return;lacherFlux();poserPiste(null);if(J[0])J[0].cause=false;rendu()}
function sortir(){if(!dedans)return;dedans=false;lacherFlux();poserPiste(null);for(const j of J)j.cause=false;accorder();rendu()}
// Entrer dans la discussion ouvre aussi le micro ; s'il est refusé, on écoute seulement
async function discuter(){if(demande)return;if(dedans)return sortir();if(!distance())return;if(!self.RTCPeerConnection)return avis('La discussion n’est pas disponible dans ce navigateur.');
 dedans=true;ouvreSon();annoncer();accorder();avis('Discussion activée. Touche un prénom pour couper sa voix. Avec des écouteurs, c’est mieux.');await basculer()}
// Sur Android, Chrome fait passer tout le son au volume d'appel dès que l'anti-écho du téléphone est demandé : on s'en passe et on utilise le nôtre.
const android=/Android/.test(navigator.userAgent);
const micro=o=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:o,noiseSuppression:true,autoGainControl:o}});
async function capter(){
 if(android&&AC?.audioWorklet)try{await AC.audioWorklet.addModule('echo.js');return[await micro(false),true]}catch(e){if(e.name==='NotAllowedError')throw e}
 return[await micro(true),false]}
// Branche le micro ; renvoie la piste à envoyer aux autres
function brancher(f,maison){const src=AC.createMediaStreamSource(f),ana=analyseur();oreille={src,ana};
 if(!maison){src.connect(ana);return f.getAudioTracks()[0]}
 const n=oreille.filtre=new AudioWorkletNode(AC,'anti-echo',{numberOfInputs:2,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'}),envoi=AC.createMediaStreamDestination();
 src.connect(n,0,0);hautParleur().connect(n,0,1);n.connect(ana);n.connect(envoi);return envoi.stream.getAudioTracks()[0]}
async function basculer(){if(piste)return couper();if(demande||!dedans||!distance())return;if(!possible())return avis('Le micro n’est pas disponible dans ce navigateur.');
 demande=true;ouvreSon();rendu();let f=null,maison=false;
 try{[f,maison]=await capter()}
 catch(e){avis(e.name==='NotAllowedError'?'Micro refusé. Autorise-le pour ce site dans les réglages du navigateur.':'Aucun micro utilisable. Il est peut-être pris par une autre application.')}
 demande=false;if(f&&!(dedans&&distance())){f.getTracks().forEach(t=>t.stop());f=null}
 if(f){flux=f;f.getAudioTracks()[0].onended=couper;ouvreSon();poserPiste(AC?brancher(f,maison):f.getAudioTracks()[0])}
 rendu()}
// Couper ou remettre la voix d'un joueur, sur ce téléphone seulement
function assourdir(i){const j=J[i];if(!i||!j||!distance()||!dedans||!j.vocal)return;const l=liens.get(j.id);sourds.has(j.id)?sourds.delete(j.id):sourds.add(j.id);j.sourd=sourds.has(j.id);if(l)doser(l);avis(j.sourd?`Tu n’entends plus ${j.n}. Touche son prénom pour le remettre.`:`Tu entends de nouveau ${j.n}.`);rendu()}
for(const[z,e]of[['joueurs','pointerdown'],['presents','click']])$(z).addEventListener(e,x=>{const li=x.target.closest('li');if(li)assourdir([...$(z).children].indexOf(li))});

/* ---------- Affichage ---------- */
let effacer=0;const avis=t=>{clearTimeout(effacer);$('avis').textContent=t;$('avis').hidden=!t;if(t)effacer=setTimeout(()=>avis(''),5000)};
function rendu(){const d=distance(), salon=!$('salon').hidden;$('vocal').hidden=!d;$('bulle').hidden=!d||salon;$('microSalon').hidden=!d||!dedans;$('microJeu').hidden=!d||salon||!dedans;
 for(const b of[$('microSalon'),$('microJeu')]){b.classList.toggle('ouvert',!!piste);b.setAttribute('aria-pressed',!!piste)}
 $('microJeu').setAttribute('aria-label',piste?'Couper mon micro':'Ouvrir mon micro');$('microSalon').querySelector('span').textContent=demande?'Autorise…':piste?'Micro ouvert':'Micro coupé';
 for(const b of[$('discuter'),$('bulle')]){b.classList.toggle('ouvert',dedans);b.setAttribute('aria-pressed',dedans)}
 const autres=J.filter((j,i)=>i&&j.vocal&&!j.absent);$('bulle').classList.toggle('monde',!dedans&&autres.length>0);$('bulle').setAttribute('aria-label',dedans?'Quitter la discussion':'Activer la discussion');
 $('discuter').setAttribute('aria-label',dedans?'Quitter la discussion':'Activer la discussion');$('discuter').querySelector('span').textContent=dedans?'Discussion':autres.length?`Rejoindre la discussion (${autres.length})`:'Activer la discussion vocale';
 if(!enLigne)return;scores();if(salon)afficherSalon()}
$('microSalon').onclick=$('microJeu').onclick=basculer;$('discuter').onclick=$('bulle').onclick=discuter;

return {signal,rendu,
 // Nouvel état de la salle : qui est là, qui a ouvert son micro, sommes-nous à distance
 etat(){if(!distance()&&dedans)sortir();for(const j of J)j.sourd=sourds.has(j.id);accorder();rendu()},
 // Connexion à la salle (re)établie : les anciennes liaisons ne valent plus rien
 repart(){for(const id of[...liens.keys()])fermer(id);if(dedans)annoncer()},
 enonce(o){enonce=o},
 fin(){dedans=false;lacherFlux();piste=null;for(const id of[...liens.keys()])fermer(id);fils.clear();sourds.clear();rendu()}};
})();
