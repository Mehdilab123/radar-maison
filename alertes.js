'use strict';
/* Notifications. L'abonnement de l'appareil et ses critères partent chiffrés dans la base : seul le script d'envoi
   (outils/alertes.py, lancé par GitHub à chaque mise à jour des annonces) peut les lire, avec la clé secrète du dépôt. */
const ALERTES=(()=>{
/* Clés publiques : signature des envois, puis chiffrement. Elles vont avec le secret ALERTES_CLE du dépôt (outils/cles.html). */
const VAPID='BPevOfDq7IGkw2UM-_etVIcnjA1vX3t71tUIdHDA5piTpXbmqgVatqiDystg5xtojZccyz--xUhIudkHmkxsGwE',COFFRE='BHvFM3HnyywIfnrUg071ii5pzfYARnnvU-NGGKwbZHlEoDsOhJz9mR0Yzvrh68cGOqCQE6A0R2V2ieqn9FKSyq0';
const enc=new TextEncoder(),b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),oct=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const possible=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
/* Une clé neuve à chaque envoi, et une taille fixe : le texte chiffré ne dit rien, même pas sa longueur. */
async function scelle(o){
  const t=JSON.stringify(o).padEnd(3200),c={name:'ECDH',namedCurve:'P-256'},e=await crypto.subtle.generateKey(c,true,['deriveBits']),p=await crypto.subtle.importKey('raw',oct(COFFRE),c,false,[]),ep=await crypto.subtle.exportKey('raw',e.publicKey);
  const z=await crypto.subtle.importKey('raw',await crypto.subtle.deriveBits({name:'ECDH',public:p},e.privateKey,256),'HKDF',false,['deriveKey']),k=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:ep,info:enc.encode('radar-alertes')},z,{name:'AES-GCM',length:256},false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12));
  return b64(await new Blob([ep,iv,await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(t))]).arrayBuffer());
}
async function abonne(){
  const r=await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
  let a=await r.pushManager.getSubscription();
  if(a&&b64(a.options.applicationServerKey||new ArrayBuffer(0))!==VAPID){await a.unsubscribe();a=null}
  a??=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:oct(VAPID)});
  const j=a.toJSON();return{e:j.endpoint,p:j.keys.p256dh,a:j.keys.auth};
}
const coupe=async()=>{const r=await navigator.serviceWorker?.getRegistration(),a=await r?.pushManager.getSubscription();await a?.unsubscribe()};
const essai=async()=>{const r=await navigator.serviceWorker.ready;await r.showNotification('Radar maison',{body:'Les notifications s’affichent bien sur cet appareil.',icon:'icone-192.png',badge:'icone-192.png',tag:'essai',lang:'fr'})};
return{possible,pret:()=>!!(VAPID&&COFFRE),scelle,abonne,coupe,essai};
})();
