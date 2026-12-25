'use strict';
/* Photos de visite. Elles restent dans ce navigateur (IndexedDB) : la formule gratuite de Firebase ne garde pas de fichiers.
   Chaque photo est réduite à 1600 px et réécrite, ce qui retire aussi la position GPS du fichier d'origine. */
const VISITES=(()=>{
let base=null;const urls=new Map();
const ouvre=()=>base??=new Promise((r,j)=>{const q=indexedDB.open('radar-visites',1);q.onupgradeneeded=()=>q.result.createObjectStore('photos',{keyPath:'k',autoIncrement:true}).createIndex('bien','bien');q.onsuccess=()=>r(q.result);q.onerror=()=>{base=null;j(q.error)}});
const fais=async(mode,f)=>{const b=await ouvre();return new Promise((r,j)=>{const t=b.transaction('photos',mode),q=f(t.objectStore('photos'));t.oncomplete=()=>r(q?.result);t.onerror=t.onabort=()=>j(t.error)})};
async function reduit(f,cote){
  const i=await createImageBitmap(f,{imageOrientation:'from-image'}),e=Math.min(1,cote/Math.max(i.width,i.height)),c=document.createElement('canvas');
  c.width=Math.round(i.width*e);c.height=Math.round(i.height*e);c.getContext('2d').drawImage(i,0,0,c.width,c.height);i.close();
  return new Promise((r,j)=>c.toBlob(b=>b?r(b):j(Error('image')),'image/jpeg',.82));
}
const url=(x,v)=>{const c=x.k+v;if(!urls.has(c))urls.set(c,URL.createObjectURL(x[v]));return urls.get(c)};
const vue=x=>({k:x.k,piece:x.piece,t:x.t,grand:url(x,'g'),petit:url(x,'p')});
return{
  async liste(bien){return(await fais('readonly',s=>s.index('bien').getAll(bien))).map(vue)},
  /* Rend le nombre de photos gardées et le nombre de refusées. */
  async ajoute(bien,piece,fichiers){let n=0,non=0;navigator.storage?.persist?.().catch(()=>{});for(const f of fichiers){try{const g=await reduit(f,1600),p=await reduit(g,320);await fais('readwrite',s=>s.add({bien,piece,t:Date.now(),g,p}));n++}catch(e){non++;if(e?.name==='QuotaExceededError')break}}return[n,non]},
  /* Rend de quoi remettre la photo. */
  async retire(k){const x=await fais('readonly',s=>s.get(k));await fais('readwrite',s=>s.delete(k));return()=>fais('readwrite',s=>s.put(x))},
  async fichiers(bien,nom){return(await fais('readonly',s=>s.index('bien').getAll(bien))).map((x,i)=>new File([x.g],`${nom}-${x.piece}-${i+1}.jpg`,{type:'image/jpeg'}))}
};
})();
