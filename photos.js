'use strict';
/* Visionneuse de photos : glisser, pincer ou double-toucher pour zoomer, glisser vers le bas pour fermer, miniatures et vue d'ensemble. */
const PHOTOS=(()=>{
const MAX=6;
/* Versions en grand que le serveur de l'agence publie, de la plus grande à la plus petite. L'adresse d'origine reste affichée si aucune ne répond. */
const c21=(u,w,h)=>{const j=JSON.parse(atob(u.split('/').pop().split('?')[0]));j.edits.resize={withoutEnlargement:true,width:w,height:h,fit:'inside'};return'https://images.century21.be/'+btoa(JSON.stringify(j))};
const whise=(u,t)=>u.replace(/(\/Pictures\/\d+\/)\d+\//,`$1${t}/`);
function grandes(u){if(/r2\.storagewhise\.eu\/.*\/Pictures\/\d+\/\d+\//.test(u))return[1920,1600,1280].map(t=>whise(u,t)).filter(x=>x!==u);const g=grande(u);return g===u?[]:[g]}
/* Version légère pour les listes et les miniatures. '' : trop lourde, prendre la vignette. */
function petite(u){
  try{
    if(u.includes('r2.storagewhise.eu/'))return whise(u,640);
    if(u.startsWith('https://images.century21.be/'))return c21(u,800,600);
    if(u.includes('.imgix.net/'))return u.split('?')[0]+'?w=800&auto=format';
    if(u.includes('primary.jwwb.nl/'))return u.replace(/width=\d+&height=\d+/,'width=705&height=486');
    if(u.includes('asgard-odin.s3.'))return'';
  }catch{}
  return u;
}
const essaie=u=>new Promise(r=>{const i=new Image();i.referrerPolicy='no-referrer';i.onload=()=>r(i.naturalWidth>1?i:null);i.onerror=()=>r(null);i.src=u});
/* Remplace l'image par la première grande version qui répond, si elle est vraiment plus grande. */
async function ameliore(im,u){if(im.dataset.hd)return;im.dataset.hd=1;for(const g of grandes(u)){const h=await essaie(g);if(!h)continue;if(im.isConnected&&h.naturalWidth>im.naturalWidth){im.dataset.s=im.getAttribute('src');im.src=g}return}}
/* Certaines agences numérotent leurs photos : cherche, juste avant la première connue, celles qui ont les proportions des vignettes. Tout ou rien. */
async function retrouve(vignettes,u){
  const x=/^(.*[-/])(\d{4,18})(\.(?:jpe?g|webp|png)(?:\?.*)?)$/i.exec(u);if(!x||!/\/photo\/|\/photos\//.test(u))return null;
  const r=i=>i.naturalWidth/i.naturalHeight,v=await Promise.all(vignettes.map(essaie));if(v.some(i=>!i))return null;
  const c=(await Promise.all([1,2,3,4,5,6].map(k=>essaie(x[1]+String(+x[2]-k).padStart(x[2].length,'0')+x[3])))).filter(Boolean),o=v.reverse().map((i,k)=>c[k]&&Math.abs(r(c[k])/r(i)-1)<.02?c[k].src:'');
  return o.every(Boolean)?o.reverse():null;
}
function grande(u){
  try{
    if(u.includes('www.era.be/'))return u.replace(/\/styles\/[^/]+\/public\//,'/').split('?')[0];
    if(u.includes('.imgix.net/'))return u.split('?')[0]+'?w=1600&auto=format';
    if(u.startsWith('https://images.century21.be/'))return c21(u,1600,1200);
    if(u.includes('primary.jwwb.nl/'))return u.replace(/width=\d+&height=\d+/,'width=1600&height=1200');
  }catch{}
  return u;
}
/* o : {img et mini (fabriquent la balise, grande ou petite), IC, titre, ferme, change(i)} */
function ouvre(d,urls,k,o){
  const n=urls.length,I=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  d.innerHTML=`<div id="ph-s" tabindex="0" role="group" aria-label="Photo, glisser pour changer, pincer pour zoomer"><div id="ph-t">${urls.map((_,i)=>`<div class="ph-f" data-i="${i}"></div>`).join('')}</div></div>
  <div id="ph-h"><span id="ph-n" role="status"></span>${n>1?`<button type="button" class="rond" id="ph-v" aria-label="Voir toutes les photos" aria-pressed="false">${I('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>')}</button>`:''}<button type="button" class="rond" id="ph-m" aria-label="Dézoomer">${I('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21M7.500 10.500h6"/>')}</button><button type="button" class="rond" id="ph-p" aria-label="Zoomer">${I('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21M7.500 10.500h6M10.500 7.500v6"/>')}</button><button type="button" class="rond" data-ferme aria-label="Fermer">${o.IC.croix}</button></div>
  ${n>1?`<button type="button" class="rond ph-a" id="ph-g" aria-label="Photo précédente">${o.IC.gauche}</button><button type="button" class="rond ph-a" id="ph-d" aria-label="Photo suivante">${o.IC.droite}</button><div id="ph-b">${urls.map((u,i)=>`<button type="button" data-v="${i}" aria-label="Photo ${i+1}">${o.mini(u)}</button>`).join('')}</div>`:''}<div id="ph-w" hidden>${n>1?urls.map((u,i)=>`<button type="button" data-v="${i}" aria-label="Agrandir la photo ${i+1}">${o.mini(u)}</button>`).join(''):''}</div>`;
  const $=i=>d.querySelector('#'+i),S=$('ph-s'),T=$('ph-t'),doux=!matchMedia('(prefers-reduced-motion:reduce)').matches;
  let i=k,z=1,x=0,y=0,tap=0,tx=0,ty=0,seul=0,geste=null;const P=new Map();
  const cadre=j=>T.children[j],image=()=>cadre(i).querySelector('img');
  function charge(j){
    const f=cadre(j);if(!f||f.firstChild)return;f.innerHTML=o.img(urls[j],`Photo ${j+1} sur ${n}${o.titre?', '+o.titre:''}`,false);const im=f.firstChild;im.draggable=false;
    ameliore(im,urls[j]);
  }
  const trans=(e,on)=>{e.style.transition=on&&doux?'transform .24s cubic-bezier(.2,.8,.3,1)':'none'};
  const piste=(dx=0,on=true)=>{trans(T,on);T.style.transform=`translate3d(${-i*S.clientWidth+dx}px,0,0)`};
  /* Taille de la photo à l'écran, pour ne jamais la pousser hors de vue */
  function borne(){const m=image(),w=S.clientWidth,h=S.clientHeight;if(!m?.naturalWidth)return[0,0];const r=Math.min(w/m.naturalWidth,h/m.naturalHeight);return[Math.max(0,(m.naturalWidth*r*z-w)/2),Math.max(0,(m.naturalHeight*r*z-h)/2)]}
  function pose(on){const m=image();if(!m)return;const [a,b]=borne();x=Math.max(-a,Math.min(a,x));y=Math.max(-b,Math.min(b,y));trans(m,on);m.style.transform=z>1?`translate3d(${x}px,${y}px,0) scale(${z})`:'';$('ph-m').disabled=z<=1;$('ph-p').disabled=z>=MAX;d.classList.toggle('zoom',z>1)}
  /* Zoome en gardant sous le doigt le même point de la photo */
  function zoome(v,cx,cy,on){const r=S.getBoundingClientRect(),px=(cx??r.left+r.width/2)-r.left-r.width/2,py=(cy??r.top+r.height/2)-r.top-r.height/2;v=Math.max(1,Math.min(MAX,v));x=px-(px-x)*v/z;y=py-(py-y)*v/z;z=v;if(z===1)x=y=0;pose(on)}
  function va(j,on=true){
    j=Math.max(0,Math.min(n-1,j));const m=image();if(m&&j!==i){m.style.transform='';}z=1;x=y=0;i=j;charge(i);piste(0,on);charge(i+1);charge(i-1);pose(false);
    $('ph-n').textContent=`${i+1} / ${n}`;if(n>1){$('ph-g').disabled=!i;$('ph-d').disabled=i===n-1;for(const b of $('ph-b').children)b.setAttribute('aria-current',+b.dataset.v===i);const b=$('ph-b').children[i];$('ph-b').scrollTo({left:b.offsetLeft-($('ph-b').clientWidth-b.offsetWidth)/2,behavior:on&&doux?'smooth':'auto'})}
    o.change?.(i);
  }
  const mosaique=on=>{const w=$('ph-w');w.hidden=!on;$('ph-v').setAttribute('aria-pressed',on);d.classList.toggle('mosa',on);if(on){w.children[i].scrollIntoView({block:'center'});w.children[i].focus()}else S.focus()};
  const deux=()=>{const [a,b]=[...P.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
  S.onpointerdown=e=>{if(e.pointerType==='mouse'&&e.button)return;S.setPointerCapture(e.pointerId);P.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(P.size===1)geste={x0:e.clientX,y0:e.clientY,x,y,t:e.timeStamp,sens:''};
    else if(P.size===2){if(geste?.sens==='h')piste();S.style.opacity='';const c=deux();geste={pince:true,z,...c};}};
  S.onpointermove=e=>{const p=P.get(e.pointerId);if(!p||!geste)return;p.x=e.clientX;p.y=e.clientY;
    if(geste.pince){if(P.size<2)return;const c=deux();x+=c.x-geste.x;y+=c.y-geste.y;geste.x=c.x;geste.y=c.y;zoome(geste.z*c.d/geste.d,c.x,c.y,false);return}
    const dx=e.clientX-geste.x0,dy=e.clientY-geste.y0;if(!geste.sens&&Math.hypot(dx,dy)<8)return;
    if(z>1){geste.sens='pan';x=geste.x+dx;y=geste.y+dy;const [a]=borne();geste.trop=Math.abs(x)-a>0?Math.sign(x)*(Math.abs(x)-a):0;pose(false);return}
    geste.sens||=Math.abs(dx)>Math.abs(dy)?'h':'v';
    if(geste.sens==='h')piste((!i&&dx>0)||(i===n-1&&dx<0)?dx*.3:dx,false);else if(dy>0){const m=cadre(i);trans(m,false);m.style.transform=`translateY(${dy}px) scale(${1-Math.min(dy,500)/2500})`;d.style.setProperty('--fond',1-Math.min(dy,400)/600)}};
  const fin=e=>{if(!P.delete(e.pointerId))return;const g=geste;if(!g)return;
    if(g.pince){if(P.size===1){const [p]=P.values();geste={x0:p.x,y0:p.y,x,y,t:0,sens:z>1?'pan':'fin'}}else geste=null;if(z<1.05){z=1;x=y=0;pose(true)}return}
    geste=null;const dx=e.clientX-g.x0,dy=e.clientY-g.y0,vite=Math.max(1,e.timeStamp-g.t);
    if(e.type==='pointercancel'){piste();cadre(i).style.transform='';d.style.removeProperty('--fond');return}
    if(g.sens==='pan'){if(Math.abs(g.trop||0)>70)va(i-Math.sign(g.trop));return}
    if(g.sens==='h'){Math.abs(dx)>S.clientWidth*.2||(Math.abs(dx)/vite>.4&&Math.abs(dx)>25)?va(i-Math.sign(dx)):piste();return}
    if(g.sens==='v'){const m=cadre(i);if(dy>110||(dy>40&&dy/vite>.6))return o.ferme();trans(m,true);m.style.transform='';d.style.removeProperty('--fond');return}
    if(g.sens||vite>500)return;
    /* Double toucher : zoom sur ce point. Un seul : cache ou montre les commandes. */
    if(e.timeStamp-tap<320&&Math.hypot(e.clientX-tx,e.clientY-ty)<40){tap=0;clearTimeout(seul);return zoome(z>1?1:2.5,e.clientX,e.clientY,true)}
    tap=e.timeStamp;tx=e.clientX;ty=e.clientY;clearTimeout(seul);seul=setTimeout(()=>d.classList.toggle('nu'),330)};
  S.onpointerup=S.onpointercancel=fin;
  S.onwheel=e=>{e.preventDefault();if(e.ctrlKey||Math.abs(e.deltaY)>=Math.abs(e.deltaX))zoome(z*Math.exp(-e.deltaY*(e.ctrlKey?.012:.0025)),e.clientX,e.clientY,false)};
  $('ph-p').onclick=()=>zoome(z*1.6,null,null,true);$('ph-m').onclick=()=>zoome(z/1.6<1.1?1:z/1.6,null,null,true);
  if(n>1){$('ph-g').onclick=()=>va(i-1);$('ph-d').onclick=()=>va(i+1);$('ph-v').onclick=()=>mosaique($('ph-w').hidden);for(const b of $('ph-b').children)b.onclick=()=>va(+b.dataset.v);for(const b of $('ph-w').children)b.onclick=()=>{va(+b.dataset.v,false);mosaique(false)}}
  d.onkeydown=e=>{const f={ArrowRight:()=>va(i+1),ArrowLeft:()=>va(i-1),Home:()=>va(0),End:()=>va(n-1),'+':()=>zoome(z*1.6,null,null,true),'=':()=>zoome(z*1.6,null,null,true),'-':()=>zoome(z/1.6<1.1?1:z/1.6,null,null,true),0:()=>zoome(1,null,null,true)}[e.key];if(f&&$('ph-w').hidden){e.preventDefault();f()}};
  const taille=new ResizeObserver(()=>{piste(0,false);pose(false)});taille.observe(S);
  d.className='';d.style.removeProperty('--fond');d.addEventListener('close',()=>{taille.disconnect();clearTimeout(seul);d.innerHTML='';d.onkeydown=null},{once:true});
  va(i,false);S.focus();
  return{va};
}
return{ouvre,petite,ameliore,retrouve};
})();
