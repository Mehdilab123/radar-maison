'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),ok=u=>/^https:\/\//.test(u||'')?esc(u):'';
const I=(p)=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`,IC={
  maison:I('<path d="M4 11 12 4l8 7v9h-5.500v-6h-5v6H4z"/>'),carte:I('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'),coeur:I('<path d="M12 20S3.500 14.800 3.500 9A4.600 4.600 0 0 1 12 6.600 4.600 4.600 0 0 1 20.500 9C20.500 14.800 12 20 12 20z"/>'),
  filtre:I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),gauche:I('<path d="m14.500 5-7 7 7 7"/>'),droite:I('<path d="m9.500 5 7 7-7 7"/>'),croix:I('<path d="M6 6l12 12M18 6 6 18"/>'),
  part:I('<path d="M12 15V4M8 7.500 12 4l4 3.500M5 12v8h14v-8"/>'),regl:I('<circle cx="12" cy="12" r="3"/><path d="M10.300 3h3.400l.5 2.600 1.900 1.100 2.500-.9 1.700 2.900-2 1.800v2.200l2 1.800-1.700 2.900-2.500-.9-1.900 1.100-.5 2.600h-3.400l-.5-2.600-1.900-1.100-2.500.9-1.700-2.900 2-1.800v-2.200l-2-1.800 1.700-2.900 2.500.9 1.900-1.100z"/>'),plus:I('<path d="M12 6v12M6 12h12"/>'),moins:I('<path d="M6 12h12"/>'),comp:I('<rect x="3.500" y="5" width="7" height="14" rx="1.500"/><rect x="13.500" y="5" width="7" height="14" rx="1.500"/>')};
const nb=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g,'\u00a0'),eur=n=>nb(n)+'\u00a0€',jour=d=>new Date(d+'T12:00').toLocaleDateString('fr-BE',{day:'numeric',month:'long'});
const age=m=>Math.max(0,Math.round((new Date().setHours(12,0,0,0)-new Date(m.enligne+'T12:00'))/864e5)),depuis=m=>{const n=age(m);return n?n+(n>1?' jours':' jour'):'aujourd’hui'};
const enVente=m=>m.enligne?`En vente depuis le ${jour(m.enligne)}${libre(m)?` (${depuis(m)})`:''}`:'';
const DISPO={AVAILABLE:'Disponible',OPTION:'Sous option',SOLD:'Vendue',RETIREE:'Annonce retirée'};
const STATUT={contacter:'À contacter',visite:'Visite prévue',visitee:'Visitée',offre:'Offre faite',ecartee:'Écartée'};
let D={maisons:[],mail:''},page='',posListe=0,pas=0,carte=null,choix;

/* Tout ce qui est personnel (favoris, notes, crédit, lieu de travail) reste dans ce navigateur. Rien de cela n'est dans le dépôt. */
const lit=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},ecrit=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let W=lit('travail',null),V=lit('voiture',{}),T=lit('transport',{}),S=lit('suivi',{}),F=lit('filtres',{}),C0=lit('comparer',[]),K={apport:30000,duree:25,taux:4.5,...lit('credit',{})};
choix=Array.isArray(C0)?C0.slice(0,3):[];
const moi=id=>S[id]||{};
function note(id,x,m){
  const s={...moi(id),...x};if(m)s.v={ville:m.ville,prix:m.prix};
  for(const k in s)if(s[k]===''||s[k]==null||s[k]===false||(Array.isArray(s[k])&&!s[k].length))delete s[k];
  if(Object.keys(s).some(k=>k!=='v'))S[id]=s;else delete S[id];
  if(!ecrit('suivi',S))mot('Ce navigateur refuse d’enregistrer. Ton suivi sera perdu à la fermeture.');nav();
}
let minuteur;
function mot(t,bouton,faire){clearTimeout(minuteur);$('mot').innerHTML=`<span>${esc(t)}</span>${bouton?`<button type="button">${esc(bouton)}</button>`:''}`;if(bouton)$('mot').querySelector('button').onclick=()=>{$('mot').innerHTML='';faire()};minuteur=setTimeout(()=>$('mot').innerHTML='',bouton?6000:3200)}

/* Trajets */
const REF={referrerPolicy:'strict-origin-when-cross-origin'},POINTE=1.5,mn=s=>Math.max(1,Math.round(s/60)),duree=m=>m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');
const auto=m=>{if(!W||!m.lat)return null;if(V[m.id])return{s:V[m.id]};const p=Math.PI/180,h=Math.sin((W[0]-m.lat)*p/2)**2+Math.cos(m.lat*p)*Math.cos(W[0]*p)*Math.sin((W[1]-m.lng)*p/2)**2;return{s:(12742*Math.asin(Math.sqrt(h))*1.25/70*60+3)*60,approx:true}};
const enVoiture=(m,k=1)=>{const a=auto(m);return a?(a.approx?'~ ':'')+duree(mn(a.s*k)):''};
async function voitures(){
  const l=W?D.maisons.filter(m=>m.lat&&!V[m.id]).slice(0,90):[];if(!l.length)return;
  const r=await fetch('https://router.project-osrm.org/table/v1/driving/'+[[W[1],W[0]],...l.map(m=>[m.lng,m.lat])].map(c=>c.join(',')).join(';')+'?destinations=0&annotations=duration',REF),d=await r.json();
  if(d.code!=='Ok')return;l.forEach((m,i)=>{const s=d.durations[i+1]?.[0];if(s!=null)V[m.id]=Math.round(s)});ecrit('voiture',V);
}
/* Un mardi hors vacances de Noël, arrivée à 8 h 30. */
function mardi(){const d=new Date();do d.setDate(d.getDate()+1);while(d.getDay()!==2||(d.getMonth()===11&&d.getDate()>20)||(d.getMonth()===0&&d.getDate()<5));d.setHours(8,30,0,0);return d}
async function transport(m){
  const c=T[m.id];if(c&&Date.now()-c.le<2592e6)return c;
  const r=await fetch(`https://api.transitous.org/api/v5/plan?fromPlace=${m.lat},${m.lng}&toPlace=${W}&time=${mardi().toISOString()}&arriveBy=true&numItineraries=5`,REF);if(!r.ok)throw 0;
  const d=await r.json(),i=[...(d.itineraries||[]),...(d.direct||[])].sort((a,b)=>a.duration-b.duration)[0];
  const x=i?{le:Date.now(),s:i.duration,dep:i.startTime,arr:i.endTime,corr:i.transfers||0,lignes:i.legs.filter(l=>l.mode!=='WALK').map(l=>[/RAIL|SUBURBAN/.test(l.mode)?'train':/SUBWAY|METRO/.test(l.mode)?'métro':/TRAM/.test(l.mode)?'tram':'bus',l.displayName||l.routeShortName||'',l.from.name,l.to.name]),pied:i.legs.filter(l=>l.mode==='WALK').reduce((a,l)=>a+l.duration,0)}:{le:Date.now(),s:null};
  T[m.id]=x;ecrit('transport',T);return x;
}
const heure=t=>new Date(t).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit'});
function blocRoute(m){
  if(!m.lat)return '';if(!W)return '<section class="bloc"><h2>Trajet vers le travail</h2><p class="det" style="margin:0 0 12px">Indique ton lieu de travail pour voir le temps en voiture et en transports en commun.</p><button type="button" class="b" data-regl>Ajouter mon lieu de travail</button></section>';
  const g=k=>`https://www.google.com/maps/dir/?api=1&origin=${m.lat},${m.lng}&destination=${W}&travelmode=${k}`;
  return `<section class="bloc"><h2>Trajet vers le travail</h2><div class="faits"><div><b id="r-v">${enVoiture(m)}</b><span>en voiture, hors pointe</span></div><div><b id="r-p">${enVoiture(m,POINTE)}</b><span>en voiture, heure de pointe</span></div><div><b id="r-t">…</b><span>en transports en commun</span></div></div><p class="det" id="r-d"></p><a class="lien" href="${esc(g('driving'))}" rel="noopener">Trafic en direct</a><a class="lien" href="${esc(g('transit'))}" rel="noopener">Horaires en direct</a></section>`;
}
async function remplit(m){
  if(!W||!m.lat)return;const ici=()=>location.hash.slice(1)===m.id&&$('r-t');
  if(!V[m.id])voitures().then(()=>{if(ici()){$('r-v').textContent=enVoiture(m);$('r-p').textContent=enVoiture(m,POINTE)}}).catch(()=>{});
  try{const t=await transport(m);if(!ici())return;
    $('r-t').textContent=t.s?duree(mn(t.s)):'Aucun';
    $('r-d').textContent=t.s?(t.lignes.length?`Départ ${heure(t.dep)}, arrivée ${heure(t.arr)} : `+t.lignes.map(l=>`${l[0]} ${l[1]} (${l[2]} à ${l[3]})`).join(', puis ')+`. ${mn(t.pied)} min à pied au total.`:'Tout le trajet se fait à pied.'):'Aucun trajet trouvé pour arriver à 8 h 30 en semaine.';
  }catch{if(ici()){$('r-t').textContent='?';$('r-d').textContent='Les horaires n’ont pas répondu. Essaie « Horaires en direct ».'}}
}

/* Crédit : mensualité constante. Sans m.total, les droits d'enregistrement ne sont pas connus. */
const cout=m=>m.total||m.prix,emprunt=m=>Math.max(0,cout(m)-K.apport);
const mens=m=>{const c=emprunt(m),t=K.taux/1200,n=K.duree*12;return t?c*t/(1-(1+t)**-n):c/n};

/* Lecture des données */
const libre=m=>!m.dispo||m.dispo==='AVAILABLE',neuve=m=>m.premier===D.mail,PEB=['A+','A','B','C','D','E','F'];
const m2=m=>{const x=/^([\d\s]+)€\/m²,? médiane ([\d\s]+)€.*\(([+-][\d,]+)\s*%\)/.exec(m.m2||'');return x?{m:+x[1].replace(/\s/g,''),med:+x[2].replace(/\s/g,''),p:parseFloat(x[3].replace(',','.'))}:null};
const prec=m=>{const p=m.fiche?.['Précompte']||'',d=/~\s?([\d\s]+)€\/an/.exec(p);if(d)return +d[1].replace(/\s/g,'');const k=/RC × ([\d,]+)/.exec(p),rc=/^([\d\s]+)€/.exec(m.fiche?.RC||'');return k&&rc?Math.round(rc[1].replace(/\s/g,'')*parseFloat(k[1].replace(',','.'))):null};
const coupe=t=>{const o=[];let p=0,b='';for(let i=0;i<t.length;i++){const c=t[i];if(c==='(')p++;if(c===')')p--;if(!p&&(c===','||c===';')&&t[i+1]===' '){o.push(b);b='';i++}else b+=c}o.push(b);return o.map(x=>x.trim()).filter(Boolean)};
function questions(m){
  const f=m.fiche||{},flou=v=>!v||/demander|non publié|attente|non précis|à vérifier/i.test(v),q=[];
  if(/non conforme/i.test(f['Électricité']||''))q.push(['elec','Chiffrer la mise en conformité électrique']);else if(flou(f['Électricité']))q.push(['elec','Demander le rapport électrique : conforme ou non ?']);
  if(flou(f.RC))q.push(['rc','Demander le revenu cadastral (RC)']);
  if(flou(f.Chauffage))q.push(['chauf','Quel chauffage, et de quelle année ?']);
  if(flou(f.Toiture))q.push(['toit','Âge du toit, et est-il isolé ?']);
  if(flou(f.Vitrage))q.push(['vitr','Double vitrage partout ?']);
  if(!m.parking?.ok)q.push(['park','Où se garer ? Garage, place ou rue ?']);
  if(!m.jardin)q.push(['jard','Y a-t-il un jardin ou une cour ?']);
  if(f['Disponibilité']&&flou(f['Disponibilité']))q.push(['libre','Quand la maison sera-t-elle libre ?']);
  return q;
}
/* histo : [[date, prix], …] donné par Imino, du plus ancien au plus récent */
const histo=m=>m.histo?.length>1?m.histo:null,baisse=m=>Math.max(0,(histo(m)?histo(m)[0][1]:m.avant||0)-m.prix);
const etiq=m=>(libre(m)?'':`<span class="et ${m.dispo==='OPTION'?'op':'ko'}">${esc(DISPO[m.dispo]||'Indisponible')}</span>`)+(moi(m.id).st?`<span class="et mien">${esc(STATUT[moi(m.id).st]||'')}</span>`:'')+(baisse(m)?`<span class="et ok">Baissée de ${eur(baisse(m))}</span>`:'')+(m.tier==='N'?'<span class="et">À négocier</span>':'');
const plaque=m=>`<span class="pl${m.score<70?' bas':''}" title="Note du radar sur 100"><span class="lu">Note </span>${+m.score}</span>`;
const bref=m=>[m.surface&&m.surface+' m²',m.chambres&&m.chambres+' ch.',m.peb&&'PEB '+m.peb,m.jardin?.ok&&'jardin',m.parking?.ok&&'parking'].filter(Boolean).join(', ');
const bComp=(m,c='comp')=>`<button type="button" class="${c}" data-comp="${esc(m.id)}" aria-pressed="${choix.includes(m.id)}" aria-label="Comparer ${esc(m.ville)}">${IC.comp}<span>Comparer</span></button>`;
function bascule(id){
  const la=choix.includes(id);if(!la&&choix.length>2){mot('3 maisons au maximum','Voir',()=>location.hash='comparer');return false}
  choix=la?choix.filter(i=>i!==id):[...choix,id];ecrit('comparer',choix);nav();
  for(const b of document.querySelectorAll('[data-comp]'))b.setAttribute('aria-pressed',choix.includes(b.dataset.comp));
  if(page!=='comparer'){if(la)mot('Retirée du comparateur');else if(choix.length<2)mot('Ajoutée. Choisis encore une maison à comparer.');else mot(choix.length+' maisons à comparer','Comparer',()=>location.hash='comparer')}
  return true;
}
const bCoeur=m=>`<button type="button" class="coeur" data-fav="${esc(m.id)}" aria-pressed="${!!moi(m.id).fav}" aria-label="Favori : ${esc(m.ville)}">${IC.coeur}</button>`;
/* Quand Imino n'a que quelques photos, celles du site de l'agence les remplacent. */
const photos=m=>((m.photosAgence?.length||0)>(m.photos?.length||0)?m.photosAgence:m.photos||[]).map(ok).filter(Boolean);
const img=(u,alt,tard)=>`<img src="${u}" alt="${alt}" referrerpolicy="no-referrer" ${tard?'loading="lazy"':''}>`;

/* Liste */
const passe=m=>(F.indispo||libre(m))&&moi(m.id).st!=='ecartee'&&(!F.neuf||neuve(m))&&(!F.baisse||baisse(m))&&(!F.nego||m.tier==='N')&&(!F.prix||m.prix<=F.prix)&&(!F.ch||m.chambres>=F.ch)&&(!F.peb||PEB.indexOf(m.peb)<=PEB.indexOf(F.peb)&&PEB.includes(m.peb))&&(!F.jardin||m.jardin?.ok)&&(!F.parking||m.parking?.ok)&&(!F.route||!W||(auto(m)&&mn(auto(m).s*POINTE)<=F.route));
const nF=()=>['prix','ch','peb','jardin','parking','route','indispo'].filter(k=>F[k]&&(k!=='route'||W)).length;
const TRI={score:'Meilleure note',vu:'Plus récentes',prix:'Prix croissant',m2:'Prix au m²',route:'Trajet le plus court'};
function trie(l){const t=F.tri||'score';return l.sort((a,b)=>(t==='prix'?a.prix-b.prix:t==='m2'?(a.surface?a.prix/a.surface:1e9)-(b.surface?b.prix/b.surface:1e9):t==='route'?(auto(a)?.s??1e9)-(auto(b)?.s??1e9):t==='vu'?(b.enligne||b.premier).localeCompare(a.enligne||a.premier):(a.tier==='N')-(b.tier==='N'))||b.score-a.score)}
function carteM(m,une){
  const p=photos(m).slice(0,5),tr=W&&m.lat?`<p>${esc(enVoiture(m))} en voiture, ${esc(enVoiture(m,POINTE))} en pointe</p>`:'';
  const im=`<div class="im"><div class="defile">${p.map((u,i)=>`<div>${img(u,'',i>0||!une)}</div>`).join('')||'<div class="vide">Pas de photo</div>'}</div>${plaque(m)}${neuve(m)&&!une?'<span class="neuf">Nouvelle</span>':''}${p.length>1?`<div class="points">${p.map((_,i)=>`<i${i?'':' class="ici"'}></i>`).join('')}</div>`:''}${une?`<div class="dit"><p>La meilleure du dernier passage</p><h2>${esc(m.ville)}</h2><span class="eu">${eur(m.prix)}</span><p>${esc(bref(m))}</p></div>`:''}</div>`;
  return `<div class="c${libre(m)?'':' off'}"><a href="#${esc(m.id)}">${im}${une?'':`<div class="l1"><h2>${esc(m.ville)}</h2><span class="eu">${eur(m.prix)}</span></div><p>${esc(bref(m))}</p>${tr}${m.enligne?`<p>${enVente(m)}</p>`:''}${etiq(m)}`}</a>${bComp(m)}${bCoeur(m)}</div>`;
}
function barre(){
  const x=$('barre').scrollLeft,n=nF();
  $('barre').innerHTML=`<button type="button" class="puce${n?' actif':''}" id="b-filtres">${IC.filtre}Filtres${n?' ('+n+')':''}</button><select class="puce" id="tri" aria-label="Trier">${Object.entries(TRI).filter(([k])=>k!=='route'||W).map(([k,v])=>`<option value="${k}"${(F.tri||'score')===k?' selected':''}>${v}</option>`).join('')}</select><button type="button" class="puce" data-f="neuf" aria-pressed="${!!F.neuf}">Nouvelles</button><button type="button" class="puce" data-f="baisse" aria-pressed="${!!F.baisse}">Prix baissés</button><button type="button" class="puce" data-f="nego" aria-pressed="${!!F.nego}">À négocier</button>`;
  $('barre').scrollLeft=x;
}
/* Recherche : sans accents, et les noms français des communes flamandes marchent aussi. */
let Q='';const FR={alost:'aalst',hal:'halle',termonde:'dendermonde',grammont:'geraardsbergen',tubeke:'tubize',vilvorde:'vilvoorde',lennik:'lennik'};
const plat=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const trouve=m=>{const t=plat(m.ville+' '+(m.adresse||''));return Q.split(/\s+/).every(w=>t.includes(w)||(FR[w]&&t.includes(FR[w])))};
function liste(){
  barre();const l=trie(D.maisons.filter(m=>passe(m)&&(!Q||trouve(m)))),nu=!nF()&&!Q&&!F.neuf&&!F.baisse&&!F.nego&&(F.tri||'score')==='score';
  const une=nu&&l.filter(m=>m.vu===D.mail&&m.tier!=='N'&&photos(m).length)[0];
  $('une').innerHTML=une?carteM(une,true):'';
  $('grille').innerHTML=l.filter(m=>m!==une).map(m=>carteM(m)).join('');
  if(!l.length)$('grille').innerHTML='<div class="rien" style="grid-column:1/-1"><b>Aucune maison ne passe ces filtres</b>Change la recherche, élargis le prix ou le trajet, ou repars de zéro.<br><button type="button" class="b" data-raz>Effacer les filtres</button></div>';
}
function filtres(){
  const px=D.maisons.map(m=>m.prix),lo=Math.floor(Math.min(...px)/1e4)*1e4,hi=Math.ceil(Math.max(...px)/1e4)*1e4,seg=(k,o)=>`<div class="seg">${o.map(([v,t])=>`<button type="button" class="puce" data-k="${k}" data-v="${v}" aria-pressed="${String(F[k]||'')===String(v)}">${t}</button>`).join('')}</div>`;
  $('d-filtres').innerHTML=`<div class="fh"><h2>Filtres</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>
  <label class="cur"><span>Prix maximum<b id="o-prix"></b></span><input type="range" id="i-prix" min="${lo}" max="${hi}" step="5000" value="${F.prix||hi}"></label>
  ${W?`<label class="cur"><span>Trajet en heure de pointe<b id="o-route"></b></span><input type="range" id="i-route" min="10" max="60" step="5" value="${F.route||60}"></label>`:''}
  <p class="fg">Chambres</p>${seg('ch',[['','Toutes'],[2,'2 et +'],[3,'3 et +'],[4,'4 et +']])}
  <p class="fg">PEB au moins</p>${seg('peb',[['','Tous'],['A','A'],['B','B'],['C','C']])}
  <p class="fg">Avec</p><div class="seg">${[['jardin','Jardin'],['parking','Parking']].map(([k,t])=>`<button type="button" class="puce" data-b="${k}" aria-pressed="${!!F[k]}">${t}</button>`).join('')}</div>
  <p class="fg">Annonces</p><div class="seg"><button type="button" class="puce" data-b="indispo" aria-pressed="${!!F.indispo}">Montrer aussi les vendues et retirées</button></div>
  <div class="fa"><button type="button" class="b" data-raz>Effacer</button><button type="button" class="b plein" data-ferme id="o-n"></button></div>`;
  const maj=()=>{const n=D.maisons.filter(passe).length;$('o-n').textContent=n>1?`Voir ${n} maisons`:n?'Voir 1 maison':'Aucune maison';$('o-prix').textContent=F.prix?eur(F.prix):'Tous les prix';if(W)$('o-route').textContent=F.route?duree(F.route):'Peu importe';ecrit('filtres',F)};
  $('i-prix').oninput=e=>{F.prix=+e.target.value>=hi?0:+e.target.value;maj()};if(W)$('i-route').oninput=e=>{F.route=+e.target.value>=60?0:+e.target.value;maj()};
  for(const b of $('d-filtres').querySelectorAll('[data-k]'))b.onclick=()=>{F[b.dataset.k]=b.dataset.k==='ch'?+b.dataset.v:b.dataset.v;for(const o of $('d-filtres').querySelectorAll(`[data-k=${b.dataset.k}]`))o.setAttribute('aria-pressed',o===b);maj()};
  for(const b of $('d-filtres').querySelectorAll('[data-b]'))b.onclick=()=>{F[b.dataset.b]=!F[b.dataset.b];b.setAttribute('aria-pressed',F[b.dataset.b]);maj()};
  maj();
}

/* Fenêtres : le bouton retour du téléphone les ferme */
function ouvre(d){d.showModal();d.scrollTop=0;history.pushState({f:1},'')}
const ferme=()=>{if(document.querySelector('dialog[open]'))history.back()};
addEventListener('popstate',()=>{const d=document.querySelector('dialog[open]');if(d){d.close();if(change&&page==='fiche'){change=false;const m=D.maisons.find(x=>x.id===location.hash.slice(1));if(m)fiche(m)}else if(d.id!=='d-photos')rend();change=false}});
for(const d of document.querySelectorAll('dialog')){d.addEventListener('cancel',e=>{e.preventDefault();ferme()});d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-ferme]'))ferme()})}

/* Lieux proches : [type Imino, nom, recherche Google Maps, distance au-delà de laquelle on ne l'affiche pas] */
const PRES=[['BUS_STOP','Arrêt de bus','arrêt de bus'],['TRAM_STOP','Arrêt de tram','arrêt de tram',2000],['METRO_STATION','Métro','station de métro',2000],['TRAIN_STATION','Gare','gare'],['SUPERMARKET','Supermarché','supermarché'],['BAKERY','Boulangerie','boulangerie'],['PHARMACY','Pharmacie','pharmacie'],['SCHOOL','École','école'],['CHILDCARE','Crèche','crèche'],['PARK','Parc','parc'],['HOSPITAL','Hôpital','hôpital']];
const loin=d=>d<1000?Math.max(10,Math.round(d/10)*10)+' m':(d/1000).toFixed(1).replace('.',',')+' km';
function blocPres(m){
  const l=PRES.filter(([k,,,max])=>m.pres?.[k]!=null&&!(k==='TRAIN_STATION'&&m.gare!=null)&&(!max||m.pres[k]<=max));
  return l.length?`<section class="bloc"><h2>À proximité</h2><ul class="pres">${l.map(([k,t,q])=>{const c=`<span>${t}</span><b>${loin(m.pres[k])}</b>`;return `<li>${m.lat?`<a href="https://www.google.com/maps/search/${encodeURIComponent(q)}/@${m.lat},${m.lng},16z" rel="noopener">${c}</a>`:`<div>${c}</div>`}</li>`}).join('')}</ul><p class="det">Le plus proche de chaque type, d’après Imino. Touche une ligne pour le voir sur Google Maps.</p></section>`:'';
}
/* Visite dans Google Agenda : une heure, avec les questions pas encore cochées. Les notes n'y vont pas. */
function agenda(m){
  const s=moi(m.id),d=new Date(s.visite+':00Z'),f=t=>new Date(t).toISOString().slice(0,19).replace(/[-:]/g,''),q=questions(m).filter(([k])=>!(s.q||[]).includes(k)).map(([,t])=>'• '+t);
  return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:`Visite maison ${m.ville}, ${eur(m.prix)}`,dates:f(+d)+'/'+f(+d+36e5),ctz:'Europe/Brussels',location:m.adresse||m.ville,details:[location.origin+location.pathname+'#'+m.id,m.agence?'Agence : '+m.agence:'',q.length?'À demander :\n'+q.join('\n'):''].filter(Boolean).join('\n\n')});
}

/* Fiche */
function fiche(m){
  const ph=photos(m),s=moi(m.id),x=m2(m),f=(k,v)=>v?`<div><b>${esc(v)}</b><span>${k}</span></div>`:'',av=(k,v)=>v?`<div><dt>${k}</dt><dd class="maj">${esc(v.t)}</dd></div>`:'',q=questions(m);
  const carteG='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((m.adresse||m.ville)+', Belgique'),im='https://imino.be/fr/publication/'+esc(m.id);
  $('p-fiche').innerHTML=`<div class="car" role="group" aria-label="Photos"><div class="defile" id="piste" tabindex="0">${ph.map((u,i)=>`<button type="button" data-gal="${i}">${img(u,`Photo ${i+1} sur ${ph.length}`,i>1)}</button>`).join('')||'<div class="vide">Pas de photo pour cette maison</div>'}</div>
  <button type="button" class="sur" id="f-ret" aria-label="Retour">${IC.gauche}</button><button type="button" class="sur" id="f-part" aria-label="Partager">${IC.part}</button>${bCoeur(m)}
  ${ph.length>1?`<button type="button" class="sur fl" id="av" aria-label="Photo précédente">${IC.gauche}</button><button type="button" class="sur fl" id="ap" aria-label="Photo suivante">${IC.droite}</button><button type="button" id="n" data-gal="-1" aria-label="Voir toutes les photos">1 / ${ph.length}</button>`:''}</div>
  <div class="tete"><div><h1>${esc(m.ville)}</h1><p>${esc(m.adresse||'Adresse non publiée')}</p></div>${plaque(m)}</div>
  <div class="prix"><b>${eur(m.prix)}</b>${m.total?`<span>${eur(m.total)} avec les droits</span>`:''}</div>${m.enligne?`<p class="vente">${enVente(m)}</p>`:''}${histo(m)?`<p class="vente">Prix : ${histo(m).map(([d,p],i)=>`${eur(p)} ${i?'depuis':''} le ${jour(d)}`.replace(/  /,' ')).join(', puis ')}</p>`:''}<div id="f-et">${libre(m)&&m.dispo?'<span class="et ok">Disponible</span>':''}${etiq(m)}</div>
  ${x?`<div class="jauge"><b>${String(Math.abs(x.p)).replace('.',',')} % ${x.p<0?'sous':'au-dessus de'} la médiane</b> de la commune, au m²<div class="rail"><i style="left:${Math.max(3,Math.min(97,50+x.p))}%"></i></div><small><span>${nb(x.m)} €/m² ici</span><span>médiane ${nb(x.med)} €/m²</span></small></div>`:''}
  <div class="faits">${f('surface',m.surface&&m.surface+' m²')}${f(m.chambres>1?'chambres':'chambre',m.chambres)}${f('PEB',m.peb)}${f('terrain',m.terrain)}${f(m.gareNom?'gare de '+esc(m.gareNom):'gare',m.gare!=null&&String(m.gare).replace('.',',')+' km')}${f('note du radar',m.score+' / 100')}</div>
  <div class="corps"><aside>
    <section class="moi"><h2 style="font-size:21px;font-weight:800;margin-bottom:10px">Mon suivi</h2><div class="puces">${Object.entries(STATUT).map(([k,t])=>`<button type="button" class="puce" data-st="${k}" aria-pressed="${s.st===k}">${t}</button>`).join('')}</div>
    <label class="ch" id="l-vis"${s.st==='visite'?'':' hidden'}>Date et heure de la visite<input type="datetime-local" id="i-vis" value="${esc(s.visite||'')}"></label><a class="b ag" id="b-ag" target="_blank" rel="noopener" href="#"${s.st==='visite'&&s.visite?'':' hidden'}>Ajouter à Google Agenda</a>
    <label class="ch">Notes<textarea id="i-note" rows="3" placeholder="Impressions, travaux, questions…">${esc(s.note||'')}</textarea></label><small>Visible sur cet appareil uniquement.</small></section>
    ${blocRoute(m)}
    <section class="bloc"><h2>Mensualité</h2><p class="men"><span id="k-m"></span> <small>par mois</small></p><p class="det" id="k-d" style="margin-top:4px"></p>
    <label class="cur"><span>Apport<b id="k-a"></b></span><input type="range" id="i-ap" min="0" max="200000" step="5000" value="${+K.apport}"></label>
    <label class="cur"><span>Durée<b id="k-n"></b></span><input type="range" id="i-du" min="10" max="30" step="5" value="${+K.duree}"></label>
    <label class="cur"><span>Taux fixe<b id="k-t"></b></span><input type="range" id="i-ta" min="2" max="7" step="0.05" value="${+K.taux}"></label></section>
  </aside><div>
    ${m.plus||m.moins?`<section class="bloc pc"><h2>Pour et contre</h2>${m.plus?`<ul class="p">${coupe(m.plus).map(t=>`<li>${IC.plus}<span>${esc(t)}</span></li>`).join('')}</ul>`:''}${m.moins?`<ul class="m">${coupe(m.moins).map(t=>`<li>${IC.moins}<span>${esc(t)}</span></li>`).join('')}</ul>`:''}</section>`:''}
    ${m.resume?`<section class="bloc"><h2>En bref</h2><p>${esc(m.resume)}</p></section>`:''}
    ${q.length?`<section class="bloc dem"><h2>À demander à l’agence</h2>${q.map(([k,t])=>`<label><input type="checkbox" data-q="${k}"${(s.q||[]).includes(k)?' checked':''}><span>${esc(t)}</span></label>`).join('')}</section>`:''}
    ${blocPres(m)}
    <section class="bloc"><h2>Fiche technique</h2><dl>${av('Jardin',m.jardin)}${av('Parking',m.parking)}${Object.entries(m.fiche||{}).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd class="maj">${k==='Précompte'&&!v.startsWith('~')&&prec(m)?`≈ ${eur(prec(m))} par an. `:''}${esc(v)}</dd></div>`).join('')}</dl></section>
    <p style="margin-top:16px"><a class="lien" href="${esc(carteG)}" rel="noopener">Ouvrir dans Google Maps</a>${m.lat?'<a class="lien" href="#carte" id="f-carte">Voir sur la carte du radar</a>':''}${ok(m.agence)?`<a class="lien" href="${im}" rel="noopener">Annonce Imino</a>`:''}</p>
    <p class="cred">${m.enligne?'La date de mise en vente est celle de la première apparition sur Imino, l’annonce peut être plus ancienne ailleurs. ':''}Repérée par le radar le ${jour(m.premier||m.vu)}, vue pour la dernière fois le ${jour(m.vu)}.${W?' Transports en commun : <a href="https://transitous.org/sources/">Transitous et ses sources</a>. Voiture : <a href="https://project-osrm.org/">OSRM</a>. Données © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>. Durée en pointe : estimation, durée hors pointe × 1,5.':''} <a href="https://github.com/Mehdilab123/radar-maison">Code et contact</a></p>
  </div></div>
  <div class="pied"><a class="b plein" href="${ok(m.agence)||im}" rel="noopener">${ok(m.agence)?'Voir l’agence':'Voir l’annonce'}</a>${bComp(m,'b')}</div>`;
  if(ph.length>1){
    const p=$('piste'),i=()=>Math.round(p.scrollLeft/p.clientWidth),va=k=>p.scrollTo({left:((k+ph.length)%ph.length)*p.clientWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
    p.onscroll=()=>{$('n').textContent=i()+1+' / '+ph.length};$('av').onclick=()=>va(i()-1);$('ap').onclick=()=>va(i()+1);
    p.onkeydown=e=>{if(e.key==='ArrowRight'){e.preventDefault();va(i()+1)}if(e.key==='ArrowLeft'){e.preventDefault();va(i()-1)}};
  }
  for(const b of $('p-fiche').querySelectorAll('[data-gal]'))b.onclick=()=>{const k=b.dataset.gal<0?Math.round($('piste').scrollLeft/$('piste').clientWidth):+b.dataset.gal;$('d-photos').innerHTML=`<button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button>`+ph.map((u,i)=>img(u,`Photo ${i+1} sur ${ph.length}`,Math.abs(i-k)>2)).join('');ouvre($('d-photos'));const c=$('d-photos').querySelectorAll('img')[k];const va=()=>c.scrollIntoView({block:'center'});va();if(!c.complete)c.addEventListener('load',va,{once:true})};
  $('f-ret').onclick=()=>pas>1?history.back():location.hash='';
  $('f-part').onclick=async()=>{const u=location.origin+location.pathname+'#'+m.id;try{if(navigator.share)await navigator.share({title:`${m.ville}, ${eur(m.prix)}`,url:u});else{await navigator.clipboard.writeText(u);mot('Lien copié')}}catch{}};
  if($('f-carte'))$('f-carte').onclick=()=>{vise=m.id};
  for(const b of $('p-fiche').querySelectorAll('[data-st]'))b.onclick=()=>{const st=moi(m.id).st===b.dataset.st?'':b.dataset.st;note(m.id,{st},m);for(const o of $('p-fiche').querySelectorAll('[data-st]'))o.setAttribute('aria-pressed',o.dataset.st===st);$('l-vis').hidden=st!=='visite';ag();$('f-et').innerHTML=(libre(m)&&m.dispo?'<span class="et ok">Disponible</span>':'')+etiq(m);if(st==='ecartee')mot('Écartée : elle ne sera plus dans la liste.')};
  const ag=()=>{const s=moi(m.id);$('b-ag').hidden=!(s.st==='visite'&&s.visite);if(!$('b-ag').hidden)$('b-ag').href=agenda(m)};ag();$('b-ag').onclick=ag;
  $('i-vis').onchange=e=>{note(m.id,{visite:e.target.value},m);ag()};$('i-note').oninput=e=>note(m.id,{note:e.target.value},m);
  for(const c of $('p-fiche').querySelectorAll('[data-q]'))c.onchange=()=>{const l=new Set(moi(m.id).q||[]);c.checked?l.add(c.dataset.q):l.delete(c.dataset.q);note(m.id,{q:[...l]},m)};
  const calc=()=>{const e=emprunt(m),qt=Math.round(e/m.prix*100);$('k-m').textContent=eur(mens(m));$('k-a').textContent=eur(K.apport);$('k-n').textContent=K.duree+' ans';$('k-t').textContent=K.taux.toFixed(2).replace('.',',')+' %';
    $('k-d').textContent=`Pour ${eur(e)} empruntés, soit ${qt} % du prix. ${m.total?'Droits compris, frais de notaire en plus.':'Droits et frais de notaire en plus.'}${qt>90?' Au-delà de 90 %, les banques demandent en général un taux plus élevé.':''}`;ecrit('credit',K)};
  $('i-ap').oninput=e=>{K.apport=+e.target.value;calc()};$('i-du').oninput=e=>{K.duree=+e.target.value;calc()};$('i-ta').oninput=e=>{K.taux=+e.target.value;calc()};calc();
  remplit(m);
}

/* Carte */
let vise='',marques={};
const charge=(t,a)=>new Promise((r,j)=>{const e=Object.assign(document.createElement(t),a);e.onload=r;e.onerror=j;document.head.append(e)});
async function pageCarte(){
  if(!window.L)try{await Promise.all([charge('link',{rel:'stylesheet',href:'leaflet/leaflet.css'}),charge('script',{src:'leaflet/leaflet.js'})])}catch{$('carte').innerHTML='<div class="vide">La carte n’a pas pu être chargée. Recharge la page.</div>';return}
  if(page!=='carte')return;
  const neuf=!carte;
  if(neuf){carte=L.map('carte',{zoomSnap:.25,zoomControl:matchMedia('(min-width:760px)').matches});L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(carte);carte.on('click',()=>apercu(null))}
  carte.invalidateSize();for(const k in marques)marques[k].remove();marques={};
  const l=D.maisons.filter(m=>m.lat&&(passe(m)||m.id===vise));
  for(const m of l){marques[m.id]=L.marker([m.lat,m.lng],{title:m.ville+', '+eur(m.prix),zIndexOffset:m.score*20,icon:L.divIcon({className:'mk'+(moi(m.id).fav?' fav':m.score<70?' bas':''),html:Math.round(m.prix/1000)+'k',iconSize:null})}).addTo(carte).on('click',()=>apercu(m))}
  if(W)marques.travail=L.marker(W,{interactive:false,zIndexOffset:3000,icon:L.divIcon({className:'mk tr',html:'Travail',iconSize:null})}).addTo(carte);
  const v=l.find(m=>m.id===vise);if(v){carte.setView([v.lat,v.lng],15);apercu(v)}else{if(neuf&&l.length)carte.fitBounds(l.map(m=>[m.lat,m.lng]),{padding:[30,30]});apercu(null)}
  vise='';
}
const ligne=(m,plus='')=>`<a class="lg" href="#${esc(m.id)}">${photos(m)[0]?img(photos(m)[0],'',true):'<span class="vide">Pas de photo</span>'}<div><h3>${esc(m.ville)}</h3><p><b style="color:var(--ink)">${eur(m.prix)}</b>${libre(m)?'':', '+esc((DISPO[m.dispo]||'Indisponible').toLowerCase())}</p>${plus||`<p>${esc(bref(m))}</p>`}</div></a>`;
function apercu(m){for(const e of document.querySelectorAll('.mk.ici'))e.classList.remove('ici');$('apercu').innerHTML=m?ligne(m,`<p>${esc(bref(m))}</p>${W?`<p>${esc(enVoiture(m,POINTE))} en heure de pointe</p>`:''}`):'';if(m)marques[m.id]?.getElement()?.classList.add('ici')}

/* Mon suivi */
const quand=v=>new Date(v).toLocaleString('fr-BE',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
function suivi(){
  const par=id=>D.maisons.find(m=>m.id===id),ids=Object.keys(S).filter(id=>S[id].fav||S[id].st||S[id].note),g={visite:[],offre:[],contacter:[],visitee:[],fav:[],ecartee:[]};
  for(const id of ids)(g[S[id].st]||g.fav).push(id);
  g.visite.sort((a,b)=>(S[a].visite||'9')<(S[b].visite||'9')?-1:1);
  const lg=id=>{const m=par(id),s=S[id];if(!m)return `<li class="lig"><div class="lg"><div><h3>${esc(s.v?.ville||'Maison')}</h3><p>N’est plus dans le radar${s.v?.prix?', '+eur(s.v.prix):''}</p>${s.note?`<p class="no">${esc(s.note)}</p>`:''}</div></div><button type="button" class="rond" data-oubli="${esc(id)}" aria-label="Retirer du suivi">${IC.croix}</button></li>`;
    return `<li class="lig">${ligne(m,(s.st==='visite'?`<p><b style="color:var(--ink)">${s.visite?esc(quand(s.visite)):'Date à fixer'}</b></p>`:'')+(s.note?`<p class="no">${esc(s.note)}</p>`:s.st==='visite'?'':`<p>${esc(bref(m))}</p>`))}${bComp(m,'comp nu')}</li>`};
  const T1={visite:'Visites prévues',offre:'Offres faites',contacter:'À contacter',visitee:'Visitées',fav:'Favoris'};
  $('p-suivi').innerHTML=ids.length?`<h1 class="titre">Mon suivi</h1><p class="sous">Tes favoris, tes visites et tes notes.</p>${Object.entries(T1).map(([k,t])=>g[k].length?`<section class="gr"><h2>${t}</h2><ul>${g[k].map(lg).join('')}</ul></section>`:'').join('')}${g.ecartee.length?`<details class="gr"><summary>Écartées (${g.ecartee.length})</summary><ul>${g.ecartee.map(lg).join('')}</ul></details>`:''}`
  :`<h1 class="titre">Mon suivi</h1><div class="rien"><b>Rien à suivre pour l’instant</b>Touche le cœur sur une photo, ou choisis « À contacter » dans une fiche. La maison viendra ici.<br><a class="b plein" href="#">Voir les maisons</a></div>`;
  for(const b of $('p-suivi').querySelectorAll('[data-oubli]'))b.onclick=()=>{const id=b.dataset.oubli,a=S[id];delete S[id];ecrit('suivi',S);nav();suivi();mot('Retirée du suivi','Annuler',()=>{S[id]=a;ecrit('suivi',S);nav();rend()})};
}
const bRetire=m=>`<button type="button" class="rond" data-comp="${esc(m.id)}" data-retire aria-label="Retirer ${esc(m.ville)} du comparateur">${IC.croix}</button>`;
function comparer(){
  const l=choix.map(id=>D.maisons.find(m=>m.id===id)).filter(Boolean);
  if(l.length<2){
    const top=trie(D.maisons.filter(m=>libre(m)&&m.tier!=='N'&&moi(m.id).st!=='ecartee')).sort((a,b)=>b.score-a.score).slice(0,3);
    $('p-comparer').innerHTML=`<h1 class="titre">Comparer</h1><p class="sous">Mets 2 ou 3 maisons côte à côte : prix, mensualité, trajet, PEB, état.</p>${l.length?`<ul>${l.map(m=>`<li class="lig">${ligne(m)}${bRetire(m)}</li>`).join('')}</ul><p class="sous" style="margin-top:16px">Il en faut encore une. Touche « Comparer » sur une photo.</p>`:'<p class="sous" style="margin-top:16px">Touche « Comparer » sur une photo de la liste ou en bas d’une fiche.</p>'}<p class="act"><a class="b plein" href="#">Choisir dans la liste</a>${top.length>1?`<button type="button" class="b" id="c-top">Comparer les ${top.length} mieux notées</button>`:''}</p>`;
    if($('c-top'))$('c-top').onclick=()=>{choix=top.map(m=>m.id);ecrit('comparer',choix);rend()};
    return;
  }
  /* sens : -1 le plus petit gagne, 1 le plus grand */
  const R=[['Prix',m=>eur(m.prix),m=>m.prix,-1],['Avec les droits',m=>m.total?eur(m.total):'',m=>m.total,-1],['Mensualité',m=>eur(mens(m)),m=>mens(m),-1],['Précompte par an',m=>prec(m)?'≈ '+eur(prec(m)):'',m=>prec(m),-1],['Prix au m²',m=>m.surface?nb(m.prix/m.surface)+' €':'',m=>m.surface&&m.prix/m.surface,-1],['Note du radar',m=>m.score,m=>m.score,1],['Surface',m=>m.surface?m.surface+' m²':'',m=>m.surface,1],['Chambres',m=>m.chambres||'',m=>m.chambres,1],['PEB',m=>m.peb||'',m=>PEB.includes(m.peb)?PEB.indexOf(m.peb)+1:null,-1],
    ...(W?[['Voiture, heure de pointe',m=>enVoiture(m,POINTE),m=>auto(m)?.s,-1],['Transports en commun',m=>T[m.id]?(T[m.id].s?duree(mn(T[m.id].s)):'Aucun'):m.lat?'…':'',m=>T[m.id]?.s,-1]]:[]),
    ['Disponibilité',m=>DISPO[m.dispo]||'Disponible'],['En vente depuis',m=>m.enligne?depuis(m):''],['Baisse de prix',m=>baisse(m)?eur(baisse(m)):'Aucune',m=>baisse(m),1],['Gare',m=>m.gare!=null?String(m.gare).replace('.',',')+' km':'',m=>m.gare,-1],...['BUS_STOP','SUPERMARKET','SCHOOL'].map(k=>[PRES.find(p=>p[0]===k)[1],m=>m.pres?.[k]!=null?loin(m.pres[k]):'',m=>m.pres?.[k],-1]),['Terrain',m=>m.terrain||'',m=>parseFloat(String(m.terrain||'').replace(/\s/g,''))||null,1],['Jardin',m=>m.jardin?(m.jardin.ok?'Oui':'Non confirmé'):''],['Parking',m=>m.parking?(m.parking.ok?'Oui':'Non confirmé'):''],['Électricité',m=>m.fiche?.['Électricité']],['Chauffage',m=>m.fiche?.Chauffage],['Mes notes',m=>moi(m.id).note||'Aucune']];
  const dess=()=>{$('p-comparer').innerHTML=`<h1 class="titre">Comparer</h1><p class="sous">En vert, la meilleure valeur de chaque ligne.</p><div class="tab"><table><thead><tr>${l.map(m=>`<th scope="col"><a href="#${esc(m.id)}">${photos(m)[0]?img(photos(m)[0],'',false):''}${esc(m.ville)}</a>${bRetire(m)}</th>`).join('')}</tr></thead><tbody>${R.map(([t,a,v,sens])=>{const n=v?l.map(v):[],w=n.filter(x=>x!=null&&x!==''&&!isNaN(x)),b=w.length>1&&Math.min(...w)!==Math.max(...w)?(sens<0?Math.min(...w):Math.max(...w)):null;return `<tr><th colspan="${l.length}" scope="rowgroup">${t}</th></tr><tr class="v">${l.map((m,i)=>`<td><span class="${b!=null&&n[i]===b?'top':''}">${esc(a(m)||'Inconnu')}</span></td>`).join('')}</tr>`}).join('')}</tbody></table></div><p class="act">${l.length<3?'<a class="b" href="#">Ajouter une maison</a>':''}<button type="button" class="b" id="c-vide">Vider le comparateur</button></p>`;$('c-vide').onclick=()=>{choix=[];ecrit('comparer',choix);rend()}};
  dess();if(W)Promise.allSettled(l.filter(m=>m.lat).map(transport)).then(()=>{if(page==='comparer')dess()});
}

/* Réglages et copie vers un autre appareil */
const IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),DROID=/Android/.test(navigator.userAgent),SEUL=matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
/* Widget Android : un artefact privé du propriétaire, que seul son compte Claude peut ouvrir. */
const WIDGET='https://claude.ai/artifact/5EupmGncc5WbAwEAtKQZq5';
let change=false,scriptIos='';
/* Une seule recherche par appui, comme le demande Nominatim. L'adresse n'est pas gardée, seulement le point choisi. */
async function cherche(e){
  e.preventDefault();const q=$('i-adr').value.trim(),l=$('l-adr');if(q.length<4){l.innerHTML='<li>Écris la rue, le numéro et la commune.</li>';return}
  l.innerHTML='<li>Recherche…</li>';$('b-adr').disabled=true;
  try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=4&accept-language=fr&countrycodes=be,nl,fr,lu,de&q='+encodeURIComponent(q),REF);if(!r.ok)throw 0;const d=await r.json();
    l.innerHTML=d.map((x,i)=>`<li><button type="button" data-i="${i}">${esc(x.display_name)}</button></li>`).join('')||'<li>Aucune adresse trouvée. Essaie avec la rue et la commune seulement.</li>';
    for(const b of l.querySelectorAll('[data-i]'))b.onclick=()=>{const x=d[b.dataset.i];pose([+(+x.lat).toFixed(4),+(+x.lon).toFixed(4)]);change=true;voitures().then(()=>{if(!document.querySelector('dialog[open]'))rend()}).catch(()=>{});mot('Temps de trajet activés sur cet appareil');ferme()};
  }catch{l.innerHTML='<li>La recherche n’a pas répondu. Réessaie dans un instant.</li>'}
  $('b-adr').disabled=false;
}
function reglages(){
  const app=SEUL?'<p>Radar maison est déjà installé sur cet appareil.</p>':inst?'<p>Le site s’ouvre comme une app, sans barre d’adresse.</p><button type="button" class="b plein" id="b-inst">Installer l’app</button>':IOS?'<p>Dans Safari, touche Partager, puis « Sur l’écran d’accueil ».</p>':'<p>Dans le menu de ton navigateur, choisis « Ajouter à l’écran d’accueil » ou « Installer ».</p>';
  const droid=`<h4>Android</h4><p>Le lien ouvre le widget dans Claude. Touche ensuite « Ajouter à l’écran d’accueil ». Il ne marche qu’avec le compte Claude du propriétaire.</p><a class="b" href="${WIDGET}" rel="noopener">Ouvrir le widget Android</a>`;
  const ios='<h4>iPhone</h4><ol><li>Installe l’app gratuite <a href="https://scriptable.app" rel="noopener">Scriptable</a>.</li><li>Copie le script ci-dessous, puis colle-le dans un nouveau script de Scriptable.</li><li>Ajoute un petit widget Scriptable à l’écran d’accueil et choisis ce script.</li></ol><button type="button" class="b" id="b-ios">Copier le script iPhone</button>';
  $('d-regl').innerHTML=`<div class="fh"><h2>Réglages</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>
  <div class="reg"><h3>Mon lieu de travail</h3><p>${W?'Activé sur cet appareil. Cherche une autre adresse pour en changer.':'Pour voir les temps de trajet en voiture et en transports en commun.'}</p>
  <form id="f-adr"><label class="ch"><span class="lu">Adresse du travail</span><input type="search" id="i-adr" autocomplete="street-address" enterkeyhint="search" placeholder="Rue, numéro, commune"></label><button class="b${W?'':' plein'}" id="b-adr">Chercher</button></form><ul class="adr" id="l-adr" aria-live="polite"></ul>
  <p class="pt">Ta recherche est envoyée à Nominatim, données © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a>. Le lieu choisi reste dans ce navigateur et sert seulement à calculer les trajets.</p>${W?'<button type="button" class="b" id="b-oubli">Oublier mon lieu de travail</button>':''}</div>
  <div class="reg"><h3>L’app sur l’écran d’accueil</h3>${app}</div>
  <div class="reg"><h3>Le widget avec la meilleure maison</h3>${IOS?ios:DROID?droid:droid+ios}</div>
  <div class="reg"><h3>Copier vers un autre appareil</h3><p>Crée un lien avec ton suivi, tes notes, ton crédit et ton lieu de travail. Garde-le pour toi : qui l’ouvre peut tout lire.</p><button type="button" class="b" id="b-copie">${IC.part}Créer le lien</button></div>`;
  $('f-adr').onsubmit=cherche;
  if(W)$('b-oubli').onclick=()=>{pose(null);delete F.route;ecrit('filtres',F);if(F.tri==='route')F.tri='score';change=true;reglages()};
  /* Le script est chargé d'avance : Safari refuse de copier après une attente. */
  if($('b-ios')){if(!scriptIos)fetch('widget-iphone.js').then(r=>r.ok?r.text():'').then(t=>scriptIos=t).catch(()=>{});$('b-ios').onclick=async()=>{const b=$('b-ios');try{if(!scriptIos)throw 0;await navigator.clipboard.writeText(scriptIos);b.textContent='Script copié'}catch{b.textContent='La copie a échoué, réessaie'}}}
  $('b-copie').onclick=async()=>{const u=location.origin+location.pathname+'#copie='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({s:S,k:K,w:W})))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');try{if(navigator.share)await navigator.share({title:'Radar maison, mon suivi',url:u});else{await navigator.clipboard.writeText(u);$('b-copie').textContent='Lien copié'}}catch(e){if(e.name!=='AbortError')$('b-copie').textContent='Le partage a échoué, réessaie'}};
  if(inst)$('b-inst').onclick=()=>{inst.prompt();inst=null};
}
let inst=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();inst=e});
const point=w=>Array.isArray(w)&&w.length===2&&w.every(Number.isFinite)?w:null;
function recoit(t){
  try{const d=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)))),s={};
    for(const [id,x] of Object.entries(d.s||{}))if(/^[0-9a-f-]{36}$/.test(id)&&x&&typeof x==='object')s[id]={fav:!!x.fav,st:STATUT[x.st]?x.st:undefined,visite:typeof x.visite==='string'?x.visite:undefined,note:typeof x.note==='string'?x.note:undefined,q:Array.isArray(x.q)?x.q.map(String):undefined,v:x.v&&{ville:String(x.v.ville),prix:+x.v.prix||0}};
    if(!confirm(`Copier ici le suivi de ${Object.keys(s).length} maison(s) ? Pour une maison déjà suivie ici, la version du lien remplace la tienne.`))return;
    S={...S,...JSON.parse(JSON.stringify(s))};ecrit('suivi',S);for(const k of['apport','duree','taux'])if(Number.isFinite(d.k?.[k]))K[k]=d.k[k];ecrit('credit',K);if(point(d.w))pose(d.w);mot('Suivi copié sur cet appareil');
  }catch{mot('Ce lien est incomplet. Recrée-le depuis l’autre appareil.')}
}
function pose(w){W=w;V={};T={};ecrit('travail',W);ecrit('voiture',V);ecrit('transport',T)}

/* Navigation */
function nav(){
  const n=Object.values(S).filter(s=>(s.fav||s.st||s.note)&&s.st!=='ecartee').length,nc=choix.filter(id=>D.maisons.some(m=>m.id===id)).length;
  $('nav').innerHTML=[['','liste','Maisons',IC.maison],['carte','carte','Carte',IC.carte],['suivi','suivi','Mon suivi',IC.coeur],['comparer','comparer','Comparer',IC.comp]].map(([h,p,t,i])=>`<a href="#${h}"${page===p?' aria-current="page"':''}>${i}<span>${t}</span>${p==='suivi'&&n?`<i>${n}</i>`:p==='comparer'&&nc?`<i>${nc}</i>`:''}</a>`).join('');
}
function rend(){if(page==='liste')liste();if(page==='carte')pageCarte();if(page==='suivi')suivi();if(page==='comparer')comparer();nav()}
function route(){
  const h=location.hash,w=/^#travail=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(h);let act=false;
  if(w||h==='#travail='){pose(w?[+w[1],+w[2]]:null);act=true;if(w)mot('Temps de trajet activés sur cet appareil')}
  if(h.startsWith('#copie=')){recoit(h.slice(7));act=true}
  if(act){history.replaceState(null,'',location.pathname);voitures().then(rend).catch(()=>{})}
  let id=location.hash.slice(1);try{id=decodeURIComponent(id)}catch{}
  const m=id&&D.maisons.find(x=>x.id===id),avant=page;
  page=m?'fiche':['carte','suivi','comparer'].includes(id)?id:'liste';
  if(avant==='liste'&&page!=='liste')posListe=scrollY;
  document.body.classList.toggle('en-fiche',!!m);
  for(const p of['liste','carte','suivi','comparer','fiche'])$('p-'+p).hidden=p!==page;
  document.title=m?m.ville+', Radar maison':'Radar maison';if(m)fiche(m);
  if(m||page!==avant){rend();scrollTo(0,page==='liste'&&avant?posListe:0)}else nav();
  if(id&&page==='liste')mot('Cette maison n’est plus dans la liste.');
}
document.addEventListener('click',e=>{
  const c=e.target.closest('[data-fav]');if(c){const m=D.maisons.find(x=>x.id===c.dataset.fav),v=!moi(m.id).fav;note(m.id,{fav:v},m);c.setAttribute('aria-pressed',v);mot(v?'Ajoutée à ton suivi':'Retirée des favoris');return}
  const k=e.target.closest('[data-comp]');if(k){bascule(k.dataset.comp);if(page==='comparer')comparer();return}
  if(e.target.closest('#b-filtres')){filtres();return ouvre($('d-filtres'))}
  if(e.target.closest('#b-regl,[data-regl]')){reglages();return ouvre($('d-regl'))}
  const p=e.target.closest('[data-f]');if(p){F[p.dataset.f]=!F[p.dataset.f];ecrit('filtres',F);liste();return}
  if(e.target.closest('[data-raz]')){F={tri:F.tri};Q='';$('q').value='';ecrit('filtres',F);if($('d-filtres').open)filtres();else liste()}
});
$('q').oninput=e=>{Q=plat(e.target.value).trim();liste()};
document.addEventListener('change',e=>{if(e.target.id==='tri'){F.tri=e.target.value;ecrit('filtres',F);liste()}});
document.addEventListener('scroll',e=>{const d=e.target;if(d.classList?.contains('defile')){const p=d.parentNode.querySelector('.points');if(p){const i=Math.round(d.scrollLeft/d.clientWidth);[...p.children].forEach((x,k)=>x.classList.toggle('ici',k===i))}}},true);
document.addEventListener('error',e=>{const i=e.target;if(i.tagName==='IMG'&&!i.closest('#carte')){const s=document.createElement('span');s.className='vide';s.textContent='Photo indisponible';i.replaceWith(s)}},true);
addEventListener('hashchange',()=>{pas++;route()});
$('b-regl').innerHTML=IC.regl;pas=1;nav();
fetch('maisons.json?t='+Math.floor(Date.now()/6e5)).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{D=d;choix=choix.filter(id=>d.maisons.some(m=>m.id===id));if(F.tri==='route'&&!W)F.tri='score';
  const n=d.maisons.filter(m=>libre(m)&&neuve(m)).length;$('etat').textContent=`${d.maisons.filter(libre).length} maisons disponibles${n?`, dont ${n} nouvelle${n>1?'s':''}`:''}. Mis à jour le ${new Date(d.maj).toLocaleString('fr-BE',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}.`;
  route();voitures().then(()=>{if(page==='liste'&&W)liste()}).catch(()=>{});
}).catch(()=>{$('etat').textContent='Les maisons n’ont pas pu être chargées. Recharge la page.'});
}
