/* Compte et synchronisation, chargé seulement quand on ouvre « Mon compte », ou si on s'est déjà connecté.
   Le navigateur garde toujours sa copie (localStorage). « base » est l'état de la dernière synchronisation :
   elle permet de savoir, champ par champ, qui a changé quoi, même après une coupure.
   La configuration Firebase ci-dessous est publique par nature : la sécurité vient de firestore.rules. */
const SDK='https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const [{initializeApp},Au,Fs]=await Promise.all([import(SDK+'app.js'),import(SDK+'auth.js'),import(SDK+'firestore.js')]);
const app=initializeApp({apiKey:'AIzaSyBMvmQ_prRPxGZNgrNP54QLGmjI_qkYvtM',authDomain:'radar-maison-81873.firebaseapp.com',projectId:'radar-maison-81873',appId:'1:919253570038:web:31c6fb67a0977bb72377d7'});
const auth=Au.getAuth(app),db=Fs.getFirestore(app);auth.languageCode='fr';
const PRIVE=['profil','credit','travail','poids','recherches','agences','nom','langue','comparer'],CHAMPS=['fav','st','visite','note','q','vis','ct','v','tr'];
/* « avis » se règle personne par personne : chacun n'écrit que le sien, celui des autres vient toujours de la base. */
const pris=s=>({...Object.fromEntries(CHAMPS.filter(c=>s[c]!=null).map(c=>[c,s[c]]))}),mienA=s=>s?.avis?.[user.uid]??null;
/* Texte unique pour une valeur, quel que soit l'ordre des clés */
const J=v=>v==null?'':JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(c=>[c,x[c]])):x);
const copie=v=>v==null?null:JSON.parse(JSON.stringify(v)),doc=(...c)=>Fs.doc(db,...c);

let pont,user=null,liste='',membres={},infos={},base=null,etat='',coupe=[],minuteur,envoi=null,vol=new Set(),recu={},pretP=false,pretS=false,tour=0,regles=true;
const prenom=()=>(user?.displayName||user?.email||'Moi').trim().split(/[\s@]/)[0].slice(0,40);
const garde=()=>{try{localStorage.setItem('nuage',JSON.stringify(base))}catch{}};
const dit=e=>{etat=e;pont.vue()};
export const vue=()=>({ok:!!user,uid:user?.uid,nom:prenom(),mail:user?.email||'',liste,mien:liste===user?.uid,membres,etat,regles});
export const par=id=>{const i=infos[id];return i&&Object.keys(membres).length>1?{nom:i.par===user?.uid?'toi':membres[i.par]||'un ancien membre',le:i.le}:null};

/* Une page restée ouverte peut recevoir des données d'une version plus récente du site : elle ne supprime jamais un bien qui en contient. */
const inconnu=id=>Object.keys(recu[id]||{}).some(k=>k!=='avis'&&!CHAMPS.includes(k));
/* ---------- Envoi : ce qui diffère de la base part, puis devient la base une fois reçu par le serveur */
export function change(){if(!user||!pretP&&!pretS)return;clearTimeout(minuteur);minuteur=setTimeout(pousse,1200)}
export async function pousse(){
  clearTimeout(minuteur);if(envoi)return envoi.then(pousse);if(!user||!base)return;
  const t=tour,uid=user.uid,l=liste,b=base,W=[],fini=[];
  if(pretP){const x={};for(const k of PRIVE){const v=copie(pont.lis(k));if(J(v)!==(b.prive[k]||'')){x[k]=v;fini.push(()=>{b.prive[k]=J(v)})}}
    if(Object.keys(x).length)W.push(Fs.setDoc(doc('users',uid),x,{mergeFields:Object.keys(x)}))}
  if(pretS){const S=copie(pont.lis('suivi'))||{};
    for(const id of new Set([...Object.keys(S),...Object.keys(b.suivi)])){
      const ref=doc('listes',l,'suivi',id),s=S[id]||(inconnu(id)?{}:null);
      if(!s){vol.add(id);W.push(Fs.deleteDoc(ref));fini.push(()=>{delete b.suivi[id]});continue}
      const x={};for(const c of CHAMPS)if((regles||c!=='tr')&&J(s[c])!==J(b.suivi[id]?.[c]))x[c]=s[c]??Fs.deleteField();
      const ma=mienA(s),av=regles&&J(ma)!==J(mienA(b.suivi[id])),mf=Object.keys(x);if(av){x.avis={[uid]:ma??Fs.deleteField()};mf.push('avis.'+uid)}
      if(!mf.length)continue;
      vol.add(id);W.push(Fs.setDoc(ref,{...x,par:uid,le:Fs.serverTimestamp()},{mergeFields:[...mf,'par','le']}));fini.push(()=>{const a={...b.suivi[id]?.avis};if(ma)a[uid]=ma;else delete a[uid];b.suivi[id]={...pris(s),...(Object.keys(a).length?{avis:a}:{})};if(!regles){delete b.suivi[id].tr;delete b.suivi[id].avis}});
    }}
  if(!W.length)return;
  dit('envoi');
  envoi=Promise.all(W).then(()=>{if(t!==tour)return;fini.forEach(f=>f());garde();dit('ok')},e=>{if(t===tour)dit(e.code==='permission-denied'?'refus':'erreur')}).finally(()=>{envoi=null;vol.clear();if(t===tour&&pretS)fusionne()});
  return envoi;
}

/* ---------- Réception */
function recoitPrive(d){
  const neuf=!base.vuP;
  for(const k of PRIVE){
    const c=d[k]??null,l=pont.lis(k),b=base.prive[k]||'';
    if(J(l)===J(c)){base.prive[k]=J(c);continue}
    if(neuf?c!=null:J(l)===b){base.prive[k]=J(c);pont.pose(k,c)}
  }
  base.vuP=true;pretP=true;garde();
}
function fusionne(){
  const S=copie(pont.lis('suivi'))||{},touches=[],neuf=!base.vuS;
  for(const id of new Set([...Object.keys(S),...Object.keys(recu),...Object.keys(base.suivi)])){
    if(vol.has(id))continue;
    const s={...S[id]},c=recu[id]||{},b={...base.suivi[id]};let bouge=false;
    for(const f of CHAMPS){
      const L=J(s[f]),C=J(c[f]);if(L!==C&&(neuf?C:L===J(b[f]))){if(c[f]==null)delete s[f];else s[f]=c[f];bouge=true}
      else if(L!==C)continue;
      if(c[f]==null)delete b[f];else b[f]=c[f];
    }
    {const u=user.uid,L=mienA(s),a={...c.avis};if(J(L)!==J(a[u])&&!(neuf?a[u]:J(L)===J(b.avis?.[u]))){if(L)a[u]=L;else delete a[u]}if(J(a)!==J(s.avis||{})){if(Object.keys(a).length)s.avis=a;else delete s.avis;bouge=true}if(c.avis)b.avis={...c.avis};else delete b.avis}
    if(recu[id])base.suivi[id]=b;else if(!Object.keys(b).length)delete base.suivi[id];else base.suivi[id]=b;
    if(bouge){touches.push(id);if(Object.keys(s).some(f=>f!=='v')||s.v?.b||s.v?.of)S[id]=s;else delete S[id]}
  }
  base.vuS=true;pretS=true;garde();
  if(touches.length)pont.pose('suivi',S,touches);
}
const ferme=()=>{coupe.forEach(f=>f());coupe=[];tour++;clearTimeout(minuteur);pretP=pretS=false;recu={};infos={};vol.clear();envoi=null};

/* Suit une liste : la sienne, ou celle qu'on a rejointe */
function suis(l){
  liste=l;const t=tour,perdu=e=>{if(t!==tour)return;if(l!==user.uid&&e.code==='permission-denied')return retour('Tu ne fais plus partie de la liste commune. Te revoilà sur ta propre liste.');dit(e.code==='resource-exhausted'?'quota':'erreur')};
  coupe.push(Fs.onSnapshot(doc('listes',l),{includeMetadataChanges:true},d=>{if(t!==tour||d.metadata.fromCache)return;const m=d.data()?.membres;if(!m||!m[user.uid])return l===user.uid?null:perdu({code:'permission-denied'});membres=m;pont.vue()},perdu));
  coupe.push(Fs.onSnapshot(Fs.collection(db,'listes',l,'suivi'),{includeMetadataChanges:true},q=>{
    if(t!==tour)return;if(q.metadata.fromCache){if(pretS)dit('hors');return}
    recu={};infos={};q.forEach(d=>{const {par,le,...x}=d.data();recu[d.id]=x;infos[d.id]={par,le:le?.toMillis?.()||Date.now()}});
    fusionne();if(!envoi)dit('ok');change();
  },perdu));
}
const videBase=(uid,l)=>({uid,liste:l,prive:{},suivi:{}});
async function ouvre(u){
  ferme();user=u;membres={};dit('charge');const t=tour;
  try{
    let g=await Fs.getDoc(doc('users',u.uid)).catch(e=>{if(e.code==='unavailable')return null;throw e});if(t!==tour)return;
    if(!g){dit('hors');setTimeout(()=>{if(t===tour&&user)ouvre(u)},15000);return}
    const d=g.data()||{},l=d.liste||u.uid;
    /* Les règles d'avant le 25 décembre 2026 refusent les travaux et les avis : ils restent alors sur l'appareil, le reste se synchronise. */
    regles=await Fs.getDoc(doc('alertes',u.uid+'_0')).then(()=>true,e=>e.code!=='permission-denied');if(t!==tour)return;
    const mien=await Fs.getDoc(doc('listes',u.uid));if(t!==tour)return;
    if(!mien.exists())await Fs.setDoc(doc('listes',u.uid),{membres:{[u.uid]:prenom()}});
    let b=null;try{b=JSON.parse(localStorage.getItem('nuage'))}catch{}
    if(b?.uid!==u.uid){b=videBase(u.uid,l);const n=Object.keys(pont.lis('suivi')||{}).length;
      /* Des biens suivis sans compte sur cet appareil : ils vont dans la liste personnelle, jamais d'office dans une liste commune. */
      if(n&&l!==u.uid){await verse(u.uid,pont.lis('suivi'));pont.pose('suivi',{},[])}}
    else if(b.liste!==l){b={...b,liste:l,suivi:{},vuS:false};pont.pose('suivi',{},[])}
    if(t!==tour)return;base=b;garde();
    coupe.push(Fs.onSnapshot(doc('users',u.uid),{includeMetadataChanges:true},s=>{
      if(t!==tour||s.metadata.fromCache||s.metadata.hasPendingWrites)return;const x=s.data()||{};
      if((x.liste||u.uid)!==liste)return ouvre(u);recoitPrive(x);change();
    },()=>dit('erreur')));
    suis(l);
  }catch(e){if(t===tour)dit(e.code==='resource-exhausted'?'quota':'erreur')}
}
/* Ajoute des biens à une liste sans toucher à ceux qui y sont déjà */
async function verse(l,S){
  const la=new Set((await Fs.getDocs(Fs.collection(db,'listes',l,'suivi'))).docs.map(d=>d.id));
  await Promise.all(Object.entries(copie(S)||{}).filter(([id])=>!la.has(id)&&/^[0-9a-f-]{36}$/.test(id)).map(([id,s])=>Fs.setDoc(doc('listes',l,'suivi',id),{...(regles?{...pris(s),...(mienA(s)?{avis:{[user.uid]:mienA(s)}}:{})}:(({tr,...r})=>r)(pris(s))),par:user.uid,le:Fs.serverTimestamp()})));
}
async function retour(texte){const u=user;ferme();user=u;await Fs.setDoc(doc('users',u.uid),{liste:u.uid},{mergeFields:['liste']});if(texte)pont.mot(texte);return ouvre(u)}

/* ---------- Actions de « Mon compte » */
export async function entre(){
  try{await Au.signInWithPopup(auth,new Au.GoogleAuthProvider());return ''}
  catch(e){return({'auth/popup-closed-by-user':'','auth/cancelled-popup-request':'','auth/user-cancelled':'','auth/popup-blocked':'Ton navigateur a bloqué la fenêtre de Google. Autorise les fenêtres pour ce site, puis réessaie.','auth/network-request-failed':'Pas de réseau. Réessaie dans un instant.','auth/web-storage-unsupported':'Ce navigateur bloque la connexion. Ouvre le site dans Chrome ou Safari.'})[e.code]??'La connexion a échoué. Ouvre le site dans Chrome ou Safari, puis réessaie.'}
}
const attends=(p,ms)=>Promise.race([p,new Promise((_,j)=>setTimeout(()=>j(Error('delai')),ms))]);
/* Rend faux si des changements n'ont pas pu partir : l'appareil les garde alors. */
export async function sort(force){
  try{await attends((async()=>{await pousse();if(envoi)await envoi})(),6000);if(['refus','erreur','hors'].includes(etat)&&!force)return false}catch{if(!force)return false}
  await sansAlerte();ferme();await Au.signOut(auth);efface();return true;
}
function efface(){for(const k of['nuage','suivi','repere','vus','tard','alertes',...PRIVE,'voiture','transport'])try{localStorage.removeItem(k)}catch{}location.replace(location.pathname)}
/* Abonnement aux notifications d'un appareil (0 à 7), déjà chiffré. null : l'enlève. */
export const alerte=(i,c)=>{const r=doc('alertes',user.uid+'_'+i);return c?Fs.setDoc(r,{c,le:Fs.serverTimestamp()}):Fs.deleteDoc(r)};
async function sansAlerte(){let a=null;try{a=JSON.parse(localStorage.getItem('alertes'))}catch{}if(a?.on)await attends(alerte(a.id,null),4000).catch(()=>{});await navigator.serviceWorker?.getRegistration().then(r=>r?.pushManager.getSubscription()).then(s=>s?.unsubscribe()).catch(()=>{})}
export async function invitation(){
  const a='abcdefghijklmnopqrstuvwxyz234567',code=[...crypto.getRandomValues(new Uint8Array(24))].map(x=>a[x&31]).join('');
  await Fs.setDoc(doc('invitations',code),{liste:user.uid,nom:prenom(),fin:Fs.Timestamp.fromMillis(Date.now()+7*864e5)});return code;
}
export async function lisInvitation(code){
  const g=await Fs.getDoc(doc('invitations',code)),d=g.data();
  return !d||d.fin.toMillis()<Date.now()?null:{nom:d.nom,liste:d.liste,mien:d.liste===user.uid,deja:d.liste===liste};
}
export async function rejoins(code,inv,avec){
  await pousse();const S=avec?copie(pont.lis('suivi')):null,uid=user.uid;
  if(liste!==uid)await Fs.updateDoc(doc('listes',liste),new Fs.FieldPath('membres',uid),Fs.deleteField());
  const b=Fs.writeBatch(db);b.update(doc('listes',inv.liste),new Fs.FieldPath('membres',uid),prenom(),'code',code);b.delete(doc('invitations',code));await b.commit();
  if(S)await verse(inv.liste,S).catch(()=>{});
  const u=user;ferme();user=u;await Fs.setDoc(doc('users',uid),{liste:inv.liste},{mergeFields:['liste']});await ouvre(u);
}
export async function quitte(){await pousse();const l=liste,uid=user.uid;coupe.forEach(f=>f());coupe=[];tour++;await Fs.updateDoc(doc('listes',l),new Fs.FieldPath('membres',uid),Fs.deleteField());return retour()}
export const retire=id=>Fs.updateDoc(doc('listes',user.uid),new Fs.FieldPath('membres',id),Fs.deleteField());
export async function supprime(){
  const u=user,uid=u.uid;if(Date.now()-new Date(u.metadata.lastSignInTime)>4*6e4)await Au.reauthenticateWithPopup(u,new Au.GoogleAuthProvider());
  await sansAlerte();await Promise.all([0,1,2,3,4,5,6,7].map(i=>Fs.deleteDoc(doc('alertes',uid+'_'+i)).catch(()=>{})));
  const l=liste;ferme();
  if(l!==uid)await Fs.updateDoc(doc('listes',l),new Fs.FieldPath('membres',uid),Fs.deleteField()).catch(()=>{});
  await Promise.all((await Fs.getDocs(Fs.collection(db,'listes',uid,'suivi'))).docs.map(d=>Fs.deleteDoc(d.ref)));
  await Fs.deleteDoc(doc('listes',uid));await Fs.deleteDoc(doc('users',uid));await Au.deleteUser(u);efface();
}
export function demarre(p){
  pont=p;addEventListener('visibilitychange',()=>{if(document.hidden)pousse()});addEventListener('online',()=>{if(user&&!pretS)ouvre(user)});
  return new Promise(r=>Au.onAuthStateChanged(auth,u=>{if(u)ouvre(u);else{ferme();user=null;membres={};liste='';dit('')}r()}));
}
