const {MOTS,REGLES,BONSOIR,cle}=TEXTES;
const $=i=>document.getElementById(i), calme=matchMedia('(prefers-reduced-motion:reduce)').matches;
const FORMES=['<path d="M12 3 22 21H2z"/>','<circle cx="12" cy="12" r="9.5"/>','<path d="M3 3h18v18H3z"/>','<path d="M12 1 23 12 12 23 1 12z"/>'].map(p=>`<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true">${p}</svg>`);
const COUL=[['a','#0d4db0','Bleu'],['b','#b44f00','Orange'],['c','#0b6b2e','Vert'],['d','#b88a00','Jaune']];
// Haut gauche, haut droite, bas gauche, bas droite : même place que les touches
$('reponses').innerHTML=COUL.map((c,i)=>`<div data-i="${i}" style="--k:var(--${c[0]})">${FORMES[i]}<span></span></div>`).join('');
const touche=i=>`<button class="touche" data-i="${i}" aria-label="${COUL[i][2]}" style="--k:var(--${COUL[i][0]});--o:${COUL[i][1]}" disabled>${FORMES[i]}</button>`;
$('gauche').innerHTML=touche(0)+touche(2); $('droite').innerHTML=touche(1)+touche(3);
// Joueurs affichés ; l'indice 0 est toujours celui qui tient ce téléphone
const SOLO=[{n:'Toi',k:'#ffd23e'},{n:'Zoé',k:'#2fe07a'},{n:'Tom',k:'#35b6ff'},{n:'Léa',k:'#ff5fb0'}], J=SOLO.map(j=>({...j}));

/* ---------- Plateau : fond LED, présentateur animé, effets ---------- */
let enLigne=false; // vrai pendant une partie à plusieurs (voir multi.js)
let T=0, taches=[], saisie=null, chrono=null; const apres=(ms,fn)=>{const o={t:T+ms,fn};taches.push(o);return o}, annule=o=>{taches=taches.filter(x=>x!==o)};
let parle=0, humeur='', regard=.5, secousse=0, energie=0, porteur=-1;
// Palier de qualité : retenu d'une partie à l'autre, baissé tout seul si le téléphone peine (voir fluidite.js)
let palier=(()=>{let v=null;try{v=JSON.parse(localStorage.getItem('kikibuzz-palier'))}catch{}return FLUIDITE.depart(v,Date.now(),navigator.deviceMemory)})(), Q=FLUIDITE.PALIERS[palier];
const qualite=n=>{palier=n;Q=FLUIDITE.PALIERS[n];$('tele').classList.toggle('leger',Q.leger);taille()};
const surveille=FLUIDITE.suivi(palier,{changer:qualite,confirmer:n=>ecrire('palier',{p:n,t:Date.now()})});
const G=$('scene').getContext('webgl',{alpha:false,antialias:palier>0,premultipliedAlpha:true}), FX=$('fx').getContext('2d');
const prog=(v,f)=>{const p=G.createProgram();for(const[t,c]of[[G.VERTEX_SHADER,v],[G.FRAGMENT_SHADER,f]]){const o=G.createShader(t);G.shaderSource(o,c);G.compileShader(o);if(!G.getShaderParameter(o,G.COMPILE_STATUS))throw Error(G.getShaderInfoLog(o));G.attachShader(p,o)}G.linkProgram(p);const u={};for(let i=0;i<G.getProgramParameter(p,G.ACTIVE_UNIFORMS);i++){const n=G.getActiveUniform(p,i).name;u[n]=G.getUniformLocation(p,n)}return{p,u,a:G.getAttribLocation(p,'aP')}};
const creeFond=()=>prog('attribute vec2 aP;void main(){gl_Position=vec4(aP,0.,1.);}',`precision highp float;uniform vec2 uR;uniform float uT,uE;uniform vec3 uA,uB;
float h(float n){return fract(sin(n*91.7)*43758.5);}
void main(){vec2 p=(gl_FragCoord.xy-.5*uR)/min(uR.x,uR.y);p.y-=.06;float m=pow(pow(abs(p.x)*.92,5.)+pow(abs(p.y),5.),.2),an=atan(p.y,p.x);
 vec3 c=mix(uB*.62,vec3(.035,.02,.13),smoothstep(.05,1.05,length(p)));c+=mix(uA,vec3(1.),.25)*.55*exp(-dot(p,p)*5.5)*(1.+uE*.5);
 float k=log(max(m,.02))*3.4-uT*(.35+uE*1.1),i=floor(k),f=fract(k),d=abs(f-.5),seg=step(.42,fract(an*2.55+i*.37+uT*(mod(i,2.)<1.?.5:-.5)*(1.+uE*3.)));
 vec3 t=mod(i,2.)<1.?uA:uB,w=mix(t,vec3(1.),.55);float pr=smoothstep(.16,.6,m);c+=pr*(w*smoothstep(.075,.05,d)*(.25+.95*seg)+t*exp(-d*11.)*(.18+.5*seg));
 for(float j=0.;j<6.;j++){float a=(j-2.5)*.36+sin(uT*(.7+uE)+j*1.9)*.3;vec2 q=p-vec2((j-2.5)*.24,.78);float s=q.x*cos(a)+q.y*sin(a),l=-q.x*sin(a)*-1.-q.y*cos(a);l=max(l,0.);c+=(mod(j,2.)<1.?vec3(1.,.96,.88):uA)*smoothstep(.02+l*.11,0.,abs(s))*step(.001,l)*.2*(1.+uE)*exp(-l*.9);}
 c*=1.-.35*smoothstep(.45,1.1,length(p));gl_FragColor=vec4(pow(c,vec3(.92)),1.);}`);
// Décor LED calculé en plus petit, puis agrandi derrière Jean-Mi : pour les téléphones peu puissants
const creeCopie=()=>prog('attribute vec2 aP;varying vec2 v;void main(){v=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}','precision mediump float;varying vec2 v;uniform sampler2D uI;void main(){gl_FragColor=texture2D(uI,v);}');
// Le présentateur est ton image, posée sur un maillage fin que l'on déforme (repères en pixels de l'image)
const creePerso=()=>prog(`attribute vec2 aP;varying vec2 vT;uniform vec2 uR,uC,uD;uniform float uZ,uJ,uS,uBr,uBt,uYa,uPi,uTe,uMe,uBg,uMg,uBd,uRe,uCo,uSq;
vec2 tour(vec2 p,vec2 c,float a){p-=c;return c+vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a));}
void main(){vT=aP/vec2(1024.,1536.);vec2 p=aP,e=vec2(.952,.307),n=vec2(-.307,.952),q=aP-vec2(521.,247.);float s=dot(q,e),v=dot(q,n),k=clamp(1.-s*s/1764.,0.,1.);
 float hb=10.4*sqrt(k),hl=24.*pow(k,.55)+1.,la=exp(-s*s/1444.*1.3/(1.+max(v-24.,0.)*.02));p+=n*uJ*smoothstep(hb,hl,v)*la*(1.-smoothstep(80.,135.,v));
 vec2 g=aP-vec2(482.5,234.),d=aP-vec2(560.,259.);float ra=uS>0.?300.:520.,a=exp(-dot(g,g)/ra),b=exp(-dot(d,d)/ra);p-=n*uS*(uS>0.?4.:17.)*(a+b);p+=e*max(uS,0.)*3.*(b-a);
 g=aP-vec2(506.,127.);d=aP-vec2(581.,151.);a=exp(-g.x*g.x/620.-g.y*g.y/190.);b=exp(-d.x*d.x/420.-d.y*d.y/190.);p.y-=uBr*(a+b)+uBt*(a*g.x-b*d.x)*.34;
 float te=smoothstep(352.,285.,aP.y)*smoothstep(668.,636.,aP.x);d=(aP-vec2(548.,215.))/92.;float re=exp(-dot(d,d));p.x+=te*uYa*(15.*re-5.);p.y+=te*uPi*(11.*re-3.);a=max(0.,(125.-aP.y)/125.);p.x+=te*uMe*a*a;p=mix(p,tour(p,vec2(478.,345.),uTe),te);
 float bg=smoothstep(398.,285.,aP.x)*smoothstep(730.,665.,aP.y)*smoothstep(335.,372.,aP.y+max(aP.x-330.,0.));p=mix(p,tour(p,vec2(275.,560.),uMg),bg*smoothstep(298.,250.,aP.x));p=mix(p,tour(p,vec2(372.,480.),uBg),bg);
 float bd=smoothstep(664.,738.,aP.x)*smoothstep(745.,690.,aP.y);p=mix(p,tour(p,vec2(688.,505.),uBd),bd);
 a=exp(-pow((aP.y-520.)/170.,2.));p.x+=(aP.x-520.)*uRe*a;p.y-=uRe*220.*smoothstep(640.,360.,aP.y);
 p=tour(p,vec2(500.,1500.),uCo);p.y=1536.-(1536.-p.y)*uSq;p.x=520.+(p.x-520.)*(2.-uSq);p+=uD;
 vec2 o=(p-uC)*uZ/uR*2.;gl_Position=vec4(o.x,-o.y,0.,1.);}`,`precision highp float;varying vec2 vT;uniform sampler2D uI;uniform vec2 uG;uniform float uCl,uE;uniform vec3 uA,uB;
vec4 paup(vec4 c,vec2 p,vec2 o,vec2 r,float ti,vec3 pe){vec2 d=p-o;d=vec2(d.x+d.y*ti,d.y-d.x*ti)/r;float w=1.-d.x*d.x;if(w<=0.)return c;w=pow(w,.62);float v=d.y/w,l=mix(-1.25,.86,uCl);if(abs(v)>1.12)return c;float m=smoothstep(l+.06,l-.06,v)*smoothstep(1.12,.98,abs(v));c.rgb=mix(c.rgb,pe*(.9+.12*(v+1.)*.5),m);float li=smoothstep(.17,.07,abs(v-l))*step(.12,uCl);c.rgb=mix(c.rgb,vec3(.23,.1,.06),li*.92);return c;}
void main(){vec2 p=vT*vec2(1024.,1536.),t=p;vec2 a=(p-vec2(495.5,173.5))/vec2(13.,10.5),b=(p-vec2(565.,191.5))/vec2(11.,10.);t-=uG*(exp(-dot(a,a)*1.1)+.85*exp(-dot(b,b)*1.1));
 vec4 c=texture2D(uI,t/vec2(1024.,1536.));if(c.a<.004)discard;if(uCl>.02){c=paup(c,p,vec2(499.,173.5),vec2(21.5,14.),.09,PEAU1);c=paup(c,p,vec2(569.,191.5),vec2(14.2,13.4),.12,PEAU2);}
 float x=5.5/1024.,y=4./1536.,g=max(0.,c.a-texture2D(uI,vT+vec2(-x,-y)).a),d=max(0.,c.a-texture2D(uI,vT+vec2(x,-y)).a);c.rgb+=(uA*g*.75+uB*d*.95)*(.7+uE*.6);c.rgb*=1.+.1*uE;gl_FragColor=vec4(min(c.rgb,vec3(c.a)),c.a);}`.replace('PEAU1','vec3(.96,.63,.42)').replace('PEAU2','vec3(.95,.61,.40)'));
const pas=l=>{const o=[l[0][0]];for(const[a,b,n]of l)for(let i=1;i<=n;i++)o.push(a+(b-a)*i/n);return o},gx=pas([[0,460,40],[460,605,58],[605,1024,38]]),gy=pas([[0,110,12],[110,345,94],[345,760,42],[760,1536,24]]),pts=[],ind=[];
gy.forEach((y,j)=>gx.forEach((x,i)=>{pts.push(x,y);if(i&&j){const q=j*gx.length+i;ind.push(q,q-1,q-gx.length,q-1,q-gx.length-1,q-gx.length)}}));const fin=ind.length;
// À la suite, le maillage allégé : une ligne et une colonne sur deux
for(let j=2;j<gy.length;j+=2)for(let i=2;i<gx.length;i+=2){const q=j*gx.length+i,h=2*gx.length;ind.push(q,q-2,q-h,q-2,q-h-2,q-h)}
// Tout ce qui vit dans la carte graphique : refait si le téléphone l'efface (application en arrière-plan)
let FOND,PERSO,COPIE,petit,portraitTex,quad,vb,ib,pret=false;const img=new Image();
function decor(){FOND=creeFond();PERSO=creePerso();COPIE=petit=null;quad=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,quad);G.bufferData(G.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),G.STATIC_DRAW);vb=G.createBuffer();ib=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,vb);G.bufferData(G.ARRAY_BUFFER,new Float32Array(pts),G.STATIC_DRAW);G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,ib);G.bufferData(G.ELEMENT_ARRAY_BUFFER,new Uint16Array(ind),G.STATIC_DRAW);
G.blendFunc(G.ONE,G.ONE_MINUS_SRC_ALPHA);if(img.naturalWidth)portrait()}
function portrait(){portraitTex=G.createTexture();G.bindTexture(G.TEXTURE_2D,portraitTex);G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);G.texImage2D(G.TEXTURE_2D,0,G.RGBA,G.RGBA,G.UNSIGNED_BYTE,img);for(const[a,b]of[[G.TEXTURE_WRAP_S,G.CLAMP_TO_EDGE],[G.TEXTURE_WRAP_T,G.CLAMP_TO_EDGE],[G.TEXTURE_MIN_FILTER,G.LINEAR],[G.TEXTURE_MAG_FILTER,G.LINEAR]])G.texParameteri(G.TEXTURE_2D,a,b);pret=true}
// Petite toile du décor, refaite quand sa taille change
function toileFond(l,h){COPIE??=creeCopie();if(petit?.l===l&&petit.h===h)return;if(petit){G.deleteTexture(petit.tex);G.deleteFramebuffer(petit.fb)}
 const tex=G.createTexture(),fb=G.createFramebuffer();petit={l,h,tex,fb,n:0};G.bindTexture(G.TEXTURE_2D,tex);G.texImage2D(G.TEXTURE_2D,0,G.RGBA,l,h,0,G.RGBA,G.UNSIGNED_BYTE,null);
 for(const[a,b]of[[G.TEXTURE_WRAP_S,G.CLAMP_TO_EDGE],[G.TEXTURE_WRAP_T,G.CLAMP_TO_EDGE],[G.TEXTURE_MIN_FILTER,G.LINEAR],[G.TEXTURE_MAG_FILTER,G.LINEAR]])G.texParameteri(G.TEXTURE_2D,a,b);
 G.bindFramebuffer(G.FRAMEBUFFER,fb);G.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,tex,0);G.bindFramebuffer(G.FRAMEBUFFER,null)}
decor();img.onload=()=>{if(!G.isContextLost())portrait()};img.src='presentateur.webp';
$('scene').addEventListener('webglcontextlost',e=>{e.preventDefault();pret=false;$('scene').style.visibility='hidden'});
$('scene').addEventListener('webglcontextrestored',()=>{decor();taille();$('scene').style.visibility=''});
// Cadrages : centre et hauteur visible, en pixels de l'image
const PLANS={titre:[505,268,560],hote:[528,236,486],large:[492,335,730],bombe:[600,262,540],podium:[492,330,720],serre:[534,212,392]};
const vise=[...PLANS.titre],vue=[...vise];const plan=(n,sec)=>{$('sortir').classList.toggle('basse',n==='bombe'); // laisse la place à la bombe
 const p=PLANS[typeof n=='number'?'serre':n];p.forEach((v,i)=>{vise[i]=v;if(sec||calme)vue[i]=v})};
const TEINTES={base:['#3d7bff','#ff2f9a'],rapide:['#19d3ff','#6a4dff'],buzz:['#ff3b6b','#ff9a1f'],vol:['#23e08a','#2f7bff'],bombe:['#ff7a1f','#ff1f3d'],or:['#ffcf3a','#ff5a1f']};const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);let cible=TEINTES.base.map(hex);const teinte=cible.map(c=>[...c]);const ambiance=n=>{cible=TEINTES[n].map(hex)};
// Confettis et étincelles
let W=1,Hh=1,D=1;const cf=[];const PAP=['#ffd23e','#35b6ff','#ff4f9a','#2fe07a','#ffffff','#a27bff'];
const lacher=(x=0,y=0,n=130,f=0)=>{if(calme)return;n=Math.min(n,170)*Q.papier;for(let i=0;i<n;i++){const g=i%2;cf.push(f?{x:g?-8:W+8,y:Hh*.92,vx:(g?1:-1)*(90+Math.random()*f*62),vy:-(230+Math.random()*f*66),r:Math.random()*6,c:PAP[i%6],s:5+Math.random()*6}:{x:Math.random()*W,y:-20-Math.random()*Hh*.9,vx:(Math.random()-.5)*40,vy:60+Math.random()*90,r:Math.random()*6,c:PAP[i%6],s:5+Math.random()*7})}};
const etinc=[];const bo={x:.5,y:-.3,s:.5};
let fxVide=false;
function effets(dt,t){const c=FX,vide=!cf.length&&!etinc.length&&porteur<0;if(vide&&fxVide)return; // rien à montrer : la toile est retirée de l'écran
 if(vide!==fxVide){fxVide=vide;$('fx').style.visibility=vide?'hidden':''}c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,W,Hh);
 for(let i=cf.length;i--;){const p=cf[i];p.vy+=(p.vy<150?330:-60)*dt;p.vx*=1-1.1*dt;p.x+=(p.vx+Math.sin(t*4+p.r)*26)*dt;p.y+=p.vy*dt;if(p.y>Hh+20){cf.splice(i,1);continue}c.save();c.translate(p.x,p.y);c.rotate(p.r+t*2.4);c.scale(1,Math.cos(t*7+p.r*3));c.fillStyle=p.c;c.fillRect(-p.s/2,-p.s*.75,p.s,p.s*1.5);c.restore()}
 if(porteur>=0){const moi=porteur===0,k=1-Math.exp(-dt*8);bo.x+=((moi?.76:.83)-bo.x)*k;bo.y+=((moi?.6:.5)-bo.y)*k;bo.s+=((moi?1.15:.72)-bo.s)*k;const v=calme?0:1,R=Math.min(W,Hh)*.17*bo.s*(1+v*.07*Math.abs(Math.sin(t*7))),x=bo.x*W+v*Math.sin(t*41)*(moi?3:1),y=bo.y*Hh;
  if(moi){const g=c.createRadialGradient(W/2,Hh/2,Hh*.3,W/2,Hh/2,W*.75);g.addColorStop(0,'#ff002000');g.addColorStop(1,`rgba(255,0,40,${.32+v*.2*Math.sin(t*9)})`);c.fillStyle=g;c.fillRect(0,0,W,Hh)}
  let g=c.createRadialGradient(x,y,R*.6,x,y,R*2.1);g.addColorStop(0,'#ff8a1faa');g.addColorStop(1,'#ff5a0000');c.fillStyle=g;c.fillRect(x-R*2.2,y-R*2.2,R*4.4,R*4.4);c.lineCap='round';c.strokeStyle='#e9c795';c.lineWidth=R*.13;const fx=x+R*.95,fy=y-R*1.42;c.beginPath();c.moveTo(x+R*.45,y-R*.9);c.quadraticCurveTo(x+R*.5,y-R*1.5,fx,fy);c.stroke();c.save();c.translate(x+R*.45,y-R*.86);c.rotate(.48);c.fillStyle='#4a4560';c.fillRect(-R*.24,-R*.2,R*.48,R*.32);c.restore();
  g=c.createRadialGradient(x-R*.35,y-R*.42,R*.05,x,y,R);g.addColorStop(0,'#8f89b5');g.addColorStop(.28,'#37304f');g.addColorStop(1,'#0c0818');c.fillStyle=g;c.beginPath();c.arc(x,y,R,0,7);c.fill();c.strokeStyle='#ff9a3faa';c.lineWidth=R*.05;c.beginPath();c.arc(x,y,R*.95,.1,1.7);c.stroke();c.fillStyle='#fff';c.font=`900 ${R*(moi?.52:.42)}px Lexend,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(J[porteur].n,x,y+R*.06);
  if(v)for(let i=0;i<3;i++)etinc.push({x:fx,y:fy,vx:(Math.random()-.5)*190,vy:(Math.random()-.7)*190,v:1});c.fillStyle='#fff6c4';c.beginPath();c.arc(fx,fy,R*(.13+Math.random()*.08),0,7);c.fill()}
 for(let i=etinc.length;i--;){const p=etinc[i];if((p.v-=dt*2.6)<=0){etinc.splice(i,1);continue}p.vy+=300*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;c.fillStyle=`rgba(255,${150+100*p.v|0},${70*p.v|0},${p.v})`;c.beginPath();c.arc(p.x,p.y,2.4*p.v+.4,0,7);c.fill()}}
function taille(){W=$('plateau').clientWidth;Hh=$('plateau').clientHeight;D=Math.min(devicePixelRatio||1,Q.px);for(const c of[$('scene'),$('fx')]){c.width=Math.round(W*D);c.height=Math.round(Hh*D)}G.viewport(0,0,$('scene').width,$('scene').height)}
const ro=new ResizeObserver(taille);ro.observe($('plateau'));qualite(palier);
// Pose courante, qui glisse vers la pose voulue
const po={j:-12,s:0,br:0,bt:0,ya:0,pi:0,te:0,me:0,bg:0,mg:0,bd:0,gx:0,gy:0,y:0};let avant=performance.now(),clin=2,tePrec=0,geste=0,gt=0;
function image(now){requestAnimationFrame(image); // en premier : une erreur dans une scène ne fige pas le jeu
  surveille((now-avant)/1000);
  const dt=Math.min(.05,(now-avant)/1000), t=now/1000; T+=Math.min(250,now-avant); avant=now; if(taches.length){const f=taches.filter(o=>o.t<=T).sort((a,b)=>a.t-b.t);if(f.length){taches=taches.filter(o=>o.t>T);f.forEach(o=>o.fn())}}
  if(saisie){const n=Math.min(saisie.txt.length,1+Math.floor((T-saisie.d)/saisie.ms));if(n!==saisie.n){saisie.n=n;$('question').textContent=saisie.txt.slice(0,n)}}
  const v=calme?0:1,cause=T<parle,joie=humeur=='joie',aie=humeur=='aie',k=1-Math.exp(-dt*9),kl=1-Math.exp(-dt*4.5),va=(n,x,q=k)=>{po[n]+=(x-po[n])*q},s=Math.sin;
  vue.forEach((x,i)=>vue[i]+=(vise[i]-x)*kl);secousse*=Math.exp(-dt*5);energie+=((joie?1:cause?.25:0)-energie)*k;cible.forEach((c,i)=>c.forEach((x,n)=>teinte[i][n]+=(x-teinte[i][n])*kl));
  if((gt-=dt)<0){gt=1.1+Math.random()*1.5;geste=Math.random()}
  const syl=voix?ouverture():Math.abs(s(t*12.5)*s(t*4.9)+.35*s(t*21));va('j',cause?-11+21*Math.min(1,syl):joie?7+2*s(t*9):aie?-9:-12,Math.min(1,dt*24));va('s',aie?-1:joie?1:cause?.15+.3*s(t*2.1):.35);
  va('br',joie?6:aie?1:cause?1+5*Math.max(0,s(t*2.3+geste*4)):1.2*s(t*.8));va('bt',aie?1:joie?-.1:cause?.12*s(t*1.7):0);
  va('ya',v*(cause?.55*s(t*1.15)+.35*s(t*2.7):.4*s(t*.6)),kl);va('pi',v*(aie?.9:joie?-.7:cause?.45*s(t*4.1):.25*s(t*.9)));
  va('te',v*(aie?.085:joie?-.03+.05*s(t*8):cause?.05*s(t*1.9)+.022*s(t*4.6):.022*s(t*.9)));const vt=(po.te-tePrec)/Math.max(dt,.001);tePrec=po.te;va('me',Math.max(-16,Math.min(16,vt*26)),kl*1.6);
  va('bg',v*(joie?.2+.09*s(t*9):aie?-.09:cause?.02+.1*s(t*2.6+geste*3)+.05*s(t*4.3):.02*s(t*1.1)));va('mg',v*(joie?.18*s(t*9+1):aie?-.16:cause?.12*s(t*3.4+geste*5):.03*s(t*1.3)));va('bd',v*(joie?.05*s(t*9):cause?-.055+.025*s(t*3.1):.012*s(t*1.2)));
  va('gx',cause?1.2*s(t*.9):saisie?1:1.6*s(t*.5));va('gy',saisie&&!cause?2.2:aie?1.6:.4*s(t*.7));
  if((clin-=dt)<0)clin=1.8+Math.random()*2.8;const cl=clin<.16?Math.sin(clin/.16*Math.PI):aie&&clin<.9?.35:0;const saut=joie?v*Math.abs(s(t*8)):0;
  G.disable(G.BLEND);let u=FOND.u,l=W*D,h=Hh*D;const reduit=Q.fond<1&&!G.isContextLost();if(reduit){l=Math.max(1,Math.round(l*Q.fond));h=Math.max(1,Math.round(h*Q.fond));toileFond(l,h)}
  if(!reduit||petit.n++%Q.rythme===0){if(reduit){G.bindFramebuffer(G.FRAMEBUFFER,petit.fb);G.viewport(0,0,l,h)}G.useProgram(FOND.p);G.bindBuffer(G.ARRAY_BUFFER,quad);G.enableVertexAttribArray(FOND.a);G.vertexAttribPointer(FOND.a,2,G.FLOAT,false,0,0);G.uniform2f(u.uR,l,h);G.uniform1f(u.uT,v*t%600);G.uniform1f(u.uE,energie);G.uniform3fv(u.uA,teinte[0]);G.uniform3fv(u.uB,teinte[1]);G.drawArrays(G.TRIANGLES,0,3)}
  if(reduit){G.bindFramebuffer(G.FRAMEBUFFER,null);G.viewport(0,0,$('scene').width,$('scene').height);G.useProgram(COPIE.p);G.bindTexture(G.TEXTURE_2D,petit.tex);G.bindBuffer(G.ARRAY_BUFFER,quad);G.enableVertexAttribArray(COPIE.a);G.vertexAttribPointer(COPIE.a,2,G.FLOAT,false,0,0);G.drawArrays(G.TRIANGLES,0,3)}
  if(pret){G.bindTexture(G.TEXTURE_2D,portraitTex);G.enable(G.BLEND);G.useProgram(PERSO.p);u=PERSO.u;G.bindBuffer(G.ARRAY_BUFFER,vb);G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,ib);G.enableVertexAttribArray(PERSO.a);G.vertexAttribPointer(PERSO.a,2,G.FLOAT,false,0,0);const z=Hh/vue[2]*Math.min(1.12,Math.max(1,(W/Hh)/1.0));
   G.uniform2f(u.uR,W,Hh);G.uniform2f(u.uC,vue[0]+v*(5*s(t*.4)+(Math.random()-.5)*secousse*60),vue[1]+v*(Math.random()-.5)*secousse*60);G.uniform1f(u.uZ,z*(1+.018*s(t*.33)*v));G.uniform2f(u.uD,0,-16*saut-(cause?v*2.5*Math.abs(s(t*4.6)):0));
   const m={uJ:po.j,uS:po.s,uBr:po.br,uBt:po.bt,uYa:po.ya,uPi:po.pi,uTe:po.te,uMe:po.me,uBg:po.bg,uMg:po.mg,uBd:po.bd,uRe:v*.007*s(t*1.7),uCo:v*(joie?.012*s(t*8*.5):.007*s(t*.8)),uSq:1+(joie?.012*(saut-.5):0),uCl:cl,uE:energie};for(const n in m)G.uniform1f(u[n],m[n]);G.uniform2f(u.uG,po.gx,po.gy);G.uniform3fv(u.uA,teinte[0]);G.uniform3fv(u.uB,teinte[1]);G.drawElements(G.TRIANGLES,Q.maille>1?ind.length-fin:fin,G.UNSIGNED_SHORT,Q.maille>1?fin*2:0)}
  if(enLigne)defiler();effets(dt,t);if(chrono){const r=Math.max(0,1-(T-chrono.d)/chrono.ms);$('anneau').style.setProperty('--t',Q.leger?Math.ceil(r*90)/90:r)}}
requestAnimationFrame(image);

/* ---------- Son ---------- */
let AC=null; const son=()=>$('son').value;
// À plusieurs dans la même pièce : muet = ce téléphone ne parle pas, discret = il ne joue pas non plus les jingles
let muet=false, discret=false; const ouvreSon=()=>{try{AC??=new(window.AudioContext||webkitAudioContext)();AC.resume();chargeBuzzers()}catch{}};
// Tout le son du jeu passe par ici : l'anti-écho (echo.js) doit savoir ce que joue le haut-parleur
let SORTIE=null; const hautParleur=()=>{if(!SORTIE){SORTIE=AC.createGain();SORTIE.connect(AC.destination)}return SORTIE};
const note=(f,d,o={})=>{if(!AC||discret||son()=='non')return;const t=AC.currentTime+(o.a||0),s=AC.createOscillator(),g=AC.createGain();s.type=o.t||'square';s.frequency.setValueAtTime(f,t);if(o.f)s.frequency.exponentialRampToValueAtTime(o.f,t+d);g.gain.setValueAtTime(o.v||.07,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(g).connect(hautParleur());s.start(t);s.stop(t+d)};
const souffle=(d,v=.4)=>{if(!AC||discret||son()=='non')return;const n=AC.sampleRate*d|0,b=AC.createBuffer(1,n,AC.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*(1-i/n)**2;const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();f.frequency.value=900;g.gain.value=v;s.buffer=b;s.connect(f).connect(g).connect(hautParleur());s.start()};
const SONS={buzz:()=>{note(190,.45,{t:'sawtooth',v:.12});note(196,.45,{v:.08})},bien:()=>[523,659,784,1047].forEach((f,i)=>note(f,.3,{a:i*.08,t:'triangle',v:.16})),juste:()=>[784,1047].forEach((f,i)=>note(f,.16,{a:i*.07,t:'triangle',v:.14})),rate:()=>{note(240,.7,{f:90,t:'sawtooth',v:.1})},tic:()=>note(900,.05,{t:'triangle',v:.08}),passe:()=>note(300,.2,{f:900,t:'triangle',v:.12}),nouvelle:()=>{[0,.32,.64].forEach(a=>note(420,.3,{f:860,a,t:'sawtooth',v:.09}));note(70,.7,{f:38,a:1,t:'sine',v:.45});[988,1319].forEach((f,i)=>note(f,.5,{a:1+i*.1,t:'triangle',v:.12}))},alerte:()=>[0,.13,.26].forEach(a=>note(990,.1,{a,v:.13})),boum:()=>{souffle(1.1,.7);note(120,.9,{f:30,t:'sine',v:.4})},manche:()=>[392,392,523,659,784].forEach((f,i)=>note(f,i==4?.7:.16,{a:i*.13,t:'sawtooth',v:.07}))};
// Le bruit de buzzer de chacun (voir buzzers.js) ; pas encore chargé, ou introuvable : le buzzer classique le remplace
const BRUITS={}, chargeBuzzer=c=>c==='classique'||!AC?null:BRUITS[c]??=fetch(`buzzers/${c}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>AC.decodeAudioData(b)).then(b=>BRUITS[c]=b).catch(()=>{delete BRUITS[c]});
const chargeBuzzers=()=>Object.keys(BUZZERS.NOMS).forEach(chargeBuzzer);
function buzzDe(j){const b=BRUITS[j?.buzzer];if(!(b instanceof AudioBuffer))return SONS.buzz();if(discret||son()=='non')return;
 const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=.8;s.buffer=b;s.connect(g).connect(hautParleur());s.start()}
// Voix du présentateur : chaque réplique est un morceau de voix/lotN.mp3, retrouvé par son texte (voir voix.js)
const BRUT={}, SONORE=new Map; let voix=null, micro=null, onde=null, bouche=0;
const parole=()=>son()=='tout'&&!muet&&!!AC;
const fichier=n=>BRUT[n]??=fetch(`voix/lot${n}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(()=>{delete BRUT[n]});
async function charge(txt){const k=cle(txt),v=VOIX[k];if(!v||!parole()||SONORE.has(k))return;const o=await fichier(v[0]);if(!o)return;try{const b=await AC.decodeAudioData(o.slice(v[1],v[1]+v[2]));if(SONORE.size>11)SONORE.delete(SONORE.keys().next().value);SONORE.set(k,b)}catch{}}
// Attend que la réplique soit prête ; passé 2,5 s, le jeu continue sans elle
const prete=async(p,txt)=>{await Promise.race([charge(txt),new Promise(r=>setTimeout(r,2500))]);verif(p)};
const audible=txt=>parole()&&SONORE.has(cle(txt)), duree=txt=>audible(txt)||enLigne?TEXTES.duree(txt):txt.length*58;
const chut=()=>{parle=0;if(!voix)return;const{s,g}=voix,t=AC.currentTime;voix=null;g.gain.setValueAtTime(1,t);g.gain.linearRampToValueAtTime(0,t+.05);s.stop(t+.06)};
function dire(txt,depuis=0){chut();const d=duree(txt)-depuis;if(d<=0)return;parle=T+d;if(!audible(txt))return;
 if(!micro){micro=AC.createAnalyser();micro.fftSize=1024;onde=new Uint8Array(1024);micro.connect(hautParleur())}
 const s=AC.createBufferSource(),g=AC.createGain(),moi={s,g};s.buffer=SONORE.get(cle(txt));s.connect(g).connect(micro);s.onended=()=>{if(voix===moi)voix=null};s.start(0,depuis/1000);voix=moi}
// Ouverture de la bouche d'après le volume réel de la voix
const ouverture=()=>{micro.getByteTimeDomainData(onde);let e=0;for(const x of onde)e+=(x-128)**2;return Math.min(1,Math.max(0,Math.sqrt(e/1024)/128*5.2-.06))};
// Télécharge les lots en arrière-plan, les annonces d'abord
async function telecharge(){const sw=navigator.serviceWorker;
 // Première visite : sw.js télécharge déjà tout ; on l'attend, une minute au plus, au lieu de tout prendre deux fois
 if(sw&&isSecureContext&&!sw.controller)await new Promise(r=>{sw.addEventListener('controllerchange',r,{once:true});setTimeout(r,60000)});
 for(const n of new Set(Object.values(VOIX).map(v=>v[0])))if(son()=='tout')await fichier(n)}

/* ---------- Outils du déroulé ---------- */
let partie=0; class Stop extends Error{}
const verif=p=>{if(p!==partie)throw new Stop}, pause=async(p,ms)=>{await new Promise(r=>apres(ms,r));verif(p)};
const hasard=(a,b)=>a+Math.random()*(b-a), tire=l=>l[Math.floor(Math.random()*l.length)], melange=l=>{l=[...l];for(let i=l.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[l[i],l[k]]=[l[k],l[i]]}return l};
const lire=(k,d)=>{try{return JSON.parse(localStorage.getItem('kikibuzz-'+k)??localStorage.getItem('cloue-'+k))??d}catch{return d}}, ecrire=(k,v)=>{try{localStorage.setItem('kikibuzz-'+k,JSON.stringify(v))}catch{}};
// Questions déjà posées sur ce téléphone, retenues d'une partie à l'autre, seul ou à plusieurs (voir tirage.js)
function lireVues(){const v=lire('vues',null);if(v)return TIRAGE.propre(v);
 // Avant la version 1.5, chaque manche avait sa propre liste de numéros
 const l=['qcm','buzz','bombe'].flatMap(t=>{const a=lire('vues-'+t,[]);return Array.isArray(a)?a.map((n,i)=>[i/a.length,`${t}:${n}`]):[]});return TIRAGE.propre(l.sort((a,b)=>a[0]-b[0]).map(x=>x[1]))}
const retient=c=>ecrire('vues',TIRAGE.retenir(lireVues(),c));
function pioche(type){const c=TIRAGE.choisir(type,lireVues(),Math.random,mesThemes());retient(c);const[q,bon,...x]=TIRAGE.question(c),r=melange([bon,...x]);return{q,r,b:r.indexOf(bon)}}
// Thèmes choisis pour jouer seul, retenus d'une partie à l'autre
const mesThemes=()=>TIRAGE.propresThemes(lire('themes',[]));
let ecoute=null; const presse=(v,t=performance.now())=>{if(ecoute)ecoute(v,t)};
document.querySelectorAll('.touche').forEach(b=>{b.addEventListener('pointerdown',e=>{if(!b.disabled)presse(+b.dataset.i,e.timeStamp)});b.addEventListener('click',e=>{if(!e.detail)presse(+b.dataset.i)})});
$('buzz').addEventListener('pointerdown',e=>{if(!$('buzz').disabled)presse('buzz',e.timeStamp)}); $('buzz').addEventListener('click',e=>{if(!e.detail)presse('buzz')}); // clic sans doigt : clavier seulement, sinon un doigt qui se relève répondrait à la question suivante
// Les réponses ne se touchent pas : si on essaie, la touche correspondante se signale
$('reponses').addEventListener('pointerdown',e=>{const i=e.target.closest('[data-i]')?.dataset.i,b=i&&document.querySelector(`.touche[data-i="${i}"]`);if(!b||b.disabled)return;
 document.querySelectorAll('.ici').forEach(x=>x.classList.remove('ici'));void b.offsetWidth;b.classList.add('ici');clearTimeout(b.fin);b.fin=setTimeout(()=>b.classList.remove('ici'),1200)});
addEventListener('keydown',e=>{if(!$('titre').hidden)return;const i='1234'.indexOf(e.key);if(i>=0&&!document.querySelector(`.touche[data-i="${i}"]`).disabled)presse(i)});
const touches=on=>{$('reponses').classList.remove('attente');document.querySelectorAll('.touche').forEach(b=>b.disabled=!on);if(on)document.querySelectorAll('[data-i]').forEach(b=>b.classList.remove('bas','non','oui','choisi'))};
const buzzer=on=>{$('buzz').disabled=!on;$('buzz').classList.toggle('pret',on);if(on)$('buzz').classList.remove('bas')};
// Attend une touche ou un buzz ; v vaut null si le temps est écoulé
const attend=(type,ms,visible=true)=>new Promise(r=>{const d=T,c={d,ms};if(visible)chrono=c;const fin=v=>{annule(f);if(ecoute===g)ecoute=null;if(chrono===c)chrono=null;r({v,rt:T-d})},g=v=>{if((v==='buzz')===(type==='buzz'))fin(v)},f=apres(ms,()=>fin(null));ecoute=g});
const annonce=(t,petit='')=>{const a=$('annonce');a.textContent=t;if(petit){const e=document.createElement('small');e.textContent=petit;a.append(e)}a.classList.remove('va');void a.offsetWidth;a.classList.add('va')};
const flash=()=>{if(calme)return;const e=$('eclair');e.classList.remove('va');void e.offsetWidth;e.classList.add('va')};
function scores(){$('joueurs').classList.toggle('deux',J.length>4);$('joueurs').style.setProperty('--n',Math.min(4,J.length));$('sortir').classList.toggle('deux',J.length>4);$('joueurs').innerHTML=J.map(j=>`<li style="--k:${j.k}" class="${j.porte?'porteur':j.on?'actif':''}${j.suit?' prochain':''}${j.absent?' absent':''}${j.cause?' cause':''}${j.sourd?' sourd':''}"><span>${j.n}</span><b>${j.s}</b>${j.gain?`<i>${j.gain>0?'+':'−'}${Math.abs(j.gain)}</i>`:''}</li>`).join('');J.forEach(j=>j.gain=0)}
const gagne=(i,n)=>{const j=J[i],s=Math.max(0,j.s+n);j.gain=s-j.s;j.s=s;if(n>0)j.saut=1.6};
const montreRep=r=>{$('reponses').classList.toggle('cache',!r);document.querySelectorAll('#reponses span').forEach((e,i)=>{e.textContent=r?r[i]:'';e.parentNode.classList.toggle('vide',!!r&&!r[i]);
 e.style.fontSize='';if(e.scrollWidth>e.clientWidth)e.style.fontSize=Math.floor(155*e.clientWidth/e.scrollWidth)/10+'px';if(e.offsetHeight>e.parentNode.clientHeight)e.style.fontSize='12px'});document.querySelectorAll('[data-i]').forEach(b=>b.classList.remove('bas','non','oui','choisi'))};
const marque=v=>document.querySelectorAll(`[data-i="${v}"]`).forEach(b=>b.classList.add(b.classList.contains('touche')?'bas':'choisi'));
const revele=b=>document.querySelectorAll('#reponses div').forEach((x,i)=>{x.classList.remove('oui','non');x.classList.add(i==b?'oui':'non')});
const texte=t=>{saisie=null;$('question').classList.toggle('long',t.length>85);$('question').classList.toggle('moyen',t.length>26);$('question').textContent=t};
const taper=(t,ms,deja=0)=>{texte(t);$('question').textContent=t.slice(0,deja);saisie={txt:t,ms,d:T-deja*ms,n:-1}};
// Qui a la bombe ? phase : 'passe' (elle arrive) ou 'joue' (question posée). suivant : celui qui l'aura après
function etatBombe(i,suivant,phase){finAnnonce();plan('bombe');const e=$('tele').classList,n=J[i]?.n??'Un joueur',moi=i===0;e.add('bombe');e.toggle('amoi',moi);J.forEach((j,k)=>{j.porte=k===i;j.suit=k===suivant&&suivant!==i;j.on=false});scores();
 $('tour').style.setProperty('--k',J[i]?.k??'#fff');$('tour').textContent=moi?(phase==='passe'?'LA BOMBE EST À TOI !':'À TOI DE JOUER !'):phase==='passe'?`La bombe passe à ${n}`:`C'est à ${n} de jouer`;
 const bientot=!moi&&suivant===0;$('consigne').classList.toggle('bientot',bientot);$('consigne').textContent=moi?(phase==='passe'?'Prêt ?':'Réponds vite !'):bientot?'Prépare-toi, tu es le suivant !':'Attends ton tour';
 porteur=i;$('annonce').textContent='';if(phase==='passe'){montreRep(null);touches(false);texte('');if(moi){SONS.alerte();navigator.vibrate?.([90,50,90])}else SONS.passe()}}
// Grande annonce avant chaque bombe, à la place des réponses et du pupitre. La mèche ne s'allume qu'après
const ANNONCE_BOMBE=2600;
const finAnnonce=()=>{$('nouvelleBombe').hidden=true};
function nouvelleBombe(k,n){net();plan('hote',true);compteBombe(k,n);porteur=-1;bo.x=.5;bo.y=-.3;const e=$('nouvelleBombe'),fin=k===n;e.style.height=$('tele').offsetHeight-$('ecran').offsetTop+'px';e.classList.toggle('derniere',fin&&n>1);
 $('titreBombe').textContent=fin&&n>1?'Dernière bombe\u00a0!':k===1?'Première bombe\u00a0!':'Nouvelle bombe\u00a0!';$('numeroBombe').textContent=`${k} sur ${n}`;
 $('rangBombes').replaceChildren(...Array.from({length:n},(_,i)=>{const b=document.createElement('i');b.className=i<k-1?'faite':i===k-1?'la':'';return b}));
 e.hidden=false;ambiance('bombe');SONS.nouvelle();flash();secousse=calme?0:.3;apres(1000,()=>{if(!e.hidden)secousse=calme?0:.6});navigator.vibrate?.([120,200,120,200,300])}
const sansBombe=()=>{$('tele').classList.remove('bombe','amoi');J.forEach(j=>{j.porte=j.suit=false})};
// Écran des scores, entre deux manches et à la fin. avant : les scores au début de la manche, dans l'ordre de J
const ordreDe=l=>l.map((_,i)=>i).sort((a,b)=>l[b]-l[a]||a-b), rangDe=(l,i)=>l.filter(x=>x>l[i]).length+1;
function ecranScores(titre,avant,suite){sansBombe();$('ecran').hidden=$('pupitre').hidden=$('joueurs').hidden=true;$('bilan').hidden=false;$('titreBilan').textContent=titre;$('suiteBilan').textContent=suite;
 const apresL=J.map(j=>j.s),maxi=Math.max(1,...apresL,...avant),h=J.length>5?40:54;$('classement').style.setProperty('--h',h+'px');$('classement').style.minHeight=J.length*h+'px';
 const lignes=J.map((j,i)=>{const li=document.createElement('li');li.style.setProperty('--k',j.k);li.classList.toggle('moi',i===0);for(const c of['rang','nom','gain','total']){const e=document.createElement('span');e.className=c;li.append(e)}li.children[1].textContent=j.n;return li});
 const place=(l,fini)=>{ordreDe(l).forEach((i,r)=>{const li=lignes[i],d=apresL[i]-avant[i];li.style.setProperty('--r',r);li.style.setProperty('--l',Math.max(0,l[i]/maxi*100)+'%');li.children[0].textContent=rangDe(l,i);li.children[3].textContent=l[i];li.classList.toggle('premier',fini&&rangDe(l,i)===1);
  li.children[2].textContent=fini?(d>0?`+${d}`:d<0?`−${-d}`:''):'';li.children[2].classList.toggle('perdu',d<0)})};
 $('classement').replaceChildren(...lignes);place(avant,false);apres(calme?0:900,()=>{place(apresL,true);SONS.passe()})}
// Qui a marqué le plus pendant la manche ?
function finDeManche(nom,suivante,avant,mot){net();ambiance('or');plan('podium');humeur='joie';regard=.6;const d=J.map((j,i)=>j.s-avant[i]),m=Math.max(...d),g=J.filter((_,i)=>m>0&&d[i]===m);
 annonce(!g.length?'Aucun gagnant !':g.length>1?'Manche à égalité !':g[0]===J[0]?'Tu gagnes la manche !':`${g[0].n} gagne la manche !`);SONS.manche();if(g.includes(J[0]))lacher();else lacher(0,2,60,4);
 ecranScores(`Bilan : ${nom}`,avant,`Prochaine manche : ${suivante}`);apres(700,()=>dire(mot))}
const net=()=>{sansBombe();finAnnonce();if(!$('bilan').hidden){$('bilan').hidden=true;$('ecran').hidden=$('pupitre').hidden=$('joueurs').hidden=false}$('buzz').classList.remove('bas');$('anneau').style.setProperty('--t',1);$('rapide').hidden=true;humeur='';saisie=null;$('annonce').textContent='';J.forEach(j=>{j.on=j.triste=j.suie=j.bz=false});scores();montreRep(null);touches(false);buzzer(false);regard=.5};

/* ---------- Jean-Mi ---------- */



const mot=c=>{const t=tire(MOTS[c].filter(m=>m!==mot.d));mot.d=t;return t};
async function reaction(p,ok,titre,cat){const m=mot(cat);await prete(p,m);humeur=ok?'joie':'aie';regard=ok?.35:.7;annonce(titre,m);(ok?SONS.bien:SONS.rate)();if(ok)lacher(0,2.5,70,5);dire(m);await pause(p,Math.max(2100,duree(m)+350));humeur=''}
async function manche(p,nom,regle){net();ambiance({'Rapidité':'rapide','Au buzzer':'buzz','Vol de points':'vol','La bombe':'bombe'}[nom]);plan('large');SONS.manche();annonce(nom);texte(regle);humeur='joie';J.forEach(j=>j.saut=1);await Promise.all([pause(p,900),charge(REGLES[nom])]);humeur='';plan('hote');dire(REGLES[nom]);await pause(p,Math.max(2500,duree(REGLES[nom])+250));$('annonce').textContent=''}
async function bienvenue(p){net();plan('hote',true);SONS.manche();const t=tire(BONSOIR);texte(t);annonce('Jean-Mi');humeur='joie';await Promise.all([pause(p,900),prete(p,t)]);humeur='';dire(t);await pause(p,duree(t)+300)}

/* ---------- Adversaires ---------- */
// Zoé fonce, Tom réfléchit, Léa est équilibrée
const TEMPS=[0,.75,1.25,1], FIABLE=[0,-.1,.1,0]; let nv=1;
const sait=i=>Math.random()<[.42,.6,.8][nv]+FIABLE[i];
const reflexion=i=>hasard(1700,6200)*TEMPS[i]*[1.3,1,.72][nv];
const autreQue=b=>(b+1+Math.floor(Math.random()*3))%4;

/* ---------- Manches ---------- */
// Affiche le plus rapide parmi les bonnes réponses, et ton temps si ce n'est pas toi
const secondes=ms=>(ms/1000).toFixed(1).replace('.',',')+' s', nomDe=i=>i?J[i].n:J[0].n==='Toi'?'toi':J[0].n;
function plusRapide(res,pref){const g=res.map((x,i)=>({...x,i})).filter(x=>x.ok).sort((a,b)=>a.rt-b.rt||(b.i===pref)-(a.i===pref))[0];if(!g)return;const e=$('rapide');e.style.setProperty('--k',J[g.i].k);e.textContent=`Le plus rapide : ${nomDe(g.i)}, ${secondes(g.rt)}`+(g.i&&res[0].ok?` (toi : ${secondes(res[0].rt)})`:'');e.hidden=false}
// Après un vol : qui a pris combien à qui, à la place de la question et des cartes, qui ne sont plus à jour
function resultatVol(de,vers,butin,hasardee){montreRep(null);const n=i=>J[i]?.n??'Un joueur';
 texte((hasardee?'Temps écoulé, victime tirée au sort. ':'')+(!butin?'Aucun point à prendre.':de===0?`Tu voles ${butin} points à ${n(vers)}.`:vers===0?`${n(de)} te vole ${butin} points.`:`${n(de)} vole ${butin} points à ${n(vers)}.`))}
async function tousRepondent(p){ // renvoie, par joueur, {ok, rt}
 const{q,r,b}=pioche('qcm');await prete(p,q);net();plan('hote');dire(q);const lu=audible(q)?duree(q):q.length*26+100;taper(q,lu*.85/q.length);await pause(p,lu+150);montreRep(r);touches(true);SONS.passe();
 const res=J.map((_,i)=>i?{ok:sait(i),rt:Math.min(9800,reflexion(i))}:null);
 const vus=res.map((x,i)=>i&&apres(x.rt,()=>{J[i].on=J[i].bz=true;scores()}));
 const{v,rt}=await attend('rep',10000);verif(p);vus.forEach(o=>o&&annule(o));touches(false);chut();
 if(v!=null){marque(v);SONS.buzz();J[0].bz=true}J.forEach((j,i)=>j.on=i||v!=null);scores();res[0]={ok:v===b,rt,v};await pause(p,750);
 revele(b);plusRapide(res);J.forEach(j=>j.on=false);return res}
async function rapidite(p,n){await manche(p,'Rapidité','Tout le monde répond. Plus tu es rapide, plus tu marques !');
 for(let k=0;k<n;k++){const res=await tousRepondent(p);res.forEach((x,i)=>{if(x.ok)gagne(i,Math.round(200-x.rt/100));else J[i].triste=true});scores();const m=res[0];await reaction(p,m.ok,m.ok?'Bien vu !':m.v==null?'Trop tard !':'Raté !',m.ok?'bien':m.v==null?'tard':'rate')}}
async function vol(p,n){await manche(p,'Vol de points','Le plus rapide à trouver vole 200 points à la victime de son choix !');
 for(let k=0;k<n;k++){const res=await tousRepondent(p);const bons=res.map((x,i)=>({...x,i})).filter(x=>x.ok).sort((a,b)=>a.rt-b.rt);J.forEach((j,i)=>j.triste=!res[i].ok);
  if(!bons.length){await reaction(p,false,'Personne !','rate');continue}
  const g=bons[0].i;J[g].on=true;J[g].saut=1;scores();SONS.bien();annonce(g?`${J[g].n} va voler…`:'À toi de voler !',!g?'':res[0].ok?'Tu avais bon, mais moins vite.':'');await pause(p,1300);
  const cibles=[0,1,2,3].filter(i=>i!==g);let c,hasardee=false;
  if(g){const riche=[...cibles].sort((a,b)=>J[b].s-J[a].s)[0];c=Math.random()<.65?riche:tire(cibles)}
  else{texte('Qui veux-tu dépouiller ?');montreRep([...cibles.map(i=>`${J[i].n}, ${J[i].s} pts`),'']);touches(true);document.querySelectorAll('[data-i="3"]').forEach(b=>{b.disabled=true;b.classList.add('non')});plan('large');const{v}=await attend('rep',6000);verif(p);touches(false);if(v!=null)marque(v);hasardee=v==null;c=hasardee?tire(cibles):cibles[v]}
  const butin=Math.min(200,J[c].s);plan(c);SONS.passe();gagne(c,-butin);J[c].triste=true;gagne(g,butin);scores();const m=butin?mot('vol'):'Il n\'y avait rien à prendre !';resultatVol(g,c,butin,hasardee);annonce(butin?`${g?J[g].n:'Tu'} ${g?'vole':'voles'} ${c?J[c].n:'tes points'} !`:'Poches vides !',m);await prete(p,m);dire(m);await pause(p,2500)}}
async function auBuzzer(p,n){await manche(p,'Au buzzer','Le premier qui buzze répond. Une erreur coûte 100 points !');
 for(let k=0;k<n;k++){const{q,r,b}=pioche('buzz');await prete(p,q);const MS=audible(q)?duree(q)/q.length:52,fin=q.length*MS+4500;net();plan('hote');
  const quand=J.map((_,i)=>i&&Math.random()>.12?q.length*MS*hasard(.62,1.3)*[1.25,1.08,.9][nv]*(.85+TEMPS[i]*.15):Infinity), hors=new Set;let e=0,trouve=false,fautes=[];
  while(!trouve){
   buzzer(!hors.has(0));if(audible(q)){dire(q,Math.max(0,e-300))}else parle=T+Math.max(0,q.length*MS-e);taper(q,MS,Math.min(q.length,Math.floor(e/MS)));
   const suivant=[1,2,3].filter(i=>!hors.has(i)&&quand[i]<fin).sort((x,y)=>quand[x]-quand[y])[0], but=suivant?Math.max(e+350,quand[suivant]):fin;
   const{v,rt}=await attend('buzz',Math.max(50,but-e),false);verif(p);e+=rt;saisie=null;buzzer(false);chut();
   const qui=v?0:suivant??-1;if(qui<0)break;
   buzzDe(J[qui]);flash();J[qui].on=J[qui].bz=true;J[qui].saut=.6;scores();if(!qui)$('buzz').classList.add('bas');plan(qui,true);secousse=.12;annonce(qui?`${J[qui].n} a buzzé !`:'À toi !');montreRep(r);fautes.forEach(f=>document.querySelector(`#reponses [data-i="${f}"]`).classList.add('non'));
   let rep;if(qui){await pause(p,1600);const restes=[0,1,2,3].filter(i=>i!==b&&!fautes.includes(i));rep=sait(qui)||Math.random()<Math.min(.9,e/(q.length*MS)-.45)||!restes.length?b:tire(restes)}
   else{touches(true);rep=(await attend('rep',5000)).v;verif(p);touches(false)}
   if(rep!=null)marque(rep);await pause(p,500);trouve=rep===b;$('buzz').classList.remove('bas');J[qui].on=false;gagne(qui,trouve?250:-100);J[qui].triste=!trouve;scores();
   if(trouve){texte(q);revele(b);lacher(0,1.6,60,4);SONS.bien();annonce('Exact !');await pause(p,1000);plan('hote',true);await reaction(p,true,qui?`Bravo ${J[qui].n} !`:'Bien joué !',qui?'autre':'bien')}
   else{hors.add(qui);if(rep!=null)fautes.push(rep);SONS.rate();const m=mot('autreRate');annonce(rep==null?'Trop tard !':'Raté !',hors.size<4?m:'');if(hors.size<4){await prete(p,m);dire(m)}await pause(p,hors.size<4?Math.max(1200,duree(m)+150):1200);plan('hote',true);if(hors.size>3)break;$('annonce').textContent='';montreRep(null);J.forEach(j=>j.bz=false)}
  }
  if(!trouve){texte(q);montreRep(r);revele(b);await reaction(p,false,'Personne !','tard')}}}
const compteBombe=(k,n)=>{$('compte').textContent=`Bombe ${k} sur ${n}`}, resteBombes=r=>r>1?` Encore ${r} bombes !`:r?' Encore une bombe !':' C\'était la dernière !';
async function laBombe(p,n){await manche(p,'La bombe','Réponds juste pour la refiler au voisin. Elle explose sans prévenir !');
 const ordre=[1,0,2,3];let o=Math.floor(Math.random()*4);
 for(let k=0;k<n;k++){nouvelleBombe(k+1,n);await pause(p,ANNONCE_BOMBE);let fin=T+hasard(15000,60000),vit=true,prolongee=false,retenue=false;const servis=new Set();
  const bat=()=>{if(p!==partie||!vit)return;SONS.tic();apres(hasard(260,420),bat)};bat(); // rythme irrégulier : il ne trahit pas la fin
  // Annonce à qui passe la bombe, avant que sa question apparaisse
  const passer=async()=>{const moi=ordre[o%4]===0,m=mot('atoi');if(moi)await prete(p,m);etatBombe(ordre[o%4],ordre[(o+1)%4],'passe');if(moi)dire(m);await pause(p,moi?Math.max(1100,duree(m)+100):1100);
   // Même règle qu'à plusieurs (src/partie.js) : chacun joue au moins une fois avant l'explosion
   const i=ordre[o%4];if(!servis.has(i)){servis.add(i);if(fin-T<20000){retenue=true;fin=T+20000}}else if(retenue){retenue=false;prolongee=true;fin=T+hasard(5000,30000)}
   if(!prolongee&&fin-T<4000){prolongee=true;fin=T+5000}};await passer();
  while(T<fin){const i=ordre[o%4],{q,r,b}=pioche('bombe');await prete(p,q);etatBombe(i,ordre[(o+1)%4],'joue');texte(q);montreRep(r);dire(q);let v;
   if(i){touches(false);$('reponses').classList.add('attente');await pause(p,Math.min(Math.max(duree(q)+250,hasard(1300,2600)*TEMPS[i]*[1.25,1,.8][nv]),Math.max(50,fin-T)));v=Math.random()<[.7,.8,.9][nv]?b:autreQue(b)}
   else{touches(true);const a=await attend('rep',Math.max(50,fin-T),false);verif(p);v=a.v;touches(false)}
   if(T>=fin||v==null)break;marque(v);if(v===b){SONS.juste();$('tour').textContent=i?'Bonne réponse !':'BIEN JOUÉ !';await pause(p,650);o++;await passer()}else{SONS.rate();$('tour').textContent=i?'Raté, encore une question':'RATÉ ! ENCORE À TOI';await pause(p,1100)}}
  vit=false;chut();const i=ordre[o%4];touches(false);porteur=-1;net();SONS.boum();flash();secousse=calme?0:.7;lacher(0,2.3,90,7);humeur='aie';J[i].suie=J[i].triste=true;gagne(i,-300);scores();const m=mot('boum');annonce('Boum !',m);navigator.vibrate?.(200);await Promise.all([pause(p,900),prete(p,m)]);plan(i);dire(m);texte((i?`${J[i].n} a gardé la bombe trop longtemps.`:'Tu as gardé la bombe trop longtemps.')+resteBombes(n-k-1));await pause(p,2400);o++}}
async function lePodium(p,cle,avant){net();const c=[...J].sort((a,b)=>b.s-a.s),rang=J.filter(j=>j.s>J[0].s).length+1,moi=rang===1,egal=c[1].s===c[0].s;ambiance('or');plan('podium',true);humeur='joie';regard=.6;SONS.manche();lacher();
 const rec=cle?lire('record-'+cle,0):0,neuf=cle&&J[0].s>rec;if(neuf)ecrire('record-'+cle,J[0].s);
 ecranScores('Classement final',avant,neuf?`Nouveau record : ${J[0].s} points !`:'');annonce(egal?'Égalité !':moi?'Tu as gagné !':`${c[0].n} gagne !`);const m=egal?TEXTES.REVANCHE:moi?'Victoire ! Tu les as tous battus !':`Victoire de ${c[0].n} ! On se retrouve pour la revanche ?`;await prete(p,m);dire(m);
 for(let k=0;k<4;k++){c[0].saut=2;c[1].saut=k%2?1:0;await pause(p,1900);if(k==1)lacher()}
 accueil(moi&&egal?`Égalité en tête avec ${J[0].s} points ! On se départage ?`:moi?`Victoire avec ${J[0].s} points ! On remet ça ?`:`Tu finis ${rang}e avec ${J[0].s} points. La revanche ?`)}

/* ---------- Choix des thèmes ---------- */
// La même fenêtre sert à l'accueil et au salon : l'un et l'autre donnent les thèmes de départ et ce qu'il faut faire du choix
let finThemes=null; const caseThemes=()=>[...$('listeThemes').children];
for(const[c,[n]]of[['',['Tous les thèmes']],...Object.entries(THEMES)]){const b=document.createElement('button');b.type='button';b.dataset.t=c;b.textContent=n;$('listeThemes').append(b)}
function cocheThemes(l){caseThemes().forEach(b=>b.setAttribute('aria-pressed',b.dataset.t?l.includes(b.dataset.t):!l.length))}
const themesCoches=()=>caseThemes().filter(b=>b.dataset.t&&b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.t);
$('listeThemes').onclick=e=>{const b=e.target.closest('button');if(!b)return;const t=b.dataset.t,l=themesCoches();cocheThemes(!t?[]:TIRAGE.propresThemes(l.includes(t)?l.filter(x=>x!==t):[...l,t]))};
function choisirThemes(l,fin){finThemes=fin;cocheThemes(l);$('choixThemes').hidden=false;$('listeThemes').scrollTop=0;$('listeThemes').firstChild.focus({preventScroll:true})}
function fermerThemes(garder=true){if($('choixThemes').hidden)return;$('choixThemes').hidden=true;const f=finThemes;finThemes=null;if(garder)f?.(themesCoches())}
$('okThemes').onclick=()=>fermerThemes();
const montreThemes=()=>{$('themes').textContent=TIRAGE.nomThemes(mesThemes())};
$('themes').onclick=()=>choisirThemes(mesThemes(),l=>{ecrire('themes',l);montreThemes();$('themes').focus({preventScroll:true})});montreThemes();

/* ---------- Accueil ---------- */
function range(){porteur=-1;cf.length=0;ambiance('base');J.forEach(j=>j.saut=0)}
const cleRecord=()=>/^\d/.test($('debut').value)?$('debut').value+'-'+$('niveau').value:'';
const montreRecord=()=>{const c=cleRecord(),n=c&&lire('record-'+c,0);$('record').textContent=n?`Record : ${n} pts`:''};
function accueil(t){fermerThemes(false);partie++;taches=[];ecoute=chrono=null;chut();if(t)$('soustitre').textContent=t;net();range();$('joueurs').hidden=$('sortir').hidden=true;$('titre').hidden=false;$('ecran').hidden=$('pupitre').hidden=true;plan('titre',true);$('anneau').style.setProperty('--t',1);montreRecord()}
// Quitter : un premier appui demande confirmation, le second arrête la partie
let doute=0; const sortie=on=>{clearTimeout(doute);$('sortir').classList.toggle('sur',on);$('sortir').textContent=on?'Vraiment ?':'Quitter';if(on)doute=setTimeout(()=>sortie(false),3000)};
$('sortir').onclick=()=>{if(!$('sortir').classList.contains('sur'))return sortie(true);sortie(false);if(enLigne)quitterSalle();else accueil('Partie arrêtée. On recommence ?')};
const nomme=()=>{J[0].n=$('prenom').value.replace(/[<>&"]/g,'').trim()||'Toi';scores()};$('prenom').value=lire('prenom','');$('prenom').onchange=()=>{ecrire('prenom',$('prenom').value.trim());nomme()};$('prenom').onkeydown=e=>{if(e.key==='Enter')$('prenom').blur()};nomme();
// Ton buzzer : le même choix à l'accueil et au salon. Les adversaires du solo ont le leur, et laissent la place au tien
const LISTES=['buzzer','buzzerSalon'], monBuzzer=()=>{const c=lire('buzzer','');return BUZZERS.connu(c)?c:'classique'};
for(const id of LISTES)$(id).replaceChildren(...Object.entries(BUZZERS.NOMS).map(([c,n])=>new Option(n,c)));
function buzzersSolo(){const pris=[J[0].buzzer=monBuzzer()];['guitare','robot','flipper'].forEach((c,i)=>pris.push(J[i+1].buzzer=BUZZERS.attribuer(c,pris)));LISTES.forEach(id=>{$(id).value=pris[0]})}
async function choisitBuzzer(c){ecrire('buzzer',c);if(enLigne)envoyer({t:'buzzer',c});else buzzersSolo();ouvreSon();await chargeBuzzer(c);const d=discret;discret=false;buzzDe({buzzer:c});discret=d}
for(const id of LISTES)$(id).onchange=()=>choisitBuzzer($(id).value);buzzersSolo();
for(const id of['debut','niveau','son']){const v=lire(id);if([...$(id).options].some(o=>o.value===v))$(id).value=v;$(id).onchange=()=>{ecrire(id,$(id).value);montreRecord();if(id=='son')telecharge()}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)chut();else if(AC)AC.resume().catch(()=>{})});
$('go').onclick=async()=>{const p=++partie;ouvreSon();garderAllume();
 const d=$('debut').value,seule=d[0]=='m'?+d[1]:-1,n=seule<0?+d:5,nb=n==8?6:4;nv=+$('niveau').value;J.forEach(j=>j.s=seule>1?500:0);range();$('titre').hidden=true;$('ecran').hidden=$('pupitre').hidden=$('joueurs').hidden=$('sortir').hidden=false;
 const M=[()=>rapidite(p,n),()=>auBuzzer(p,n),()=>vol(p,n),()=>laBombe(p,nb)],NOMS=['Rapidité','Au buzzer','Vol de points','La bombe'];let avant=J.map(j=>j.s);
 try{if(seule<0){await bienvenue(p);for(let k=0;k<4;k++){avant=J.map(j=>j.s);await M[k]();if(k<3){const t=mot('scores');await prete(p,t);finDeManche(NOMS[k],NOMS[k+1],avant,t);await pause(p,6500)}}}else await M[seule]();await lePodium(p,cleRecord(),avant)}catch(e){if(!(e instanceof Stop))throw e}};
J.forEach(j=>{j.s=0}); accueil(); telecharge();
// Garde l'écran allumé pendant une partie
let verrou=null; async function garderAllume(){try{if(!verrou||verrou.released)verrou=await navigator.wakeLock?.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('titre').hidden)garderAllume()});
