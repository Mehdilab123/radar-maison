'use strict';
/* Met un texte en page dans un vrai fichier PDF A4, sans bibliothèque et sans marque du site.
   Première ligne : titre. « Mot : valeur » en tête : tableau. « - » : liste. « Signature » : place pour signer. */
const PAPIER=(()=>{
/* Largeurs des caractères 32 à 255 de Helvetica et Helvetica-Bold, en millièmes */
const L={N:[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,278,222,556,333,1000,556,556,333,1000,667,333,1000,278,611,278,278,222,222,333,333,350,556,1000,333,1000,500,333,944,278,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],B:[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,278,278,556,500,1000,556,556,333,1000,667,333,1000,278,611,278,278,278,278,500,500,350,556,1000,333,1000,556,333,944,278,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]};
const CP='€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–\u2014˜™š›œ\u009džŸ';
const code=c=>{const n=c.charCodeAt(0),i=CP.indexOf(c);return i>=0?128+i:n>=32&&n<127||n>=160&&n<256?n:-1};
/* Le PDF de base ne connaît que les caractères d'Europe de l'Ouest : le reste perd son accent. */
const AUTRE={ł:'l',Ł:'L',đ:'d',Đ:'D',ı:'i','\u2010':'-','\u2011':'-','\u2212':'-'};
const net=t=>[...t.normalize('NFC').replace(/\u202f/g,'\u00a0').replace(/\t/g,' ')].map(c=>code(c)>=0?c:AUTRE[c]||[...c.normalize('NFD')].filter(x=>code(x)>=0).join('')||'?').join('');
const large=(t,f,s)=>{let w=0;for(const c of t)w+=L[f][code(c)-32]||0;return w*s/1000};
function coupe(t,f,s,max){
  const o=[];let l='';for(let m of t.split(' ')){const e=l?l+' '+m:m;if(large(e,f,s)<=max){l=e;continue}if(l)o.push(l);
    while(large(m,f,s)>max){let k=m.length;while(k>1&&large(m.slice(0,k),f,s)>max)k--;o.push(m.slice(0,k));m=m.slice(k)}l=m}
  o.push(l);return o;
}
const ech=t=>[...t].map(c=>{const n=c==='\u00a0'?32:code(c);return n===40||n===41||n===92?'\\'+String.fromCharCode(n):n>126?'\\'+n.toString(8).padStart(3,'0'):String.fromCharCode(n)}).join('');
function octets(texte,titre){
  const W=595.28,H=841.89,X=68,D=W-2*X,BAS=72,pages=[[]];let y=H-78;
  const saut=h=>{if(y-h<BAS){pages.push([]);y=H-72}},ecrit=(t,x,f,s)=>pages.at(-1).push(`BT /${f} ${s} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${ech(t)}) Tj ET`),trait=(x,l,g=.6)=>pages.at(-1).push(`${g} w ${x.toFixed(2)} ${y.toFixed(2)} m ${(x+l).toFixed(2)} ${y.toFixed(2)} l S`);
  const P=String(texte).replace(/\r/g,'').trim().split(/\n{2,}/).map(p=>p.split('\n').map(l=>net(l.trim())).filter(Boolean)).filter(p=>p.length);
  P.forEach((p,i)=>{
    if(!i){for(const l of coupe(p.shift(),'B',21,D)){ecrit(l,X,'B',21);y-=26}y+=8;trait(X,D,1.2);y-=30;if(!p.length)return}
    const cle=p.map(l=>/^([^:]{2,28}?)[\u00a0 ]?: (.+)$/.exec(l));
    if(i<2&&p.length>1&&cle.every(Boolean)){const c=Math.max(...cle.map(m=>large(m[1],'B',11)))+20;for(const m of cle){const v=coupe(m[2],'N',11,D-c);saut(v.length*15.5);ecrit(m[1],X,'B',11);for(const l of v){ecrit(l,X+c,'N',11);y-=15.5}y-=3}y-=12;return}
    if(/^(Signature|Handtekening)/i.test(p[0])&&p.length===1){saut(92);y-=6;ecrit(p[0],X,'B',11);y-=66;trait(X,200);if(/^(Signatures|Handtekeningen)/i.test(p[0]))trait(X+D-200,200);y-=24;return}
    /* Une phrase qui annonce une liste reste avec son premier point. */
    p.forEach((l,k)=>{const b=/^[-•] ?/.test(l),v=coupe(b?l.replace(/^[-•] ?/,''):l,'N',11,b?D-16:D);saut(v.length*15.5+(!b&&/^[-•]/.test(p[k+1]||'')?32:0));v.forEach((q,n)=>{if(b&&!n)ecrit('•',X+3,'N',11);ecrit(q,b?X+16:X,'N',11);y-=15.5});y-=b?3.5:!b&&p[k+1]?3:0});
    y-=11;
  });
  const N=pages.length,ob=['<</Type/Catalog/Pages 2 0 R>>',`<</Type/Pages/Kids[${pages.map((_,i)=>`${6+2*i} 0 R`).join(' ')}]/Count ${N}>>`,...['Helvetica','Helvetica-Bold'].map(f=>`<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`),`<</Title<FEFF${[...String(titre||'')].map(c=>c.codePointAt(0)<65536?c.charCodeAt(0).toString(16).padStart(4,'0'):'').join('')}>>>`];
  pages.forEach((c,i)=>{if(N>1){const t=`${i+1} / ${N}`;y=40;c.push(`BT /N 9 Tf ${((W-large(t,'N',9))/2).toFixed(2)} 40 Td (${t}) Tj ET`)}const s=c.join('\n');ob.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</N 3 0 R/B 4 0 R>>>>/Contents ${7+2*i} 0 R>>`,`<</Length ${s.length}>>stream\n${s}\nendstream`)});
  let r='%PDF-1.4\n';const pos=ob.map((o,i)=>{const q=r.length;r+=`${i+1} 0 obj${o}\nendobj\n`;return q}),x=r.length;
  r+=`xref\n0 ${ob.length+1}\n0000000000 65535 f \n${pos.map(q=>String(q).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size ${ob.length+1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(r,c=>c.charCodeAt(0));
}
const fichier=(texte,titre,nom)=>new File([octets(texte,titre)],nom,{type:'application/pdf'});
return{octets,fichier};
})();
