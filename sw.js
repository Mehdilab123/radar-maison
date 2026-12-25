/* Reçoit les notifications. Ne met rien en cache : le site se charge toujours normalement. */
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(registration.showNotification(d.t||'Radar maison',{body:d.b||'Il y a du nouveau dans le radar.',icon:'icone-192.png',badge:'icone-192.png',tag:d.g||'radar',lang:'fr',data:/^[0-9a-f-]{36}$/.test(d.id||'')?'#'+d.id:''}))});
addEventListener('notificationclick',e=>{e.notification.close();const u=new URL('./'+(e.notification.data||''),registration.scope).href;e.waitUntil(clients.matchAll({type:'window'}).then(l=>{const c=l.find(x=>x.url.startsWith(registration.scope));return c?c.navigate(u).then(x=>(x||c).focus()).catch(()=>clients.openWindow(u)):clients.openWindow(u)}))});
