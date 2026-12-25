'use strict';
/* Budget travaux : fourchettes de prix et primes, vérifiées le 25 décembre 2026. À revoir chaque janvier.
   Prix TVA 6 % comprise (logement de plus de 10 ans), pose comprise. Sources : Test Achats, KBC et Setle, Trustup.
   Les quantités viennent de la surface habitable, des niveaux et du nombre de façades : un ordre de grandeur, jamais un devis. */
const TRAV=(()=>{
/* clé : [groupe, nom, bas, haut, unité ou '', prime (catégorie flamande) ou '', part des pertes de chaleur évitées, appartement possible] */
const P={
  toiti:['Énergie','Isoler le toit par l’intérieur',40,110,'toit','dak',.2,0],
  toit:['Énergie','Refaire le toit et l’isoler',180,370,'toit','dak',.21,0],
  coul:['Énergie','Remplir les murs creux',18,40,'murs','muur',.12,0],
  ite:['Énergie','Isoler les murs par l’extérieur',100,250,'murs','muur',.18,0],
  cave:['Énergie','Isoler le plafond de la cave',32,55,'sol','vloer',.06,0],
  chas:['Énergie','Remplacer les châssis',400,750,'vitres','ramen',.1,1],
  pac:['Énergie','Pompe à chaleur air-eau',10600,21000,'','pac',0,1],
  chaud:['Énergie','Chaudière à condensation',4200,8500,'','',.08,1],
  vent:['Énergie','Ventilation double flux',4800,10000,'','',.03,1],
  elecc:['Sécurité','Mettre l’électricité en conformité',3200,8500,'','',0,1],
  elect:['Sécurité','Refaire toute l’électricité',8500,16000,'','',0,1],
  hum:['Sécurité','Traiter l’humidité du rez',3000,9000,'','',0,0],
  bain:['Confort','Refaire la salle de bain',5000,15000,'','',0,1],
  cuis:['Confort','Refaire la cuisine',5500,20000,'','',0,1],
  sols:['Confort','Changer les sols',25,85,'sols','',0,1],
  pein:['Confort','Peindre l’intérieur',16,45,'peint','',0,1]
};
/* Deux façons de faire la même chose : en choisir une retire l'autre. */
const OU={toiti:'toit',toit:'toiti',coul:'ite',ite:'coul',pac:'chaud',chaud:'pac',elecc:'elect',elect:'elecc'};
/* Primes flamandes : part de la facture hors TVA et plafond, par catégorie de revenus (4 = revenus les plus bas) */
const VL={dak:{4:[.5,5750],3:[.35,4025]},muur:{4:[.5,5000],3:[.35,3500]},vloer:{4:[.5,1500],3:[.35,1050]},ramen:{4:[.5,5250],3:[.35,3675]},pac:{4:[.5,6000],3:[.35,4500],2:[.25,1500],1:[.2,1500]}};
/* Rénopack wallon : prêt à 0 % dont une part est effacée, selon le revenu imposable moins 5 000 € par personne à charge */
const RW=[[28900,.45],[41100,.35],[67100,.1]],RWMAX={m:75000,a:60000};
/* Bornes des classes de PEB, en kWh/m² par an. Chaque région a sa propre échelle. */
const CL={F:[['A',100],['B',200],['C',300],['D',400],['E',500],['F',1e9]],B:[['A',45],['B',95],['C',150],['D',210],['E',275],['F',345],['G',1e9]],W:[['A',85],['B',170],['C',255],['D',340],['E',425],['F',510],['G',1e9]]};
const S={primeF:['Mijn VerbouwPremie','https://www.mijnverbouwpremie.be'],primeW:['Rénopack, Wallonie','https://www.wallonie.be/fr/actualites/renovation-energetique-le-nouveau-regime-de-soutien-entre-en-vigueur-le-1er-octobre'],primeB:['RENO-BOOST, Bruxelles','https://be.brussels/fr/propos-de-la-region/bruxelles-lance-ses-prets-reno-boost-0-des-janvier-2027-0'],prixI:['Prix d’isolation, Test Achats','https://www.test-aankoop.be/woning-energie/isolatie/dossier/isoleren-in-5-vragen'],prixK:['Prix d’une rénovation, KBC','https://www.kbc.be/particulieren/nl/wonen/wat-kost-een-renovatie.html'],prixT:['Prix par poste, Trustup','https://blog.trustup.be/fr/prix-renovation-maison/']};

/* x : {app,reg,m2,niv,fac,front,annee,kwh,peb,elec,chauf,texte,toitOk,toitTexte,vitre} */
function mesures(x){
  const m2=x.m2||120;
  if(x.app)return{vitres:Math.round(m2*.13),sols:Math.round(m2*.8),peint:Math.round(m2*2.4)};
  const niv=Math.max(1,Math.min(4,x.niv||2)),emp=m2*1.12/niv,l=x.front>3&&x.front<20?x.front:(x.fac||2)>2?Math.sqrt(emp*.8):Math.min(7,Math.max(4.5,Math.sqrt(emp*.7))),p=emp/l,h=niv*2.9+1;
  const per=x.fac>=4?2*l+2*p:x.fac===3?2*l+p:2*l,vit=m2*.16;
  return{toit:Math.round(emp*1.25),murs:Math.round(Math.max(per*h-vit,per*h*.6)),sol:Math.round(emp),vitres:Math.round(vit),sols:Math.round(m2*.8),peint:Math.round(m2*2.4)};
}
/* Ce que l'annonce laisse penser. Chaque proposition garde sa raison. */
function propose(x){
  const r={},t=x.texte||'',bas=/^[DEFG]$/.test(x.peb||''),refait=/toit[^.,]*(à refaire|vétuste|en mauvais état)/i.test(t);
  if(x.elec==='non')r.elecc='électricité non conforme';
  if(!x.app){if(refait)r.toit='toit à refaire selon l’annonce';else if(bas&&!x.toitOk)r.toiti=`PEB ${x.peb}, isolation du toit pas confirmée`;if(/^[EFG]$/.test(x.peb||''))r[x.annee&&x.annee<1945?'ite':'coul']=`PEB ${x.peb}, murs sans doute pas isolés`}
  if(/simple/i.test(x.vitre||'')||/simple vitrage/i.test(t))r.chas='simple vitrage cité';
  if(x.chauf==='mazout')r.pac='chauffage au mazout';else if(x.chauf==='elec')r.pac='chauffage électrique ancien';
  if(/humidité/i.test(t)&&!x.app&&!/(pas|sans|aucune) (trace )?d[’'e]?\s?humidité/i.test(t))r.hum='humidité citée';
  if(/salle de bains? [^.,;]*(moderniser|rénover|rafraîch|refaire|dat[ée])|moderniser[^.,;]*salle de bain|salle de bain à/i.test(t))r.bain='salle de bain à moderniser';
  if(/cuisine[^.;]*(moderniser|rénover|rafraîch|refaire|dat[ée])/i.test(t))r.cuis='cuisine à moderniser';
  if(x.arenover||/à (rafraîchir|rénover|moderniser)/i.test(t))r.pein='à rafraîchir selon l’annonce';
  return r;
}
const classe=(reg,k)=>(CL[reg]||CL.F).find(z=>k<=z[1])[0];
/* c : postes choisis ; d : montants de devis par poste ; p : {cat (Flandre), rev (Wallonie, revenu réduit), occupe} */
function calcule(x,c,d={},p={}){
  const q=mesures(x),tva=x.annee&&x.annee>new Date().getFullYear()-10?1.21/1.06:1,l=[];
  for(const k of Object.keys(P)){if(!c.includes(k))continue;const [g,nom,a,b,u,,,app]=P[k];if(x.app&&!app)continue;const n=u?q[u]||0:1,dv=d[k]>0?d[k]:0;l.push({k,g,nom,n:u?n:0,bas:dv||Math.round(a*n*tva/100)*100,haut:dv||Math.round(b*n*tva/100)*100,devis:!!dv,prime:[0,0]})}
  const T=v=>l.reduce((s,z)=>s+z[v],0),bas=T('bas'),haut=T('haut');let aide='',pr=[0,0],note='';
  if(p.occupe===false)note='Ces aides demandent d’habiter le logement.';
  else if(x.reg==='F'){
    if(!p.cat)note='Ajoute ton revenu imposable dans ton profil pour compter les primes flamandes.';
    else if(x.annee&&x.annee>=2006)note='Pas de prime : le logement date de 2006 ou après.';
    else{const vus={};for(const z of l){const t=P[z.k][5],r=VL[t]?.[p.cat];if(!r||vus[t])continue;vus[t]=1;z.prime=[z.bas,z.haut].map(v=>v/1.06>=1000?Math.round(Math.min(v/1.06*r[0],r[1])/100)*100:0);pr=pr.map((s,i)=>s+z.prime[i])}
      aide='F';note=p.cat>2?`Catégorie ${p.cat} : la prime rend ${p.cat===4?50:35} % de la facture hors TVA, avec un plafond par poste.`:`Catégorie ${p.cat} : depuis mars 2026, prime seulement pour une pompe à chaleur.`}
  }else if(x.reg==='W'){
    if(!/^[EFG]$/.test(x.peb||''))note='Pas d’aide wallonne : le Rénopack demande un PEB E, F ou G.';
    else if(p.rev==null)note='Ajoute ton revenu imposable dans ton profil pour compter l’aide wallonne.';
    else{const r=RW.find(z=>p.rev<=z[0]);if(!r)note='Revenus trop hauts pour le Rénopack : reste le Rénoprêt, à taux réduit.';else{const e=l.filter(z=>z.g!=='Confort'),m=RWMAX[x.app?'a':'m'];pr=['bas','haut'].map(v=>Math.round(Math.min(e.reduce((s,z)=>s+z[v],0),m)*r[1]/100)*100);aide='W';note=`Rénopack : prêt à 0 %, dont ${Math.round(r[1]*100)} % effacés. Il faut un audit, et ${x.peb==='E'?'arriver au PEB C':'arriver au PEB D'}.`}}
  }else note='Pas de prime à Bruxelles, mais un prêt de la Région, RENO-BOOST, dès janvier 2027 : à 0 % sous 47 100 € de revenus par an, à 2,5 % jusqu’à 76 407 €, plus 5 000 € par personne à charge. 60 000 € au plus. Attends les règles complètes avant de commencer des travaux.';
  /* Énergie : les parts s'enchaînent, une pompe à chaleur compte pour 0,75 */
  let f=1;for(const z of l)f*=1-P[z.k][6];const pac=l.some(z=>z.k==='pac')&&x.chauf!=='pac';if(pac)f*=.75;
  const k0=x.kwh,k1=k0?Math.round(k0*f):0,eco=k0&&f<.995;
  return{l,bas,haut,mi:(bas+haut)/2,aide,prime:pr,net:[Math.max(0,bas-pr[0]),Math.max(0,haut-pr[1])],note,q,k0,k1:eco?k1:0,peb:eco?classe(x.reg,k1):'',pac};
}
return{P,OU,S,mesures,propose,calcule,classe};
})();
