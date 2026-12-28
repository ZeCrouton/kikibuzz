/* Se parler à distance. Les voix vont directement d'un téléphone à l'autre (WebRTC) ;
   le serveur ne transmet que les messages de mise en relation.
   Si deux téléphones ne se joignent pas, la voix passe par le serveur du jeu (« relais »).
   Coupé par défaut : tant qu'un joueur n'a pas activé la discussion, il n'entend personne et personne ne l'entend. Entre deux joueurs, le plus petit numéro appelle. */
const VOCAL=(()=>{
const RELAIS={iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]}, liens=new Map, fils=new Map, sourds=new Set, voix=new Map; // voix : ce qu'on entend de chaque joueur, par liaison directe ou par relais
let flux=null, piste=null, oreille=null, bus=null, dedans=false, demande=false, enonce=false, suite=0;
const possible=()=>!!(navigator.mediaDevices?.getUserMedia&&self.RTCPeerConnection), distance=()=>enLigne&&salle?.lieu==='distance';
const appelle=id=>salle.toi<id, utile=j=>distance()&&j&&!j.absent&&j.id!==salle.toi&&dedans&&!demande&&!!j.vocal;
const dis=(id,d)=>envoyer({t:'rtc',a:id,d});

/* ---------- Liaisons ---------- */
function fermer(id){const l=liens.get(id);if(!l)return;liens.delete(id);clearTimeout(l.garde);if(l.pc){l.pc.onconnectionstatechange=l.pc.ontrack=l.pc.onicecandidate=null;l.pc.close()}l.src?.disconnect();if(l.audio)l.audio.srcObject=null}
function ouvrir(id,c,echecs){fermer(id);const pc=new RTCPeerConnection(RELAIS),l={id,c,pc,echecs,ne:performance.now(),attendus:[]};liens.set(id,l);
 pc.onicecandidate=e=>{if(e.candidate)dis(id,{c,cand:e.candidate.toJSON()})};
 pc.ontrack=e=>ecouter(l,e.track);
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='connected'){clearTimeout(l.garde);l.echecs=0;pret(id)}else if(pc.connectionState==='failed')echec(l)};
 l.garde=setTimeout(()=>{if(pc.connectionState!=='connected')echec(l)},15000);return l}
async function appeler(id,echecs=0){const l=ouvrir(id,`${++suite}-${Math.random().toString(36).slice(2,8)}`,echecs);
 try{l.tr=l.pc.addTransceiver('audio',{direction:'sendrecv'});await l.tr.sender.replaceTrack(piste);await l.pc.setLocalDescription(await l.pc.createOffer());if(liens.get(id)===l)dis(id,{c:l.c,sdp:l.pc.localDescription.toJSON()})}catch{if(liens.get(id)===l)echec(l)}}
// Celui qui n'appelle pas patiente, puis réclame l'appel s'il ne vient pas
function patienter(id,echecs=0,ms=3000){fermer(id);const l={id,echecs,ne:performance.now()};liens.set(id,l);l.garde=setTimeout(()=>{if(liens.get(id)!==l)return;if(!utile(J[rang(id)]))return fermer(id);if(appelle(id))return appeler(id,echecs);dis(id,{redo:1});patienter(id,echecs,Math.min(ms*2,30000))},ms)}
function echec(l){if(liens.get(l.id)!==l)return;const n=l.echecs+1;
 if(n<2&&appelle(l.id))appeler(l.id,n);else patienter(l.id,n,n<2?3000:30000);rendu()}
const direct=id=>liens.get(id)?.pc?.connectionState==='connected';
// Une seconde sans liaison directe : on passe par le relais, et on revient au direct dès qu'il s'établit
const relaye=id=>{const v=voix.get(id);return!!v&&!direct(id)&&ws?.readyState===1&&performance.now()-v.debut>1000};
function pret(id){const v=voix.get(id),j=J[rang(id)];if(!v||v.pret||!j)return;v.pret=true;avis(`Vous pouvez parler : ${j.n} est en ligne.`);rendu()}
function oublier(id){const v=voix.get(id);if(!v)return;voix.delete(id);v.arrivee?.disconnect();v.gain.disconnect();v.ana.disconnect();const j=J[rang(id)];if(j)j.cause=false}
function accorder(){for(const id of new Set([...liens.keys(),...voix.keys()]))if(!utile(J[rang(id)])){fermer(id);oublier(id)}
 for(const j of J)if(utile(j)&&!voix.has(j.id)&&AC){sortieVoix();const v={debut:performance.now(),ana:analyseur(),gain:AC.createGain()};v.gain.gain.value=sourds.has(j.id)?0:2;v.gain.connect(bus);voix.set(j.id,v)}
 for(const j of J)if(utile(j)&&!liens.has(j.id))appelle(j.id)?appeler(j.id):patienter(j.id)}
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
 serre.threshold.value=-30;serre.knee.value=10;serre.ratio.value=6;serre.attack.value=.004;serre.release.value=.18;pousse.gain.value=2.2;
 plafond.threshold.value=-4;plafond.knee.value=0;plafond.ratio.value=20;plafond.attack.value=.001;plafond.release.value=.1;fin.gain.value=.9;
 bus.connect(serre).connect(pousse).connect(plafond).connect(fin).connect(hautParleur())}
// Chacun est ramené au même niveau, qu'il parle fort ou loin du micro
function doser(id,v){if(v.force>.004)v.moyenne=v.moyenne?v.moyenne*.93+v.force*.07:v.force;const g=sourds.has(id)?0:v.moyenne?Math.min(12,Math.max(1,.16/v.moyenne)):2;v.gain.gain.setTargetAtTime(g,AC.currentTime,g?.2:.02)}
function ecouter(l,t){ouvreSon();const v=voix.get(l.id);if(!AC||!v)return;
 const s=new MediaStream([t]);l.audio=new Audio;l.audio.muted=true;l.audio.srcObject=s;l.audio.play().catch(()=>{}); // sans cet élément muet, Chrome ne livre pas le son à WebAudio
 l.src=AC.createMediaStreamSource(s);l.src.connect(v.ana);l.src.connect(v.gain)}
// Relais : paquet reçu = [numéro du joueur sur 2 octets, voix] ; paquet envoyé = [nombre de destinataires, leurs numéros, voix]
function paquet(b){const o=new Uint8Array(b),id=o[0]<<8|o[1],v=voix.get(id);if(!v||!modules||direct(id))return;
 if(!v.arrivee){v.arrivee=new AudioWorkletNode(AC,'arrivee',{numberOfInputs:0,outputChannelCount:[1]});v.arrivee.connect(v.ana);v.arrivee.connect(v.gain)}
 const p=o.slice(2);v.arrivee.port.postMessage(p,[p.buffer]);pret(id)}
function relayer(p){const a=[...voix.keys()].filter(relaye);if(!a.length||ws.bufferedAmount>20000)return;const m=new Uint8Array(1+a.length*2+p.length);m[0]=a.length;a.forEach((id,i)=>{m[1+i*2]=id>>8;m[2+i*2]=id&255});m.set(p,1+a.length*2);ws.send(m)}
const entend=(o,a)=>{if(!a)return false;a.getFloatTimeDomainData(a.onde);let e=0;for(const x of a.onde)e+=x*x;o.force=Math.sqrt(e/512);if(o.force>.01)o.dernier=performance.now();return performance.now()-(o.dernier??-1e9)<350};
// Témoin « il parle », et voix des joueurs baissées pendant que Jean-Mi énonce une question
setInterval(()=>{if(!enLigne||!(piste||voix.size))return;for(const id of voix.keys())if(relaye(id))pret(id);
 J.forEach((j,i)=>{const l=voix.get(j.id),c=i?!!j.micro&&!sourds.has(j.id)&&!!l&&entend(l,l.ana):!!piste&&entend(j,oreille?.ana);if(c===!!j.cause)return;j.cause=c;for(const z of['joueurs','presents'])$(z).children[i]?.classList.toggle('cause',c)});
 if(!bus)return;for(const[id,v]of voix)doser(id,v);bus.gain.setTargetAtTime(son()==='non'?0:enonce&&parle>T?.55:1,AC.currentTime,.07)},100);

/* ---------- Mon micro ---------- */
const annoncer=()=>{if(J[0]){J[0].vocal=dedans;J[0].micro=!!piste}envoyer({t:'vocal',on:dedans,micro:!!piste})};
function poserPiste(t){piste=t;for(const l of liens.values())l.tr?.sender.replaceTrack(t).catch(()=>{});annoncer()}
function lacherFlux(){oreille?.src.disconnect();if(oreille?.filtre){try{hautParleur().disconnect(oreille.filtre)}catch{}oreille.filtre.disconnect()}if(oreille?.depart)oreille.depart.port.onmessage=null;oreille=null;flux?.getTracks().forEach(t=>{t.onended=null;t.stop()});flux=null}
function couper(){if(!piste)return;lacherFlux();poserPiste(null);if(J[0])J[0].cause=false;rendu()}
function sortir(){if(!dedans)return;dedans=false;lacherFlux();poserPiste(null);for(const j of J)j.cause=false;accorder();rendu()}
// Entrer dans la discussion ouvre aussi le micro ; s'il est refusé, on écoute seulement
async function discuter(){if(demande)return;if(dedans)return sortir();if(!distance())return;if(!self.RTCPeerConnection)return avis('La discussion n’est pas disponible dans ce navigateur.');
 // Le micro d'abord : tant qu'il n'est pas autorisé, Chrome cache l'adresse locale du téléphone, et deux joueurs sur le même Wi-Fi ne se trouvent pas
 dedans=true;ouvreSon();await charger();await basculer();if(!dedans)return;if(!piste)annoncer();accorder();
 if(piste)avis(J.some((j,i)=>i&&j.vocal&&!j.absent)?'Connexion aux autres joueurs…':'Discussion activée. Les autres doivent l’activer aussi.');rendu()}
// Sur Android, Chrome fait passer tout le son au volume d'appel dès que l'anti-écho du téléphone est demandé : on s'en passe et on utilise le nôtre.
const android=/Android/.test(navigator.userAgent);
const micro=o=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:o,noiseSuppression:true,autoGainControl:o}});
let modules=null;const charger=async()=>{if(modules===null&&AC?.audioWorklet)try{await AC.audioWorklet.addModule('echo.js');modules=true}catch{modules=false}return!!modules};
async function capter(){
 if(android&&await charger())try{return[await micro(false),true]}catch(e){if(e.name==='NotAllowedError')throw e}
 return[await micro(true),false]}
// Branche le micro ; renvoie la piste à envoyer aux autres
function brancher(f,maison){const src=AC.createMediaStreamSource(f),ana=analyseur();oreille={src,ana};const depart=n=>{if(!modules)return;const d=oreille.depart=new AudioWorkletNode(AC,'depart',{numberOfOutputs:0,channelCount:1,channelCountMode:'explicit'});d.port.onmessage=e=>relayer(e.data);n.connect(d)};
 if(!maison){src.connect(ana);depart(src);return f.getAudioTracks()[0]}
 const n=oreille.filtre=new AudioWorkletNode(AC,'anti-echo',{numberOfInputs:2,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'}),envoi=AC.createMediaStreamDestination();
 src.connect(n,0,0);hautParleur().connect(n,0,1);n.connect(ana);n.connect(envoi);depart(n);return envoi.stream.getAudioTracks()[0]}
async function basculer(){if(piste)return couper();if(demande||!dedans||!distance())return;if(!possible())return avis('Le micro n’est pas disponible dans ce navigateur.');
 demande=true;ouvreSon();rendu();let f=null,maison=false;
 try{[f,maison]=await capter()}
 catch(e){avis(e.name==='NotAllowedError'?'Micro refusé. Autorise-le pour ce site dans les réglages du navigateur.':'Aucun micro utilisable. Il est peut-être pris par une autre application.')}
 demande=false;if(f&&!(dedans&&distance())){f.getTracks().forEach(t=>t.stop());f=null}
 if(f){flux=f;f.getAudioTracks()[0].onended=couper;ouvreSon();poserPiste(AC?brancher(f,maison):f.getAudioTracks()[0])}
 rendu()}
// Couper ou remettre la voix d'un joueur, sur ce téléphone seulement
function assourdir(i){const j=J[i];if(!i||!j||!distance()||!dedans||!j.vocal)return;sourds.has(j.id)?sourds.delete(j.id):sourds.add(j.id);j.sourd=sourds.has(j.id);const v=voix.get(j.id);if(v)doser(j.id,v);avis(j.sourd?`Tu n’entends plus ${j.n}. Touche son prénom pour le remettre.`:`Tu entends de nouveau ${j.n}.`);rendu()}
for(const[z,e]of[['joueurs','pointerdown'],['presents','click']])$(z).addEventListener(e,x=>{const li=x.target.closest('li');if(li)assourdir([...$(z).children].indexOf(li))});

/* ---------- Affichage ---------- */
let effacer=0;const avis=t=>{clearTimeout(effacer);$('avis').textContent=t;$('avis').hidden=!t;if(t)effacer=setTimeout(()=>avis(''),5000)};
function rendu(){const d=distance(), salon=!$('salon').hidden;$('vocal').hidden=!d;$('bulle').hidden=!d||salon;$('microSalon').hidden=!d||!dedans;$('microJeu').hidden=!d||salon||!dedans;
 for(const b of[$('microSalon'),$('microJeu')]){b.classList.toggle('ouvert',!!piste);b.setAttribute('aria-pressed',!!piste)}
 $('microJeu').setAttribute('aria-label',piste?'Couper mon micro':'Ouvrir mon micro');$('microSalon').querySelector('span').textContent=demande?'Autorise…':piste?'Micro ouvert':'Micro coupé';
 for(const b of[$('discuter'),$('bulle')]){b.classList.toggle('ouvert',dedans);b.setAttribute('aria-pressed',dedans)}
 const charge=dedans&&(demande||[...voix.values()].some(v=>!v.pret));for(const b of[$('discuter'),$('bulle')])b.classList.toggle('charge',charge);for(const j of J)j.liaison=!!voix.get(j.id)&&!voix.get(j.id).pret;
 const autres=J.filter((j,i)=>i&&j.vocal&&!j.absent);$('bulle').classList.toggle('monde',!dedans&&autres.length>0);$('bulle').setAttribute('aria-label',dedans?'Quitter la discussion':'Activer la discussion');
 $('discuter').setAttribute('aria-label',dedans?'Quitter la discussion':'Activer la discussion');$('discuter').querySelector('span').textContent=charge?'Connexion…':dedans?'Discussion':autres.length?`Rejoindre la discussion (${autres.length})`:'Activer la discussion vocale';
 if(!enLigne)return;scores();if(salon)afficherSalon()}
$('microSalon').onclick=$('microJeu').onclick=basculer;$('discuter').onclick=$('bulle').onclick=discuter;

return {avis,signal,rendu,paquet,
 // Nouvel état de la salle : qui est là, qui a ouvert son micro, sommes-nous à distance
 etat(){if(!distance()&&dedans)sortir();for(const j of J)j.sourd=sourds.has(j.id);accorder();rendu()},
 // Connexion à la salle (re)établie : les anciennes liaisons ne valent plus rien
 repart(){for(const id of[...liens.keys()])fermer(id);for(const v of voix.values()){v.debut=performance.now();v.pret=false}if(dedans&&!demande)annoncer()},
 enonce(o){enonce=o},
 fin(){dedans=false;lacherFlux();piste=null;for(const id of[...liens.keys()])fermer(id);for(const id of[...voix.keys()])oublier(id);fils.clear();sourds.clear();rendu()}};
})();
