'use strict';
/* Démarches : documents à recevoir, brouillon d'offre et ordre d'une tournée de visites. Règles vérifiées le 25 décembre 2026. */
const DEM=(()=>{
const S={vl:['Vendre un logement, Flandre','https://www.vlaanderen.be/een-huis-verkopen'],bx:['Vendre un bien, Bruxelles','https://be.brussels/fr/logement/achat-vente-propriete/achat-vente/vendre-un-bien'],no:['Documents du vendeur, notaire.be','https://www.notaire.be/vendre-un-bien'],of:['L’offre d’achat, notaire.be','https://www.notaire.be/faq/immobilier/comment-faire-une-offre-dachat-correcte']};
/* x : reg F, B ou W, app, annee, chauf, loue. [clé, français, néerlandais, question liée] */
function docs(x){
  const F=x.reg==='F',W=x.reg==='W',l=[['peb',W||x.reg==='B'?'Certificat PEB':'Certificat PEB (EPC)','het EPC'],['elec','Rapport de contrôle électrique','het keuringsverslag van de elektrische installatie','elec'],
    F?['sol','Attestation de sol (bodemattest)','het bodemattest']:W?['sol','Extrait de la banque de données de l’état des sols','het uittreksel uit de databank van de bodemtoestand']:['sol','Attestation du sol','het bodemattest'],
    ['urba',F?'Renseignements urbanistiques (vastgoedinlichtingen)':'Renseignements urbanistiques','de stedenbouwkundige inlichtingen (vastgoedinlichtingen)']];
  if(F){l.push(['eau','Rapport d’inondation, avec les scores P et G','het overstromingsrapport met de P-score en G-score','scores']);if(!x.annee||x.annee<2001)l.push(['ami','Attestation amiante (asbestattest)','het asbestattest'])}
  if(W&&x.annee>=2021)l.push(['eaux','Certificat des installations d’eau (CertIBEau)','het CertIBEau-attest']);
  l.push(['diu','Dossier d’intervention ultérieure, si des travaux datent d’après avril 2001','het postinterventiedossier, als er werken zijn uitgevoerd na april 2001']);
  if(x.chauf==='mazout')l.push(['cit','Attestation de la citerne à mazout','het attest van de stookolietank','citerne']);if(x.loue)l.push(['bail','Bail en cours et état des lieux','het lopende huurcontract en de plaatsbeschrijving']);
  if(x.app)l.push(['acte','Acte de base et règlement de copropriété','de basisakte en het reglement van mede-eigendom'],['pv','PV d’assemblée générale des 3 dernières années','de verslagen van de algemene vergadering van de laatste 3 jaar','pv'],['dec','Décomptes de charges des 2 dernières années','de afrekeningen van de lasten van de laatste 2 jaar'],['fonds','Montant du fonds de roulement et du fonds de réserve','het bedrag van het werkkapitaal en het reservekapitaal','fonds'],['app','Appels de fonds déjà décidés pour des travaux','de reeds besliste oproepen tot kapitaalinbreng'],['det','Dettes du vendeur envers la copropriété et procès en cours','de schulden van de verkoper aan de mede-eigendom en de lopende rechtszaken'],['bil','Dernier bilan approuvé','de laatste goedgekeurde balans']);
  return l;
}
/* Conditions possibles d'une offre : [clé, texte de la case, français, néerlandais, cochée d'avance] */
function conditions(x){
  const l=[],p=(...a)=>l.push(a);
  if(x.reg!=='W')p('sol','Sol sans pollution connue','la remise d’une attestation de sol qui ne signale aucune pollution','de ontvangst van een bodemattest waaruit geen verontreiniging blijkt',1);
  p('urba','Pas d’infraction urbanistique','l’absence d’infraction urbanistique sur le bien','de afwezigheid van stedenbouwkundige overtredingen op het goed',1);
  if(x.elec!=='ok')p('elec','Rapport électrique reçu avant le compromis','la remise du rapport de contrôle électrique avant la signature du compromis','de ontvangst van het keuringsverslag van de elektrische installatie vóór de ondertekening van de verkoopovereenkomst',1);
  if(x.reg==='F'&&(!x.annee||x.annee<2001))p('ami','Attestation amiante reçue avant le compromis','la remise de l’attestation amiante avant la signature du compromis','de ontvangst van het asbestattest vóór de ondertekening van de verkoopovereenkomst',1);
  if(x.app)p('cop','Documents de la copropriété reçus','la remise des documents de la copropriété avant la signature du compromis, sans travaux importants déjà décidés à charge de l’acheteur','de ontvangst van de documenten van de mede-eigendom vóór de ondertekening van de verkoopovereenkomst, zonder reeds besliste grote werken ten laste van de koper',1);
  if(x.chauf==='mazout')p('cit','Citerne à mazout en ordre','la remise d’une attestation valable pour la citerne à mazout','de ontvangst van een geldig attest voor de stookolietank',1);
  p('lib','Bien libre à l’acte','la libération complète du bien au plus tard le jour de l’acte notarié','de volledige vrijmaking van het goed uiterlijk op de dag van de notariële akte',x.loue?1:0);
  if(x.vend)p('ven','Vente de mon logement actuel','la vente de mon logement actuel avant la signature de l’acte notarié','de verkoop van mijn huidige woning vóór de ondertekening van de notariële akte',0);
  return l;
}
/* o : nom, bien (texte), app, prix, fin (date), credit, sem, c (clés cochées), l (langue) ; eur et jour mettent en forme */
function offre(o,x,eur,jour){
  const fr=o.l!=='nl',C=conditions(x).filter(c=>o.c.includes(c[0])).map(c=>c[fr?2:3]);
  if(o.credit)C.unshift(fr?`l’obtention d’un crédit hypothécaire de ${eur(o.credit)}, au taux normal du marché, dans les ${o.sem} semaines après la signature du compromis`:`het verkrijgen van een hypothecair krediet van ${eur(o.credit)}, tegen de normale marktrente, binnen ${o.sem} weken na de ondertekening van de verkoopovereenkomst`);
  const P=(a,b)=>fr?a:b,li=C.map((c,i)=>`- ${c}${i===C.length-1?'.':' ;'}`).join('\n');
  const pl=/ (et|en|&) /.test(o.nom);
  return[P('Offre d’achat','Aankoopbod'),
    [`${P('Acheteur','Koper')}${pl?'s':''} : ${o.nom||P('[nom et adresse]','[naam en adres]')}`,`${P('Bien','Goed')} : ${o.bien}`,`${P('Prix offert','Geboden prijs')} : ${eur(o.prix)}, ${P('frais et droits d’enregistrement non compris','kosten en registratierechten niet inbegrepen')}`].join('\n'),
    P(`Cette offre est valable jusqu’au ${jour(o.fin,'fr-BE')} à 18 h. Sans acceptation écrite du vendeur reçue avant ce moment, elle prend fin d’office.`,`Dit bod is geldig tot ${jour(o.fin,'nl-BE')} om 18 uur. Zonder schriftelijke aanvaarding door de verkoper vóór dat tijdstip vervalt het van rechtswege.`),
    C.length?P(`L’offre est faite sous ${C.length>1?'les conditions suspensives suivantes, à reprendre':'la condition suspensive suivante, à reprendre'} dans le compromis :`,`Het bod wordt gedaan onder de volgende opschortende voorwaarde${C.length>1?'n':''}, op te nemen in de verkoopovereenkomst:`)+'\n'+li:'',
    P('Aucun montant n’est payé avec cette offre. L’acompte sera versé à la signature du compromis, sur le compte du notaire.','Bij dit bod wordt geen bedrag betaald. Het voorschot wordt gestort bij de ondertekening van de verkoopovereenkomst, op de rekening van de notaris.'),
    P(`Fait le ${jour(o.auj,'fr-BE')}\n\nSignature${pl?'s':''} :`,`Opgemaakt op ${jour(o.auj,'nl-BE')}\n\nHandtekening${pl?'en':''}:`)].filter(Boolean).join('\n\n').replace(/ :/g,fr?'\u00a0:':':').replace(/ ;/g,fr?'\u00a0;':';');
}
/* Meilleur ordre : d'abord respecter les heures déjà fixées, puis finir tôt. dur[i][j] en secondes ; avec un départ, l'indice 0 est le départ. */
const route=s=>Math.ceil((s*1.25/60+3)/5)*5;
function tournee(l,dur,{dep,t0,d}){
  const k=dep?1:0,n=l.length;let best=null;
  const va=(ordre,pris,t,ret,rou)=>{
    if(best&&ret*1000+t+rou/10>=best.v)return;
    if(ordre.length===n){best={v:ret*1000+t+rou/10,ordre:[...ordre],fin:t,ret,rou};return}
    for(let i=0;i<n;i++){if(pris&1<<i)continue;const prem=!ordre.length,de=prem?dep?0:null:ordre.at(-1).i+k,r=de==null?0:route(dur[de][i+k]),f=l[i].fixe,arr=prem&&!dep?f??t0:t+r,h=f==null?arr:Math.max(arr,f),rt=f==null?0:Math.max(0,arr-f);
      ordre.push({i,r,h,rt,att:h-arr});va(ordre,pris|1<<i,h+d,ret+rt,rou+r);ordre.pop()}
  };
  va([],0,t0,0,0);
  /* Longue attente avant le premier rendez-vous fixé : tout ce qui précède part plus tard. */
  const k1=best.ordre.findIndex(s=>l[s.i].fixe!=null),a=k1>0?Math.floor(best.ordre[k1].att/5)*5:0;if(a>0){for(let i=0;i<k1;i++)best.ordre[i]={...best.ordre[i],h:best.ordre[i].h+a};best.ordre[k1]={...best.ordre[k1],att:best.ordre[k1].att-a}}
  return best;
}
return{S,docs,conditions,offre,tournee,route};
})();
