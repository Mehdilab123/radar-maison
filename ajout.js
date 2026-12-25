'use strict';
/* Un bien trouvé ailleurs que dans le radar. Le site ne peut pas lire Immoweb ni les autres : il comprend le lien
   et le texte que tu colles, tout se passe dans le navigateur, et tu corriges avant d'enregistrer.
   Le bien est gardé dans ton suivi (S[id].v.b), jamais dans maisons.json. */
const AJOUT=(()=>{
const PEB=['A+','A','B','C','D','E','F','G'],CHAUF={gaz:'Gaz',mazout:'Mazout',elec:'Électrique',pac:'Pompe à chaleur'};
const nombre=t=>{const m=String(t??'').replace(/[\s\u00a0\u202f€]/g,'').match(/^(\d[\d.,]*?)(?:[.,](\d{1,2}))?$/);return m?Math.round(+(m[1].replace(/[.,]/g,'')+'.'+(m[2]||0))):NaN};
/* Région d'après le code postal */
const region=cp=>cp>=1000&&cp<1300?'B':cp>=1300&&cp<1500||cp>=4000&&cp<8000?'W':'F';
const titre=t=>t.replace(/[-_]+/g,' ').trim().replace(/\p{L}+/gu,(w,i)=>i&&/^(ten|op|le|la|les|de|den|der|en|sur|aan|a|lez)$/i.test(w)?w.toLowerCase():w[0].toUpperCase()+w.slice(1).toLowerCase()).replace(/^(Sint|Saint|Sainte) /,'$1-');
/* Seulement des valeurs connues et bien formées : ces données peuvent venir d'une liste commune. */
function ok(x){
  if(!x||typeof x!=='object')return;const o={},n=(k,a,b)=>{const v=x[k];if(Number.isFinite(v)&&v>=a&&v<=b)o[k]=v},t=(k,l)=>{if(typeof x[k]==='string'&&x[k].trim())o[k]=x[k].trim().slice(0,l)};
  if(x.t==='appart')o.t='appart';if(/^https:\/\/[^\s"'<>]+$/.test(x.l||''))o.l=x.l.slice(0,400);t('vi',50);t('ru',80);t('tel',30);t('mail',80);
  n('cp',1000,9999);n('p',1000,2e7);n('s',5,5000);n('c',0,20);n('kw',0,2000);n('an',1500,2100);n('te',1,1e6);n('rc',1,50000);n('cc',0,3000);n('et',0,40);n('ja',0,1);n('pa',0,1);n('la',49,52);n('lo',2,7);
  if(PEB.includes(x.k))o.k=x.k;if(['ok','non'].includes(x.el))o.el=x.el;if(CHAUF[x.ch])o.ch=x.ch;if(['OPTION','SOLD'].includes(x.di))o.di=x.di;if(/^\d{4}-\d\d-\d\d$/.test(x.le||''))o.le=x.le;
  if(o.la==null||o.lo==null){delete o.la;delete o.lo}
  return o.p&&o.vi&&o.cp?o:undefined;
}
/* Ce que dit l'adresse de la page : type, commune, code postal */
function lien(u){
  const o={};let p;try{p=new URL(u)}catch{return o}if(p.protocol!=='https:')return o;o.l=p.origin+p.pathname+(/immoweb|immovlan|zimmo|logic|immoscoop|hebbes|2dehands|2ememain/.test(p.hostname)?'':p.search);
  const s=decodeURIComponent(p.pathname).toLowerCase(),seg=s.split('/').filter(Boolean),type=seg.join(' ');
  if(/\b(appartement|apartment|flat|studio|duplex|penthouse)/.test(type))o.t='appart';else if(/\b(maison|huis|house|woning|villa|rijwoning)/.test(type))o.t='maison';
  const mot=/^(fr|nl|en|annonce|zoekertje|classified|detail|a vendre|te koop|for sale|maison|huis|house|appartement|woning|apartment|studio|villa|bien|pand|aanbod|biens|immo)$/,clair=t=>t&&/^[\p{L}' -]{3,40}$/u.test(t=t.replace(/-/g,' '))&&!mot.test(t)?titre(t):'';
  seg.forEach((g,i)=>{if(o.cp)return;let m;
    if(/^[1-9]\d{3}$/.test(g)){const v=clair(seg[i-1])||clair(seg[i+1]);if(v){o.cp=+g;o.vi=v}}
    else if((m=/^([a-z' à-ÿ-]+)-([1-9]\d{3})$/.exec(g))&&clair(m[1])){o.cp=+m[2];o.vi=clair(m[1])}
    else if((m=/^([1-9]\d{3})-([a-z' à-ÿ-]+)$/.exec(g))&&clair(m[2])){o.cp=+m[1];o.vi=clair(m[2])}});
  return o;
}
/* Ce que dit le texte collé, en français ou en néerlandais */
function lis(texte){
  const t=String(texte||'').replace(/[\u00a0\u202f]/g,' '),o={},u=/https:\/\/[^\s"'<>]+/.exec(t)?.[0];if(u)Object.assign(o,lien(u));
  const s=t.replace(/https?:\/\/\S+/g,' '),v=(r,i=1)=>{const m=r.exec(s);return m?.[i]},n=(r,a,b)=>{const x=nombre(v(r));return x>=a&&x<=b?x:undefined},met=(k,x)=>{if(x!=null&&x!==''&&!Number.isNaN(x))o[k]=x};
  const NB='(\\d{1,3}(?:[ .,]\\d{3})+|\\d{3,8})';
  for(const m of s.matchAll(new RegExp(`(?:€|\\beur\\b|\\beuros?\\b) ?${NB}|${NB}(?:,00)? ?(?:€|eur\\b|euros?\\b)`,'gi'))){const x=nombre(m[1]||m[2]);if(x>=30000&&x<=2e7){o.p=x;break}}
  met('s',n(/(?:surface habitable|habitables?|bewoonbare (?:oppervlakte|opp\.?)|woonoppervlakte|living area)[^\d\n]{0,25}\n?[^\d\n]{0,10}(\d{2,4}) ?m/i,10,2000)??n(/(\d{2,4}) ?m(?:²|2)? ?(?:habitables?|bewoonbaar|bewoonbare|woonopp)/i,10,2000)??n(/(\d{2,3}) ?m(?:²|2)(?! ?(?:de )?(?:terrain|jardin|tuin|grond|perceel|terras))/i,20,900));
  met('te',n(/(?:surface (?:du|de) (?:terrain|la parcelle)|terrain|parcelle|perceel(?:oppervlakte)?|grondoppervlakte|oppervlakte (?:perceel|grond))[^\d\n]{0,25}\n?[^\d\n]{0,10}(\d[\d .]{0,7}\d) ?m/i,10,1e6));
  met('c',n(/(\d{1,2}) ?(?:chambres?\b|ch\.|slaapkamers?|slpk|bedrooms?)/i,0,20)??n(/(?:chambres?|slaapkamers?|bedrooms?)(?: à coucher)? ?:? ?\n? ?(\d{1,2})\b(?! ?m)/i,0,20));
  const pe=v(/(?:\bPEB\b|\bEPC\b|\bEPB\b|classe énergétique|energieklasse|energielabel|label énergétique)[^\n]{0,18}?\n?[^\nA-Za-z]{0,6}\b(A\+|[A-G])(?![\p{L}\d])/u);met('k',pe);
  met('kw',n(/(\d{2,4}) ?kwh/i,1,2000));met('an',n(/(?:année de construction|construite? en|bouwjaar|gebouwd in|construction year)[^\d\n]{0,12}\n?[^\d\n]{0,6}(1[5-9]\d\d|20\d\d)/i,1500,2100));
  met('rc',n(/(?:revenu cadastral|kadastraal inkomen|\bR\.?C\.?\b|\bK\.?I\.?\b)[^\d\n]{0,18}\n?[^\d\n]{0,6}(\d[\d .]{0,6}\d)/i,50,20000));
  met('cc',n(/(?:charges(?: communes| mensuelles)?|gemeenschappelijke kosten|maandelijkse kosten|syndic(?:kosten)?)[^\d\n]{0,25}(\d{2,3}) ?(?:€|eur)/i,5,1500)??n(/(?:charges|gemeenschappelijke kosten)[^\d\n]{0,12}€ ?(\d{2,3})\b/i,5,1500));
  const et=v(/(?:(\d{1,2})(?:er|ère|e|ème|è|de|ste) (?:étage|verdieping|verdiep))/i)||v(/(?:étage|verdieping) ?:? ?\n? ?(\d{1,2})\b/i);if(et!=null)o.et=+et;else if(/rez-de-chaussée|gelijkvloers/i.test(s)&&o.t==='appart')o.et=0;
  const ad=/((?:rue|avenue|chaussée|place|square|boulevard|drève|allée|clos|chemin|quai|impasse)\s[^\n,\d(]{2,45}?|[\p{L}.'’-]+(?: [\p{L}.'’-]+){0,3}? ?(?:straat|laan|steenweg|weg|baan|plein|dreef|lei|kaai|hof|stwg|dorp|berg|veld|pad|markt))\s*,?\s*(\d{1,4}(?: ?[a-z])?)(?![\d.]*\s?(?:m²|m2|€|km|min))(?![\p{L}])/iu.exec(s);if(ad)o.ru=(ad[1].trim().replace(/^(?:(?:eur|euros?|prix|prijs|adresse?|ligging|situation|maison|huis|woning|appartement|te koop|à vendre|vendre|vente|in|à|aan)\s+)+(?=\p{L})/iu,'')+' '+ad[2].trim()).replace(/^\p{L}/u,c=>c.toUpperCase());
  if(!o.cp)for(const m of s.matchAll(/(?:^|[^\d.,€])([1-9]\d{3})\s*[-,]?\s+([A-ZÀ-Þ][\p{L}'’]+(?:[ -](?:[A-ZÀ-Þ][\p{L}'’]+|lez|ten|op|sur|en|de|la|le))*)/gu)){if(/^(m|kwh|eur)/i.test(m[2])||+m[1]>=1500&&+m[1]<=2035&&/construc|bouwjaar|gebouwd|rénov|renov/i.test(s.slice(Math.max(0,m.index-25),m.index+1)))continue;o.cp=+m[1];o.vi=m[2].replace(/\s+$/,'');break}
  if(!o.t){const a=s.search(/\b(appartement|studio|duplex|penthouse|flat)\b/i),b=s.search(/\b(maison|woning|huis|villa|rijwoning)\b/i);if(a>=0&&(b<0||a<b))o.t='appart';else if(b>=0)o.t='maison'}
  if(/(?:pas de|sans|geen|zonder) (?:jardin|tuin)/i.test(s))o.ja=0;else if(/\b(jardin|tuin|stadstuin|tuintje|jardinet)\b/i.test(s))o.ja=1;
  if(/(?:pas de|sans|geen|zonder) (?:garage|parking)/i.test(s))o.pa=0;else if(/\b(garage|parking|staanplaats|autostaanplaats|carport|oprit)\b/i.test(s))o.pa=1;
  if(/(?:électri|elektri)[^\n.]{0,60}(?:non|pas|niet)[ -]?conforme?/i.test(s)||/(?:non|niet)[ -]conforme?[^\n.]{0,30}(?:électri|elektri)/i.test(s))o.el='non';else if(/(?:électri|elektri)[^\n.]{0,60}conforme?/i.test(s)||/conforme? (?:électri|elektri)/i.test(s))o.el='ok';
  if(/pompe à chaleur|warmtepomp/i.test(s))o.ch='pac';else if(/mazout|stookolie/i.test(s))o.ch='mazout';else if(/chauffage[^\n.]{0,30}électri|elektrische verwarming|accumulat/i.test(s))o.ch='elec';else if(/chauffage[^\n.]{0,40}gaz|chaudière[^\n.]{0,30}gaz|gaz de ville|aardgas|gasketel|cv[^\n.]{0,15}gas|\bverwarming[^\n.]{0,30}gas/i.test(s))o.ch='gaz';
  const te=/(?:\+32 ?\(?0?\)?|\b0)\d(?:[ ./-]?\d){7,8}\b/.exec(s)?.[0];met('tel',te);met('mail',/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(s)?.[0]);
  return o;
}
/* Vers la même forme qu'une annonce du radar : toutes les pages s'en servent telles quelles. */
function bien(id,b,ins,nb){
  const a=b.t==='appart';let h='';try{h=new URL(b.l).hostname.replace(/^www\./,'')}catch{}
  return{id,perso:true,...(a&&{type:'appart'}),ville:b.vi,...(b.ru&&{adresse:`${b.ru}, ${b.cp} ${b.vi}`}),prix:b.p,surface:b.s,chambres:b.c,peb:b.k,kwh:b.kw,score:0,ins:ins||{B:'21000',W:'60000',F:'40000'}[region(b.cp)],source:h,agence:b.l||'',dispo:b.di||'AVAILABLE',premier:b.le,vu:b.le,photos:[],dits:[],
    ...(b.te&&!a&&{terrain:nb(b.te)+' m²'}),...(b.ja!=null&&{jardin:{ok:!!b.ja,t:b.ja?'':'aucun'}}),...(b.pa!=null&&{parking:{ok:!!b.pa,t:b.pa?'':'aucun'}}),...(b.cc!=null&&a&&{charges:b.cc}),...(b.et!=null&&a&&{etage:b.et}),...(b.la!=null&&{lat:b.la,lng:b.lo}),
    eq:b.an?{annee:b.an}:{},tel:b.tel,mail:b.mail,cp:b.cp,
    fiche:{...(b.rc&&{RC:nb(b.rc)+' € (non indexé)'}),...(b.an&&{'Année':String(b.an)}),...(b.ch&&{Chauffage:CHAUF[b.ch]}),...(b.el&&{'Électricité':b.el==='ok'?'Conforme':'Non conforme'})}};
}
return{PEB,CHAUF,nombre,region,ok,lien,lis,bien};
})();
