'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),ok=u=>/^https:\/\//.test(u||'')?esc(u):'';
const I=(p)=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`,IC={
  crayon:I('<path d="m5 19 1-4L16 5l3 3L9 18zM14 7l3 3"/>'),cal:I('<rect x="4" y="5.500" width="16" height="14.500" rx="1.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>'),plus4:I('<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>'),lignes:I('<rect x="4" y="5" width="5" height="5" rx="1"/><rect x="4" y="14" width="5" height="5" rx="1"/><path d="M12.500 7.500H20M12.500 16.500H20"/>'),grand:I('<rect x="4" y="4.500" width="16" height="10" rx="1.500"/><path d="M4 19h10"/>'),photo:I('<path d="M4 8h3l1.500-2.500h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),horloge:I('<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>'),maison:I('<path d="M4 11 12 4l8 7v9h-5.500v-6h-5v6H4z"/>'),carte:I('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'),coeur:I('<path d="M12 20S3.500 14.800 3.500 9A4.600 4.600 0 0 1 12 6.600 4.600 4.600 0 0 1 20.500 9C20.500 14.800 12 20 12 20z"/>'),
  filtre:I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),gauche:I('<path d="m14.500 5-7 7 7 7"/>'),droite:I('<path d="m9.500 5 7 7-7 7"/>'),croix:I('<path d="M6 6l12 12M18 6 6 18"/>'),
  part:I('<path d="M12 15V4M8 7.500 12 4l4 3.500M5 12v8h14v-8"/>'),regl:I('<circle cx="12" cy="12" r="3"/><path d="M10.300 3h3.400l.5 2.600 1.900 1.100 2.500-.9 1.700 2.900-2 1.800v2.200l2 1.800-1.700 2.900-2.500-.9-1.900 1.100-.5 2.600h-3.400l-.5-2.600-1.900-1.100-2.500.9-1.700-2.900 2-1.800v-2.200l-2-1.800 1.700-2.900 2.500.9 1.900-1.100z"/>'),plus:I('<path d="M12 6v12M6 12h12"/>'),moins:I('<path d="M6 12h12"/>'),comp:I('<rect x="3.500" y="5" width="7" height="14" rx="1.500"/><rect x="13.500" y="5" width="7" height="14" rx="1.500"/>')};
const nb=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g,'\u00a0'),eur=n=>nb(n)+'\u00a0€',jour=d=>new Date(d+'T12:00').toLocaleDateString('fr-BE',{day:'numeric',month:'long'});
const age=m=>Math.max(0,Math.round((new Date().setHours(12,0,0,0)-new Date(m.enligne+'T12:00'))/864e5)),depuis=m=>{const n=age(m);return n?n+(n>1?' jours':' jour'):'aujourd’hui'};
const enVente=m=>m.enligne?`En vente depuis le ${jour(m.enligne)}${libre(m)?` (${depuis(m)})`:''}`:'';
const DISPO={AVAILABLE:'Disponible',OPTION:'Sous option',SOLD:'Vendue',RETIREE:'Annonce retirée'};
const STATUT={contacter:'À contacter',visite:'Visite prévue',visitee:'Visitée',offre:'Offre faite',ecartee:'Écartée'};
/* Deux types de biens : les maisons viennent du mail, les appartements (type « appart ») d'une recherche notée par maj.py. */
const flat=m=>m?.type==='appart',nom=m=>flat(m)?'appartement':'maison',MOTS={maison:['maison','maisons','Aucune maison'],appart:['appartement','appartements','Aucun appartement'],'':['bien','biens','Aucun bien']},genre=(m,t)=>flat(m)?t.replace(/Vendue/,'Vendu').replace(/Louée/,'Loué').replace(/Baissée/,'Baissé').replace(/rénovée/g,'rénové').replace(/Rénovée/,'Rénové').replace(/Construite/,'Construit').replace(/Prête/,'Prêt'):t;
const rang=n=>n===0?'rez-de-chaussée':n===1?'1er étage':n+'e étage';
let D={maisons:[],mail:''},page='',posListe=0,pas=0,carte=null,choix;

/* Profil d'acheteur. Tout reste dans ce navigateur (localStorage « profil »), rien ne part vers un serveur ni dans le dépôt.
   Il change les droits d'enregistrement, le budget possible, les aides et ce qui est signalé sur chaque fiche.
   Règles vérifiées le 23 décembre 2026. À revoir chaque année en janvier : les montants BAR. */
const SEGU={
  but:[['habiter','Y habiter'],['louer','Le mettre en location'],['seconde','Seconde résidence']],
  bien:[['non','Jamais eu de logement'],['ancien','J’en ai eu un, plus maintenant'],['vend','J’en ai un et je le vends'],['garde','J’en ai un et je le garde'],['part','J’ai seulement une part, l’usufruit ou la nue-propriété']],
  nb:[[1,'Seul'],[2,'À deux']],
  accord:[['non','Pas encore vu de banque'],['simu','Simulation faite'],['oui','Accord de principe']],
  t12:[[1,'Oui'],[2,'Non']],
  type:[['maison','Une maison'],['appart','Un appartement'],['tout','Les deux']],
  ch:[[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5']],
  bureau:[[1,'Une pièce en plus pour un bureau']],
  jardin:[['must','Indispensable'],['plus','Un plus'],['sans','Pas besoin']],
  voit:[['sans','Pas de voiture'],['rue','Une voiture, la rue suffit'],['place','Il me faut une place privée'],['elec','Voiture électrique, avec borne']],
  travaux:[['aucun','Aucun'],['petits','Rafraîchir'],['gros','Rénover en profondeur']],
  fum:[[0,'Non'],[1,'Oui']],fum2:[[0,'Non'],[1,'Oui']],q:[[50,'50 %'],[75,'75 %'],[100,'100 %']]};
const NUMU={age:[18,99],age2:[18,99],cont:[0,500000],elecm:[0,2000],dep:[0,9],petits:[0,9],net:[1,99999],impo:[1,999999],dettes:[0,20000],loyer:[0,20000],part:[20,50]};
function uOk(x){
  if(!x||typeof x!=='object')return null;const o={};
  for(const k in SEGU)if(SEGU[k].some(([v])=>v===x[k]))o[k]=x[k];
  for(const k in NUMU)if(Number.isFinite(x[k])&&x[k]>=NUMU[k][0]&&x[k]<=NUMU[k][1])o[k]=Math.round(x[k]);
  return Object.keys(o).length?o:null;
}
const ageMax=()=>Math.max(U?.age||0,U?.nb===2&&U.age2||0);
const habite=()=>!U?.but||U.but==='habiter';
/* Taux réduit : y habiter, et ne pas garder un autre logement en pleine propriété. Une part, l'usufruit ou la nue-propriété ne bloque pas (Flandre, Bruxelles et Wallonie). */
const reduit=()=>habite()&&U?.bien!=='garde';
const REGION={F:'Flandre',B:'Bruxelles',W:'Wallonie'},REVENTE={F:'2 ans',B:'2 ans',W:'3 ans'};
const RESTER={F:'t’y domicilier dans les 3 ans et y rester au moins 1 an',B:'t’y domicilier dans les 3 ans et y rester 5 ans',W:'t’y domicilier dans les 3 ans et y rester 3 ans'};
const tauxD=m=>region(m)==='B'?(reduit()?'':' (12,5 %)'):reduit()?' (3 %)':region(m)==='F'?' (12 %)':' (12,5 %)';
const pourquoi=()=>habite()?'tu gardes un autre logement':U.but==='louer'?'tu comptes le louer':'ce sera une seconde résidence';

/* Quotité : attentes de la Banque nationale, 90 % pour y habiter, 80 % pour louer, avec une marge limitée au-delà. */
const QUOT=()=>U?.but==='louer'?[80,90]:[90,100];
const dispoMois=()=>U?.net?Math.max(0,U.net*(U.part||33)/100-(U.dettes||0)):null;
function prixMax(g,quot){
  const f=p=>({prix:p,ins:{F:'41002',B:'21001',W:'25105'}[g],ville:'',fiche:{}}),d=dispoMois(),ok=p=>{const m=f(p);return emprunt(m)<=p*quot/100&&(d==null||mens(m)<=d)};
  let a=0,b=2e6;for(let i=0;i<40;i++){const c=(a+b)/2;ok(c)?a=c:b=c}
  const m=f(a+1000);return{p:Math.floor(a/1000)*1000,par:d!=null&&mens(m)>d?'revenu':'apport'};
}

/* Le prix possible dépend de la région : les droits d'enregistrement n'y sont pas les mêmes. */
const memoP={},possible=(g,q=QUOT()[1])=>memoP[[g,q,U?.net,U?.part,U?.dettes,U?.but,U?.bien,K.apport,K.duree,K.taux].join()]??=prixMax(g,q);
const LIEU={F:'41002',B:'21001',W:'25105'},droitsA=(g,p)=>droits({prix:p,ins:LIEU[g],ville:'',fiche:{}});
function blocRegions(l,cher){
  const q1=QUOT()[0],R=['F','B','W'].map(g=>[g,possible(g),possible(g,q1),l.filter(m=>region(m)===g).length]),z=R[0][1],y=R.filter(x=>x[2].p<x[1].p);
  return `<div class="res"><table class="rg"><thead><tr><th scope="col"><span class="lu">Région</span></th><th scope="col">Prix possible</th><th scope="col">Droits à ce prix</th><th scope="col">Biens</th></tr></thead><tbody>${R.map(([g,x,,n])=>`<tr><th scope="row">${REGION[g]}</th><td><b>${x.p>0?eur(x.p):'0 €'}</b></td><td>${eur(droitsA(g,x.p))}</td><td>${n}</td></tr>`).join('')}</tbody></table>
  <p class="det">${z.par==='revenu'?'Limité par la mensualité':U.net?'Limité par ton apport':'Calculé avec ton apport seul. Ajoute ton revenu net pour un vrai plafond'}. « Biens » : ceux du radar qui répondent à tes besoins${cher||!U.net?'':' et à ce prix'}. ${y.length?`Pour emprunter ${q1} % au plus, ce qui passe le mieux en banque : ${y.map(x=>`${eur(x[2].p)} en ${REGION[x[0]]}`).join(', ').replace('en Bruxelles','à Bruxelles')}. `:''}${cher?'Rien n’est sous ton prix possible : les biens comptés coûtent plus. ':!l.length?'Rien dans le radar ne répond à tout. Allège un besoin. ':''}Un ordre de grandeur, pas une offre de crédit.</p></div>`;
}

/* Aides, montants de 2026 (Fonds du Logement de Bruxelles : barème de 2027 dès janvier) */
const BAR={premie:{seul:[24750,43240,55020],autre:[37110,60520,78610],plus:4420},
  woon:{rev:[[48137,72197,4807],[50428,75635,5036]],prix:[[289800,14500],[318700,16000],[347700,17400]]},
  vgw:[401290,461480],swcs:{rev:81700,dep:5000,prix:[290000,391500]},fdl:TAUX=>TAUX?[76407,97245]:[73884,94034]};
/* Communes « vermeld » du Vlaams Woningfonds : liste 1, puis liste 2 */
const VWF1='Aalst Aalter Aarschot Affligem Beernem Beerse Berlaar Berlare Blankenberge Boom Boortmeerbeek Bornem Boutersem Brecht Bredene Buggenhout Damme Deinze Denderleeuw Dendermonde Eeklo Erpe-Mere Essen Evergem Gavere Gistel Gooik Grobbendonk Haacht Haaltert Hamme Hasselt Heist-op-den-Berg Herentals Herenthout Hoegaarden Holsbeek Hoogstraten Jabbeke Kampenhout Kaprijke Kasterlee Keerbergen Kortrijk Kruisem Laarne Lebbeke Lede Lichtervelde Liedekerke Lievegem Lille Lokeren Londerzeel Lubbeek Maldegem Malle Merksplas Middelkerke Niel Nijlen Ninove Olen Oostende Oosterzele Oostkamp Opwijk Oudenaarde Oudenburg Oud-Turnhout Pajottegem Pepingen Pittem Putte Puurs-Sint-Amands Rijkevorsel Roosdaal Rotselaar Sint-Gillis-Waas Sint-Lievens-Houtem Sint-Niklaas Stekene Temse Tielt Torhout Tremelo Turnhout Veurne Vorselaar Vosselaar Waasmunster Waregem Wetteren Wichelen Willebroek Wingene Wortegem-Petegem Wuustwezel Zandhoven Zedelgem Zele Zoersel Zuienkerke Zulte Zwalm'.split(' ');
const VWF2='Aartselaar Antwerpen Asse Beersel Bertem Bierbeek Boechout Bonheiden Brasschaat Brugge Destelbergen Dilbeek Drogenbos Duffel Edegem Gent Grimbergen Halle Hemiksem Herent Hoeilaart Hove Huldenberg Kalmthout Kapellen Kapelle-op-den-Bos Knokke-Heist Koksijde Kontich Kortenberg Kraainem Lennik Leuven Lier Linkebeek Lint Lochristi Machelen Mechelen Meise Merchtem Mortsel Nieuwpoort Oud-Heverlee Overijse Ranst Rumst Schelle Schilde Schoten Sint-Genesius-Rode Sint-Katelijne-Waver Sint-Martens-Latem Sint-Pieters-Leeuw Stabroek Steenokkerzeel Ternat Tervuren Vilvoorde Wemmel Wezembeek-Oppem Wijnegem Wommelgem Zaventem Zemst'.split(' ');
/* Catégorie de Mijn VerbouwPremie, de 4 (revenus les plus bas) à 1 */
function categorie(){
  const d=U.dep||0,seul=U.nb!==2&&!d,b=BAR.premie[seul?'seul':'autre'].map(x=>x+(seul?0:BAR.premie.plus*(U.nb===2?d:d-1)));
  const i=b.findIndex(x=>U.impo<=x);return i<0?1:4-i;
}
function aides(m){
  if(!U||!reduit())return[];
  const g=region(m),d=U.dep||0,seul=U.nb!==2,r=[],p=(e,k,t,u)=>r.push([e,k,t,u]),sansBien=!U.bien||U.bien==='non'||U.bien==='ancien',vend=U.bien==='vend',av=' si ton logement est vendu avant l’acte de crédit',max=(rev,prix)=>[U.impo>rev&&`revenu imposable au-dessus de ${eur(rev)}`,m.prix>prix&&`prix au-dessus de ${eur(prix)}`].filter(Boolean).join(' et ');
  if(g==='F'){
    if(emprunt(m)>=5e4)p(U.t12===2||m.prix>BAR.vgw[1]?'non':m.prix>BAR.vgw[0]||!U.t12?'voir':'ok','Assurance logement garanti',U.t12===2?'Il faut travailler depuis 12 mois sans vraie coupure':m.prix>BAR.vgw[1]?`Bien estimé au-dessus de ${eur(BAR.vgw[1])}`:`Gratuite pendant 10 ans, en cas de perte d’emploi ou d’incapacité. À demander dans l’année du crédit${m.prix>BAR.vgw[0]?`, plafond de prix selon la commune`:''}${U.t12?'':', si tu travailles depuis 12 mois'}`,'https://www.vlaamswoningfonds.be/onze-diensten/verzekering-gewaarborgd-wonen');
    if(U.impo){
      const c=commune(m),n=VWF2.includes(c)?2:VWF1.includes(c)?1:0,[a,b,x]=BAR.woon.rev[n?1:0],rev=seul&&!d?a:b+x*d,[px,py]=BAR.woon.prix[n],prix=px+py*(d+Math.min(U.petits||0,d)),non=max(rev,prix);
      p(!sansBien&&!vend||non?'non':vend?'voir':'ok','Prêt social flamand (Vlaamse woonlening)',!sansBien&&!vend?'Il ne faut avoir aucun droit sur un autre logement':non?non[0].toUpperCase()+non.slice(1):`Tu es sous les plafonds de revenu (${eur(rev)}) et de prix (${eur(prix)})${vend?','+av:''}. Taux selon ton revenu`,'https://www.vlaamswoningfonds.be/onze-diensten/vlaamse-woonlening');
      if(!['A+','A','B'].includes(m.peb)){const k=categorie();p(k>2?'ok':'voir','Prime et prêt pour rénover',k>2?`Catégorie ${k} : la prime rembourse ${k===4?50:35} % des factures dans certaines limites, et le prêt Mijn VerbouwLening va jusqu’à 60 000 € ${k===4?'sans intérêt':'à 0,5 %'}`:k===2?'Catégorie 2 : prime seulement pour une pompe à chaleur, mais prêt jusqu’à 60 000 € à 1,5 %':'Catégorie 1 : prime seulement pour une pompe à chaleur, pas de prêt','https://www.mijnverbouwpremie.be')}
    }
  }
  if(g==='W'&&U.impo){const s=BAR.swcs,x=U.impo-s.dep*d,fin=U.age?ageMax()+K.duree:0,non=[x>s.rev&&`revenus au-dessus de ${eur(s.rev)}`,m.prix>s.prix[1]&&`prix au-dessus de ${eur(s.prix[1])}`,d>2&&'le Fonds du Logement de Wallonie s’occupe des familles de 3 enfants ou plus',fin>=76&&'crédit à rembourser avant 76 ans',!sansBien&&!vend&&'il ne faut pas avoir d’autre bien'].filter(Boolean).join(', ');p(non?'non':vend||m.prix>s.prix[0]?'voir':'ok','Prêt social wallon (Accesspack)',non?non[0].toUpperCase()+non.slice(1):`Revenus sous le plafond de ${eur(s.rev)}${m.prix>s.prix[0]?`, mais au-dessus de ${eur(s.prix[0])} il faut une commune à forte pression immobilière`:''}${vend?','+av:''}`,'https://www.swcs.be/solutions/acheter')}
  if(g==='B'){
    if(U.impo){const rev=BAR.fdl(TAUX27)[seul?0:1]+5000*d,non=U.impo>rev||(!sansBien&&!vend);p(non?'non':vend?'voir':'ok','Prêt du Fonds du Logement',U.impo>rev?`Revenu imposable au-dessus de ${eur(rev)}`:non?'Il ne faut pas être propriétaire d’un autre bien':`Revenu sous le plafond de ${eur(rev)}${vend?','+av:''}`,'https://fonds.brussels/fr/credits/credit-hypothecaire')}
    if(U.travaux==='gros'&&/[C-G]/.test(m.peb||''))p('voir','Réduction de droits pour rénover','25 000 € de moins à taxer, soit 3 125 €, par classe de PEB gagnée. Au moins deux classes, dans les 5 ans','https://be.brussels/fr/impots-financement/impots-et-taxes/fiscalite-immobiliere/droits-denregistrement/abattement-sur-les-droits-de-vente');
  }
  return r;
}

/* Ce que le profil change pour une maison : [état, titre, texte], comme le contrôle rapide */
const besoinCh=()=>U?.ch?U.ch+(U.bureau?1:0):0;
function avis(m){
  if(!U)return[];
  const g=region(m),b=budget(m),q=b.l/m.prix*100,[q1,q2]=QUOT(),r=[],p=(e,k,t)=>r.push([e,k,t]),pc=x=>Math.round(x)+'\u00a0%',x=mois(m);
  p(reduit()?'ok':'non','Droits d’enregistrement',reduit()?`${eur(b.d)}, tarif réduit${U.bien==='vend'?`. Il faut vendre ton logement actuel dans les ${REVENTE[g]}`:''}. Condition : ${RESTER[g]}`:`${eur(b.d)} au taux plein, car ${pourquoi()}`);
  p(q<=q1?'ok':q<=q2?'voir':'non','Apport',b.l<=0?'Ton apport couvre tout':q<=q1?`${pc(q)} du prix à emprunter, sous les ${q1} % que les banques demandent en général`:q<=q2?`${pc(q)} du prix à emprunter. Possible${U.bien==='non'&&habite()?', surtout pour un premier achat':''}, mais pas dans toutes les banques. Avec ${eur(b.l-m.prix*q1/100)} de plus, tu passes sous ${q1}\u00a0%`:`${pc(q)} du prix à emprunter : il manque environ ${eur(b.l-m.prix*q2/100)}`);
  if(U.net){const t=(x.c+(U.dettes||0))/U.net*100,s=U.part||33;p(t<=s+.5?'ok':t<=s+7?'voir':'non','Mensualité',`${eur(x.c)} de crédit${U.dettes?` et ${eur(U.dettes)} d’autres crédits`:''}, soit ${pc(t)} de ton revenu net. Il reste ${eur(Math.max(0,U.net-(U.dettes||0)-x.t))} après chauffage, précompte${flat(m)?', charges':''}${K.assur.non?'':' et assurances'}`)}
  if(U.loyer&&habite()){const e=x.t-x.m-U.loyer;p(e<=0?'ok':'info','Face à ton loyer',Math.abs(e)<15?'À peu près le même coût par mois':`≈ ${eur(Math.abs(e))} de ${e>0?'plus':'moins'} par mois, énergie${K.assur.non?' et précompte compris':', précompte et assurances compris'}`)}
  if(U.age&&b.l>0){const f=ageMax()+K.duree;p(f>=67?'voir':'ok','Fin du crédit',`À ${f} ans${f>=67?'. Certaines banques fixent un âge limite, demande avant':''}`)}
  if(U.travaux){const o=g==='F'&&/[EF]/.test(m.peb||''),a=TRAVAUX.test(m.moins||'');p(U.travaux==='gros'?'ok':o?'non':a?(U.travaux==='aucun'?'non':'voir'):'ok','Travaux',o?`PEB ${m.peb} à amener au D dans les 6 ans`:a?'L’annonce ou le radar parle de travaux':'Pas de travaux annoncés')}
  const l=[],o=(v,t)=>l.push([v,t]),n=besoinCh();
  if(n)o(m.chambres?m.chambres>=n:null,`${n} chambre${n>1?'s':''}${U.bureau?', bureau compris':''}`);
  if(U.jardin==='must'||U.jardin==='plus')o(U.jardin==='plus'&&oui(m.jardin)!==true?undefined:oui(m.jardin),'jardin');
  if(U.voit==='place'||U.voit==='elec')o(oui(m.parking),U.voit==='elec'?'place privée pour la borne':'place privée');
  if(U.voit==='sans')o(m.gare==null?null:m.gare<=2,'gare à 2 km au plus');
  const L=v=>l.filter(z=>z[0]===v).map(z=>z[1]).join(', '),cap=(a,t)=>t?`${a} : ${t}`:'';
  if(l.some(z=>z[0]!==undefined))p(L(false)?'non':L(null)?'inc':'ok','Tes besoins',[cap('Manque',L(false)),cap('À vérifier',L(null)),cap('Présent',L(true))].filter(Boolean).join('. '));
  return r;
}
const EA={ok:['ok','Possible'],voir:['op','À vérifier'],non:['','Non']};
const lignesEt=(l,E)=>`<ul class="ctrl">${l.map(([e,k,t,u])=>`<li><span class="et ${E[e][0]}">${E[e][1]}</span><div><b>${u?`<a href="${u}" target="_blank" rel="noopener">${k}</a>`:k}</b><span>${esc(t)}</span></div></li>`).join('')}</ul>`;
const cents=n=>(n*100).toFixed(1).replace('.0','').replace('.',',')+' cents';
function contenuProfil(m){
  if(!U)return '<p>Premier achat, à deux, avec un logement à vendre ? Les droits d’enregistrement, le crédit, les assurances et les aides en dépendent.</p>';
  const a=aides(m);
  return lignesEt(avis(m),EC)+(a.length?`<h3 class="aid">Aides possibles</h3>${lignesEt(a,EA)}<p class="det">Avec les montants de 2026. Seul l’organisme décide : vérifie chez lui avant de compter dessus.</p>`:'')+(reduit()&&!U.impo?'<p class="det">Ajoute ton revenu imposable dans ton profil pour voir les prêts sociaux et les primes.</p>':'')+'<button type="button" class="b ag" data-profil>Modifier mon profil</button>';
}
const blocProfil=m=>`<section class="bloc" id="s-profil"><h2>Avec ton profil</h2><div id="f-manque"></div><div id="f-prof">${contenuProfil(m)}</div></section>`;

/* Filtres de la liste tirés du profil. « doute » garde les maisons dont l'annonce ne dit rien. */
function filtreProfil(){const f=filtreBesoins();if(!f.pos)return f;const g={...f};delete g.pos;return combien(f)||!combien(g)?f:g}
const combien=f=>avecF(f,()=>D.maisons.filter(passe).length);
function filtreBesoins(){
  const f={tri:F.tri,type:U?.type?(U.type==='tout'?undefined:U.type):F.type,doute:true},n=besoinCh();if(n>1)f.ch=Math.min(4,n);if(U?.jardin==='must')f.jardin=true;if(/place|elec/.test(U?.voit||''))f.parking=true;if(U?.voit==='sans')f.gare=2;if(U?.travaux==='aucun')f.bon=true;
  if(U?.net)f.pos=true;
  return f;
}
const avecF=(f,g)=>{const a=F;F=f;const r=g();F=a;return r};

/* Me présenter dans le message à l'agence, seulement si on le demande */
const presente=fr=>[habite()&&(U.bien==='non'?(fr?'Je cherche mon premier logement, pour y habiter.':'Ik zoek mijn eerste woning, om er zelf te wonen.'):(fr?'Je cherche un logement pour y habiter.':'Ik zoek een woning om er zelf te wonen.')),U.accord==='oui'?(fr?'J’ai un accord de principe de ma banque.':'Ik heb een principeakkoord van mijn bank.'):U.accord==='simu'&&(fr?'Ma simulation de crédit est faite.':'Mijn kredietsimulatie is klaar.')].filter(Boolean).join(' ');

/* Les cases du profil, les mêmes dans la fenêtre « Mon profil » et sur une fiche */
const segU=(k,t,aide)=>`<div role="group" aria-label="${t}"><p class="fg">${t} <em class="rf" data-r="${k}" hidden>À remplir</em><em class="fait" data-ok="${k}" hidden>Enregistré</em></p>${aide?`<p class="det" style="margin-top:0">${aide}</p>`:''}<div class="seg">${SEGU[k].map(([v,n])=>`<button type="button" class="puce" data-u="${k}" data-v="${v}" aria-pressed="${U?.[k]===v}">${n}</button>`).join('')}</div></div>`;
const numU=(k,t,un,aide)=>`<label class="ch">${t} <em class="rf" data-r="${k}" hidden>À remplir</em><em class="fait" data-ok="${k}" hidden>Enregistré</em><span class="un"><input type="text" inputmode="decimal" enterkeyhint="done" maxlength="12" data-n="${k}" value="${U?.[k]??''}" autocomplete="off"><i>${un}</i></span>${aide?`<small>${aide}</small>`:''}<small class="faux" data-faux="${k}" role="alert"></small></label>`;
/* « 20.000 », « 1 500 » et « 55,30 » : un ou deux chiffres après le dernier signe sont des centimes, trois sont des milliers. */
const nombreU=t=>{const m=t.replace(/[\s\u202f\u00a0€]/g,'').match(/^(\d[\d.,]*?)(?:[.,](\d{0,2}))?$/);return m?Math.round(+(m[1].replace(/[.,]/g,'')+'.'+(m[2]||0))):NaN};
/* maj(fini) : fini est faux pendant la frappe */
function lieU(d,maj){
  for(const b of d.querySelectorAll('[data-u]'))b.onclick=()=>{const k=b.dataset.u,v=SEGU[k].find(([x])=>String(x)===b.dataset.v)[0],n={...U};if(n[k]===v)delete n[k];else n[k]=v;U=uOk(n);for(const o of d.querySelectorAll(`[data-u="${k}"]`))o.setAttribute('aria-pressed',String(U?.[k]??'')===o.dataset.v);maj(true)};
  for(const i of d.querySelectorAll('[data-n]')){
    const k=i.dataset.n,[mi,ma]=NUMU[k],lis=()=>{const t=i.value.trim(),x=nombreU(t),n={...U},ok=t===''||x>=mi&&x<=ma;if(t===''||!ok)delete n[k];else n[k]=x;U=uOk(n);return ok},faux=x=>{i.setAttribute('aria-invalid',x);d.querySelector(`[data-faux="${k}"]`).textContent=x?`Écris un nombre entre ${mi.toLocaleString('fr-BE')} et ${ma.toLocaleString('fr-BE')}.`:''};
    i.oninput=()=>{if(lis())faux(false);maj(false)};
    i.onchange=()=>{const ok=lis();faux(!ok);if(ok&&i.value.trim())i.value=U[k];maj(true)};
    i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();i.blur()}};
  }
}
/* Ce dont les calculs ont besoin, du plus utile au moins utile : [clé, nom court, case, à deux seulement] */
const A2=()=>U?.nb===2,INFOS=[
  ['nb','seul ou à deux',()=>segU('nb','Tu achètes…')],['age','ton âge',()=>numU('age','Ton âge','ans','Prix du solde restant dû, fin du crédit')],['age2','l’âge de l’autre',()=>numU('age2','Âge de l’autre personne','ans'),1],
  ['net','ton revenu net',()=>numU('net','Revenu net par mois','€','Du ménage, pour savoir si la mensualité passe')],['bien','si tu as un logement',()=>segU('bien','As-tu déjà un logement ?','Change les droits d’enregistrement et les aides.')],
  ['fum','si tu fumes',()=>segU('fum','Tu fumes ?','Change le prix du solde restant dû.')],['fum2','si l’autre fume',()=>segU('fum2','L’autre personne fume ?'),1],['q','la part assurée',()=>segU('q','Part du crédit assurée par personne','À 50 %, celui qui reste paie encore la moitié. À 100 %, plus rien.'),1],
  ['dettes','tes autres crédits',()=>numU('dettes','Autres crédits par mois','€','0 si tu n’en as pas')],['cont','la valeur de tes meubles',()=>numU('cont','Valeur de tes meubles et affaires','€','Pour l’assurance habitation')],
  ['elecm','ta facture d’électricité',()=>numU('elecm','Électricité du ménage par mois','€','Ta facture actuelle, sans chauffage électrique')],['dep','les personnes à charge',()=>numU('dep','Personnes à charge','','0 si tu n’en as pas')],
  ['but','pour quoi faire',()=>segU('but','Pour quoi faire ?')],['impo','ton revenu imposable',()=>numU('impo','Revenu imposable par an','€','Sur ton avertissement-extrait de rôle, pour les prêts sociaux et les primes')],['t12','si tu travailles depuis 12 mois',()=>segU('t12','Tu travailles sans coupure depuis 12 mois ?')]];
const infos=()=>INFOS.filter(x=>!x[3]||A2()),manque=()=>infos().filter(([k])=>U?.[k]==null);
const jaugeU=()=>{const t=infos().length,n=t-manque().length;return `<div class="jg" role="img" aria-label="${n} infos sur ${t}"><i style="width:${n/t*100}%"></i></div>`};
/* Une case remplie reste en place avec « Enregistré » : rien ne bouge sous le doigt. La suite vient sur demande. */
function etatMq(b,v){
  const r=v.filter(([k])=>U?.[k]==null).length,s=manque().length,h=b.querySelector('h3'),z=b.querySelector('.suite');
  for(const [k] of v)b.querySelector(`[data-ok="${k}"]`).hidden=U?.[k]==null;
  h.textContent=r?r<v.length?`Encore ${r} à compléter`:`À compléter${s>v.length?`, d’abord ${r} sur ${s}`:''}`:s?'Enregistré':'Ton profil est complet';
  z.hidden=!!r||!s;z.textContent=s===1?'Voir la dernière info':`Voir les ${s} suivantes`;b.classList.toggle('plein',!r);
}
const SUITE='<button type="button" class="b plein suite" hidden></button>';
/* Ce que tes réponses changent, sur le bien le mieux noté de la sélection */
function exempleU(l){
  const m=[...l].sort((a,b)=>b.score-a.score)[0];if(!m)return '';const x=mois(m),n=aides(m).length;
  return `<div class="res exu"><h3>Ce que ça donne par mois</h3><p class="det">Exemple : ${nom(m)} à ${esc(m.ville)}, ${eur(m.prix)}, ${flat(m)?'le':'la'} mieux not${flat(m)?'é':'ée'} de ta sélection.</p><dl>${[['Crédit',x.c],['Assurances',x.a],['Chauffage',x.e],['Électricité',x.m,U?.elecm==null?'à remplir':eur(0)],['Précompte immobilier',x.p],['Charges',x.ch,'']].filter(z=>z[1]||z[2]).map(z=>`<div><dt>${z[0]}</dt><dd>${z[1]?eur(z[1]):z[2]}</dd></div>`).join('')}<div class="tot"><dt>Total</dt><dd>${eur(x.t)}</dd></div></dl><p class="det">${U?.impo?n?`${n===1?'Une aide possible':n+' aides possibles'} à voir sur sa fiche.`:'Aucune aide trouvée pour ce bien.':'Ajoute ton revenu imposable pour voir les prêts sociaux et les primes.'}</p></div>`;
}
/* Sur une fiche : les cases qui manquent, quatre à la fois */
function blocManque(apres){
  const b=$('f-manque'),l=manque(),t=infos().length;if(!b)return;
  if(!l.length){b.innerHTML='<p class="det" style="margin:0 0 6px">Calculé avec ton profil complet.</p>';return}
  const v=l.slice(0,4);b.innerHTML=`<div class="mq"><h3 tabindex="-1"></h3><div data-jg>${jaugeU()}</div><p class="det" style="margin-top:8px">En attendant, le site prend des valeurs courantes. ${C.ok?'Gardé dans ton compte, pas partagé.':'Tout reste sur cet appareil.'}</p>${v.map(x=>x[2]()).join('')}${SUITE}${l.length>4?`<p class="det">Ensuite : ${l.slice(4,7).map(x=>x[1]).join(', ')}${l.length>7?'…':''}</p>`:''}<button type="button" class="lien" data-profil>Tout mon profil</button></div>`;
  etatMq(b,v);lieU(b,()=>{ecrit('profil',U);apres();etatMq(b,v);b.querySelector('[data-jg]').innerHTML=jaugeU()});
  b.querySelector('.suite').onclick=()=>{blocManque(apres);b.querySelector('h3')?.focus({preventScroll:true});b.scrollIntoView({block:'start'})};
}

function profil(){
  /* Ce qui manque passe en haut, quatre cases à la fois ; le reste garde sa place, marqué « À remplir ». */
  const d=$('d-profil'),haut=manque().slice(0,4),la=k=>haut.some(x=>x[0]===k),seg=(k,...a)=>la(k)?'':segU(k,...a),num=(k,...a)=>la(k)?'':numU(k,...a);
  d.innerHTML=`<div class="fh"><h2>Mon profil</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>
  <p class="sous">Tout est facultatif, et ${C.ok?'les autres utilisateurs ne le voient pas':'tout reste sur cet appareil'}. À deux, réponds pour vous deux.</p>
  <div id="u-jg"></div>${haut.length?`<div class="mq" id="u-mq"><h3 tabindex="-1"></h3>${haut.map(x=>x[2]()).join('')}${SUITE}</div>`:''}<div id="u-res" aria-live="polite"></div>
  <h3>Ton achat</h3>
  ${seg('but','Pour quoi faire ?')}
  ${seg('bien','As-tu déjà un logement ?','En Belgique ou à l’étranger.')}
  ${seg('nb','Tu achètes…')}<p class="det" id="u-duo"></p>
  <h3>Ton ménage</h3>
  <div class="deux">${num('age','Ton âge','ans')}<div class="u-d2">${num('age2','Âge de l’autre','ans')}</div></div>
  ${num('dep','Personnes à charge','')}
  <div id="u-petits">${num('petits','Dont enfants de moins de 6 ans','')}</div>
  <h3>Tes revenus</h3>
  <div class="deux">${num('net','Revenu net par mois','€','Du ménage')}${num('dettes','Autres crédits par mois','€','Voiture, prêt perso…')}</div>
  <div class="deux">${num('impo','Revenu imposable par an','€','Sur ton dernier avertissement-extrait de rôle')}${num('loyer','Loyer actuel par mois','€','Charges comprises')}</div>
  ${seg('t12','Tu travailles sans coupure depuis 12 mois ?')}
  <h3>Ton financement</h3>
  <label class="cur"><span>Apport<b id="u-ap"></b></span><input type="range" data-kr="apport" min="0" max="200000" step="5000" value="${+K.apport}"></label>
  <label class="cur"><span>Durée du crédit<b id="u-du"></b></span><input type="range" data-kr="duree" min="10" max="30" step="5" value="${+K.duree}"></label>
  <label class="cur"><span>Taux fixe<b id="u-ta"></b></span><input type="range" data-kr="taux" min="2" max="7" step="0.05" value="${+K.taux}"></label>
  <label class="cur"><span>Part du revenu pour les crédits<b id="u-pa"></b></span><input type="range" id="u-part" min="20" max="50" step="1" value="${U?.part||33}"></label><p class="det">Un tiers est un repère courant. Chaque banque a ses règles.</p>
  ${seg('accord','Où en es-tu avec la banque ?')}
  <h3 id="u-as">Tes assurances</h3>
  ${seg('fum','Tu fumes ?','La vape compte souvent comme du tabac, demande à l’assureur.')}
  <div class="u-d2">${seg('fum2','L’autre personne fume ?')}${seg('q','Part du crédit assurée par personne','À 50 %, celui qui reste paie encore la moitié du crédit. À 100 %, il ne paie plus rien.')}</div>
  ${num('cont','Valeur de tes meubles et affaires','€','Meubles, vêtements, appareils, vélo')}
  <p class="fg">Ajouter au calcul</p><div class="seg"><button type="button" class="puce" data-ab="rc">RC familiale</button><button type="button" class="puce" data-ab="pj">Protection juridique</button><button type="button" class="puce" data-ab="vol">Demander le prix du vol</button></div><p class="det">Laisse la RC familiale éteinte si tu en as déjà une. Le vol n’a pas de prix public : il est seulement ajouté à ta demande de devis.</p>
  <p class="fg">Coût par mois</p><div class="seg"><button type="button" class="puce" data-ab="non">Compter les assurances</button></div>
  <h3>Ton énergie</h3>
  ${num('elecm','Électricité du ménage par mois','€','Ta facture actuelle, sans chauffage électrique. Ajoutée au coût par mois')}
  <label class="cur"><span>Prix du gaz, par kWh<b id="u-ga"></b></span><input type="range" data-kr="gaz" min="0.05" max="0.25" step="0.005" value="${+K.gaz}"></label>
  <label class="cur"><span>Prix de l’électricité, par kWh<b id="u-el"></b></span><input type="range" data-kr="elec" min="0.15" max="0.60" step="0.01" value="${+K.elec}"></label><p class="det">Sur ta facture : le total payé divisé par les kWh.</p>
  <h3>Ton futur logement</h3>
  ${seg('type','Que cherches-tu ?')}
  ${seg('ch','Chambres, au minimum')}<div class="seg" style="margin-top:8px"><button type="button" class="puce" data-u="bureau" data-v="1">${SEGU.bureau[0][1]}</button></div>
  ${seg('jardin','Jardin')}
  ${seg('voit','Voiture')}
  ${seg('travaux','Travaux que tu acceptes')}
  <div class="act"><button type="button" class="b" id="u-raz">Effacer mon profil</button></div>
  <div class="fa"><button type="button" class="b" id="u-filtre"></button><button type="button" class="b plein" data-ferme>Terminé</button></div>`;
  const maj=()=>{
    ecrit('profil',U);change=true;
    for(const b of d.querySelectorAll('[data-u]'))b.setAttribute('aria-pressed',String(U?.[b.dataset.u]??'')===b.dataset.v);
    for(const e of d.querySelectorAll('.u-d2'))e.hidden=!A2();for(const b of d.querySelectorAll('[data-ab]'))b.setAttribute('aria-pressed',b.dataset.ab==='non'?!K.assur.non:!!K.assur[b.dataset.ab]);
    $('u-ga').textContent=cents(K.gaz);$('u-el').textContent=cents(K.elec);$('u-petits').hidden=!U?.dep;$('u-ap').textContent=eur(K.apport);$('u-du').textContent=K.duree+' ans';$('u-ta').textContent=K.taux.toFixed(2).replace('.',',')+' %';$('u-pa').textContent=(U?.part||33)+' %';
    $('u-duo').textContent=U?.nb===2&&(U.bien==='garde'||U.bien==='vend')?'Si un seul de vous deux a ce logement, demande au notaire : la règle peut se calculer par personne.':'';
    const fp=filtreProfil(),nf=combien(fp),cher=filtreBesoins().pos&&!fp.pos,trouves=avecF(fp,()=>D.maisons.filter(passe));
    $('u-res').innerHTML=U?blocRegions(trouves,cher)+exempleU(trouves):'';
    const l=manque(),t=infos().length;$('u-jg').innerHTML=`<p><b>${t-l.length} info${t-l.length>1?'s':''} sur ${t}</b> utiles aux calculs</p>${jaugeU()}`;
    for(const e of d.querySelectorAll('.rf'))e.hidden=!l.some(x=>x[0]===e.dataset.r)||haut.some(x=>x[0]===e.dataset.r);
    if(haut.length)etatMq($('u-mq'),haut);
    $('u-filtre').textContent=`Filtrer (${nf})`;$('u-filtre').hidden=!U||!nf;$('u-raz').parentNode.hidden=!U;
  };
  lieU(d,maj);if(haut.length)$('u-mq').querySelector('.suite').onclick=()=>{profil();d.scrollTop=0;d.querySelector('#u-mq h3')?.focus({preventScroll:true})};
  for(const b of d.querySelectorAll('[data-ab]'))b.onclick=()=>{const k=b.dataset.ab;if(K.assur[k])delete K.assur[k];else K.assur[k]=1;ecrit('credit',K);maj()};
  for(const i of d.querySelectorAll('[data-kr]'))i.oninput=()=>{K[i.dataset.kr]=+i.value;ecrit('credit',K);maj()};
  $('u-part').oninput=e=>{U=uOk({...U,part:+e.target.value});maj()};
  $('u-raz').onclick=()=>{const a=U;U=null;maj();profil();mot('Profil effacé','Annuler',()=>{U=a;ecrit('profil',U);if(d.open)profil();else rend()})};
  $('u-filtre').onclick=()=>{F=filtreProfil();ecrit('filtres',F);ferme();setTimeout(()=>{if(page!=='liste')location.hash='';mot('Liste réglée sur ton profil')},80)};
  const c=change;maj();change=c;
}

/* Assurances, réglages privés gardés avec le crédit : fum fumeurs, q part assurée chacun, cont contenu, non = ne pas compter dans le coût par mois, dv devis reçus par bien */
const DVT={inc:'Habitation',srd:'Solde restant dû, par an',sru:'Solde restant dû, en une fois'};
function aOk(x){
  const o={dv:{}};if(!x||typeof x!=='object')return o;const n=(k,a,b)=>{if(Number.isFinite(x[k])&&x[k]>=a&&x[k]<=b)o[k]=Math.round(x[k])};
  n('age',18,99);n('age2',18,99);n('nb',1,2);n('fum',0,2);n('cont',0,500000);if([50,75,100].includes(x.q))o.q=x.q;for(const k of['rc','pj','vol','non'])if(x[k])o[k]=1;
  for(const [id,l] of Object.entries(x.dv||{}).slice(0,60)){if(!/^[0-9a-f-]{36}$/.test(id)||!Array.isArray(l))continue;const d=l.filter(z=>z&&DVT[z.t]&&Number.isFinite(z.p)&&z.p>0&&z.p<1e5).slice(0,12).map(z=>({t:z.t,n:String(z.n||'').slice(0,40),p:Math.round(z.p),...(Number.isFinite(z.f)&&z.f>=0?{f:Math.round(z.f)}:{}),...(z.c?{c:1}:{})}));if(d.length)o.dv[id]=d}
  return o;
}

/* Tout ce qui est personnel (favoris, notes, crédit, lieu de travail) est gardé dans ce navigateur et, seulement avec un compte, dans la base (nuage.js). Rien de cela n'est dans le dépôt. */
let nuage=null,C={};const SYNC=['suivi','profil','credit','travail','poids','recherches','agences','nom','langue','comparer'];
const lit=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},ecrit=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));if(SYNC.includes(k))nuage?.change();return true}catch{return false}};
let W=lit('travail',null),V=lit('voiture',{}),T=lit('transport',{}),S=lit('suivi',{}),F=lit('filtres',{}),C0=lit('comparer',[]),K={apport:30000,duree:25,taux:4.5,gaz:.12,elec:.34,...lit('credit',{})},R0=lit('repere',{}),P=lit('poids',null),E=lit('recherches',[]),G=lit('terrain',{}),A=lit('agences',{}),U=uOk(lit('profil',null)),VU=lit('vus',{}),DENSE=lit('dense',false),TARD=lit('tard',{});
K.assur=aOk(K.assur);
/* Âge, tabac… étaient gardés un moment avec les devis : ils vont dans le profil. */
function versU(){const a=K.assur,n={...U};let c=0;if(a.fum>1)a.fum2=a.fum=1;for(const k of['nb','age','age2','fum','fum2','q','cont'])if(a[k]!=null){if(n[k]==null){n[k]=a[k];c=1}delete a[k]}if(c){U=uOk(n);ecrit('profil',U)}}
versU();
choix=Array.isArray(C0)?C0.slice(0,3):[];
const moi=id=>S[id]||{};
/* La prochaine chose à faire pour un bien suivi : [texte, bouton, action] */
function etape(m){
  const s=moi(m.id),j=s.ct?Math.floor((Date.now()-new Date(s.ct))/864e5):0,q=questions(m).filter(([k])=>!(s.q||[]).includes(k)).length;
  if(!libre(m)||s.st==='ecartee')return null;
  if(s.st==='offre')return ['suivre la réponse à ton offre','Contacter','ecrire'];
  if(s.st==='visitee')return s.vis?['faire une offre, ou écarter ce bien','Voir le repère d’offre','offre']:['noter tes impressions de la visite','Noter la visite','visite'];
  if(s.st==='visite')return !s.visite?['fixer la date de la visite','Contacter','ecrire']:+new Date(s.visite)<Date.now()?['noter tes impressions de la visite','Noter la visite','visite']:['préparer la visite','Ouvrir le mode visite','visite'];
  if(s.ct)return j>=3?[`relancer l’agence, message préparé il y a ${j} jours`,'Relancer','ecrire']:['attendre la réponse de l’agence, puis fixer une visite','Écrire encore','ecrire'];
  return [q?`écrire à l’agence, ${q} question${q>1?'s':''} à poser`:'écrire à l’agence pour une visite','Préparer le message','ecrire'];
}
/* s.v garde ce qu'on sait du bien : ville et prix, b pour un bien ajouté à la main (ajout.js), of pour l'offre faite. */
const rempli=s=>Object.keys(s).some(k=>k!=='v')||!!(s.v?.b||s.v?.of);
const actif=s=>!!s&&!!(s.fav||s.st||s.note||s.vis||s.ct||s.avis||s.v?.b),repere=m=>({p:m.prix,d:m.dispo||'AVAILABLE'});
function note(id,x,m){
  const s={...moi(id),...x};if(m)s.v={...s.v,ville:m.ville,prix:m.prix};
  for(const k in s)if(s[k]===''||s[k]==null||s[k]===false||(Array.isArray(s[k])&&!s[k].length))delete s[k];
  if(rempli(s))S[id]=s;else delete S[id];
  if(!actif(S[id]))delete R0[id];else if(m&&!R0[id])R0[id]=repere(m);ecrit('repere',R0);
  if(!ecrit('suivi',S))mot('Ce navigateur refuse d’enregistrer. Ton suivi sera perdu à la fermeture.');nav();
}
/* Les biens ajoutés à la main rejoignent ceux du radar : liste, carte, fiche et comparateur les traitent pareil. */
const insDe=b=>D.radar.find(m=>m.ins&&plat(m.ville)===plat(b.vi))?.ins;
function mesBiens(){if(!D.radar)return;const r=new Set(D.radar.map(m=>m.id)),l=[];for(const [id,s] of Object.entries(S)){const b=!r.has(id)&&AJOUT.ok(s.v?.b);if(b)l.push(AJOUT.bien(id,b,insDe(b),nb))}D.maisons=l.length||D.maisons!==D.radar?[...D.radar,...l]:D.radar}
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
  if(l.length===90&&l.every(m=>V[m.id]))return voitures();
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

/* Frais d'achat. Sans profil : un seul logement, habité soi-même (les autres cas sont dans reduit()). Barèmes Jbis (vente) et Gbis (crédit) des notaires, montants fixes du simulateur notaire.be de 2026.
   Flandre : 2 % si le compromis est signé avant 2027, 3 % ensuite. */
const TR=[7500,10000,12500,15495,18595,186005,1e12],JBIS=[2.5,2.5,2,1.5,.5,.485,.3],GBIS=[1.368,1.094,.73,.547,.365,.182,.036];
const bareme=(v,t)=>{let s=0;TR.forEach((w,i)=>{const x=Math.min(v,w);s+=x*t[i]/100;v-=x});return s};
const region=m=>/^21/.test(m.ins||'')?'B':/^(25|5|6|8|9)/.test(m.ins||'')?'W':'F';
/* Villes centrales et périphérie flamande de Bruxelles présentes dans la zone : réduction jusqu'à 240 000 € au lieu de 220 000 € */
const KERN=['Aalst','Dendermonde','Asse','Beersel','Dilbeek','Drogenbos','Grimbergen','Linkebeek','Machelen','Meise','Merchtem','Sint-Genesius-Rode','Sint-Pieters-Leeuw','Vilvoorde','Wemmel','Zaventem'];
const TAUX27=Date.now()>=+new Date('2027-01-01T00:00');
/* Un garage ou une place vendus d'office en plus font partie du prix à payer. */
const prixT=m=>m.prix+(m.parking?.oblige&&m.parking.eur||0);
function droits(m,avant){const p=prixT(m),g=region(m);if(!reduit())return p*(g==='F'?.12:.125);if(g==='B')return Math.max(0,p*.125-(p<=600000?25000:0));if(g==='W')return p*.03;return avant?Math.max(0,p*.02-(p<=(KERN.includes(commune(m))?240000:220000)?1867:0)):p*.03}
const notaire=m=>1.21*(bareme(prixT(m),JBIS)+257+855+309+100)+385,credit=l=>l>0?l*1.1*.013+370+1.21*(bareme(l,GBIS)+627+55+100):0;
function budget(m,avant){const d=droits(m,avant),n=notaire(m);let l=0;for(let i=0;i<6;i++)l=Math.max(0,prixT(m)+d+n+credit(l)-K.apport);return{d,n,c:credit(l),l,t:prixT(m)+d+n+credit(l)}}
const emprunt=m=>budget(m).l;
const mens=m=>{const c=emprunt(m),t=K.taux/1200,n=K.duree*12;return t?c*t/(1-(1+t)**-n):c/n};

/* Score d'inondation flamand : le plus mauvais des scores connus (parcelle, bâtiment, Imino ou fiche). */
const INO={A:'aucune inondation modélisée',B:'faible risque avec le climat de 2050',C:'faible risque dès aujourd’hui',D:'risque moyen dès aujourd’hui'};
const PIRE=(...l)=>l.filter(v=>/^[A-D]$/.test(v||'')).sort().pop()||'';
/* Le score de l'annonce d'abord, sinon celui lu sur la carte officielle (terrain.js) */
function scores(m){const t=[m.fiche?.Inondation,m.moins,m.plus,m.resume].join(' '),x=/P ?([A-D]) ?\/ ?G ?([A-D])/.exec(t)||/P\/G ([A-D])\b/.exec(t),p=PIRE(m.inond?.p,x?.[1]),g=PIRE(m.inond?.g,x?.[2]||x?.[1]),c=G[m.id];return p||g?{p,g,src:'annonce'}:c&&(c.p||c.g)?{p:c.p,g:c.g,src:'carte'}:null}
const inond=m=>{const x=scores(m);return x?PIRE(x.p,x.g):''};
const loue=m=>!!m.dits?.includes('Louée actuellement')||/louée? actuellement|actuellement louée?|maison louée/i.test([m.moins,m.fiche?.['Disponibilité']].join(' '));
const mediane=l=>{l=l.filter(x=>x!=null&&!isNaN(x)).sort((a,b)=>a-b);const n=l.length;return n?(n%2?l[(n-1)/2]:(l[n/2-1]+l[n/2])/2):null};

/* Coût par mois. L'énergie part du PEB : kWh/m² de l'annonce, sinon le milieu de la classe flamande.
   La consommation réelle est en général plus basse que le calcul du PEB, d'où REEL. L'électricité y compte 2,5 fois. */
const REEL=.7,CLASSE={'A+':30,A:80,B:150,C:250,D:350,E:450,F:550};
const chaufElec=m=>{const c=m.fiche?.Chauffage||'';return /accumulat|électri|pompe à chaleur/i.test(c)&&!/gaz|mazout|pellet|boiler/i.test(c)};
const energie=m=>{const k=m.kwh||CLASSE[m.peb];if(!k||!m.surface)return null;const q=k*m.surface*REEL;return (chaufElec(m)?q/2.5*K.elec:q*K.gaz)/12};
/* Charges communes d'un appartement : celles de l'annonce, sinon la médiane au m² des immeubles de même taille (D.ref, calculé par maj.py). */
const charges=m=>flat(m)?m.charges??((D.ref?.[m.imm?.t||'autre']||0)*(m.surface||100)||mediane(D.maisons.map(x=>x.charges))||0):0;
const IMM={petit:'Petit immeuble',moyen:'Immeuble moyen',grand:'Grand immeuble'},imm=(m,c)=>{const i=m.imm;return i?IMM[i.t]+(c&&(i.e||i.n)?` (${[i.e&&i.e+' étages',i.n&&i.n+' logements'].filter(Boolean).join(', ')})`:''):''};
const mois=m=>{const c=mens(m),p=prec(m),pe=(p??mediane(D.maisons.map(prec))??0)/12,e=energie(m),ch=charges(m);const a=K.assur.non?0:assurM(m).an/12,me=U?.elecm||0;return{c,p:pe,estime:p==null,e,ch,a,m:me,t:c+pe+(e||0)+ch+a+me}};

/* Assurances : ce que l'annonce dit, mis en mots simples pour assur.js */
function faitsA(m){
  const f=m.fiche||{},e=m.eq||{},d=t=>!!m.dits?.includes(t),ch=f.Chauffage||'',an=y=>y>=1700&&y<=new Date().getFullYear()+2?+y:0,A=flat(m),el=elec(m);
  return{app:A,reg:region(m),but:U?.but||'habiter',m2:m.surface||0,fac:e.facades||0,annee:an(e.annee)||(/^\d{4}$/.test(f['Année']||'')?an(f['Année']):0),renove:an(e.renove)||an(/rénov\S* en (\d{4})/i.exec(f['Année']||'')?.[1]),
    elec:/(non|pas) conforme/i.test(el)?'non':/conforme/i.test(el)?'ok':'',chauf:/mazout/i.test(ch)?'mazout':/gaz/i.test(ch)?'gaz':d('Pompe à chaleur')||/pompe à chaleur/i.test(ch)?'pac':/électri|accumulat/i.test(ch)?'elec':d('Chaudière à condensation')?'gaz':'',poele:/poêle|insert|pellet|feu ouvert|cheminée|\bbois\b/i.test(ch),
    toit:d('Toit rénové')||(/neuve|rénov|renouvel|refaite|vernieuwd/i.test(f.Toiture||'')&&!/annexe/i.test(f.Toiture))?'neuf':'',ino:inond(m),etat:d('À rafraîchir ou rénover')||(!A&&TRAVAUX.test(m.moins||''))?'renover':d('Entièrement rénovée')?'renovee':'',loue:loue(m),
    ver:d('Véranda'),sol:!!e.solaire||d('Panneaux solaires')||/panneaux solaires/i.test(f.Toiture||''),pac:d('Pompe à chaleur')||/pompe à chaleur/i.test(ch),borne:d('Borne de recharge'),cave:!!e.cave,prot:!!e.protege,alarme:d('Alarme'),grand:m.imm?.t==='grand',cop:!!m.cop,etage:m.etage,adr:m.adresse||m.ville};
}
const optA=()=>({...K.assur,age:U?.age,age2:U?.age2,nb:U?.nb||1,fum:U?.fum,fum2:U?.fum2,q:U?.q,cont:U?.cont,dep:U?.dep||0,duree:K.duree,taux:K.taux});
const parAn=z=>z.t==='sru'?z.p/K.duree:z.p,groupe=z=>z.t==='inc'?'inc':'srd',devis=id=>K.assur.dv[id]||[];
const retenus=id=>Object.fromEntries(devis(id).filter(z=>z.c).map(z=>[groupe(z),Math.round(parAn(z))]));
const assurM=m=>ASSUR.cout(faitsA(m),optA(),emprunt(m),retenus(m.id)),nivA=m=>ASSUR.niveau(faitsA(m)),fourch=c=>Math.round(c.b)===Math.round(c.h)?eur(c.b):`${eur(c.b).replace(/\s?€/,'')} à ${eur(c.h)}`;

/* Repère pour une offre : des règles simples et visibles, en % du prix demandé. */
function offre(m){
  if(!libre(m)||/prix de départ|offres? à partir/i.test([m.plus,m.moins,m.resume].join(' ')))return null;
  const x=m2(m),j=m.enligne?age(m):null,b=baisse(m),i=inond(m),f=m.fiche||{},r=[];let s=0;const plus=(v,t)=>{s+=v;r.push(t)};
  if(x&&x.p>5)plus(Math.min(8,x.p*.4),`${String(x.p).replace('.',',')} % au-dessus de la médiane au m²`);
  if(j>=90)plus(5,`en vente depuis ${j} jours`);else if(j>=60)plus(4,`en vente depuis ${j} jours`);else if(j>=30)plus(2,`en vente depuis ${j} jours`);
  if(b)plus(1,`prix déjà baissé de ${eur(b)}`);
  if(/^[EF]$/.test(m.peb))plus(5,'PEB '+m.peb+', gros travaux d’énergie');else if(m.peb==='D')plus(2,'PEB D, isolation à améliorer');
  if(/(non|pas) conforme/i.test(elec(m)))plus(2,'électricité à remettre en ordre');
  if(m.cop)plus(4,'travaux de copropriété cités dans l’annonce');
  if(chaufElec(m)&&/accumulat/i.test(f.Chauffage))plus(2,'chauffage électrique à accumulateurs');
  if(/rénover|rafraîch|refaire/i.test(m.moins||''))plus(3,'travaux annoncés');
  if(i==='D')plus(5,'score d’inondation D');else if(i==='C')plus(2,'score d’inondation C');
  let bas=2+s,haut=s*.4;const non=[];
  if(x&&x.p<-15){bas/=2;haut/=2;non.push(`déjà ${String(Math.abs(x.p)).replace('.',',')} % sous la médiane au m²`)}
  if(j!=null&&j<7){bas=Math.min(bas,4);haut=Math.min(haut,1);non.push('annonce toute récente')}
  bas=Math.min(bas,15);haut=Math.min(haut,bas-1);const a=v=>Math.round(m.prix*(1-v/100)/1000)*1000;
  return{bas:a(bas),haut:a(Math.max(0,haut)),r,non};
}

/* Ma note : chaque critère va de 0 à 1 entre le moins bon et le meilleur bien disponible, puis les poids choisis font la moyenne. */
const CRIT=[['prix','Prix bas'],['m2','Bon prix au m²'],['mois','Faible coût par mois'],['route','Trajet court'],['peb','Bon PEB'],['surf','Grande surface'],['jardin','Jardin ou terrasse'],['park','Parking'],['sec','Pas de risque d’inondation'],['gare','Gare proche']];
const POIDS0={prix:3,m2:2,mois:3,route:3,peb:2,surf:2,jardin:2,park:1,sec:3,gare:1};
const VAL={prix:m=>-m.prix,m2:m=>m.surface?-m.prix/m.surface:null,mois:m=>-mois(m).t,route:m=>auto(m)?-auto(m).s:null,peb:m=>PEB.includes(m.peb)?-PEB.indexOf(m.peb):null,surf:m=>m.surface||null,jardin:m=>m.jardin?.ok?1:m.terrasse?.ok?(m.terrasse.t==='balcon'?.5:.7):m.jardin?(flat(m)?.1:.3):null,park:m=>m.parking?(m.parking.ok?1:/supplément/.test(m.parking.t)?.6:.2):null,sec:m=>({A:1,B:.8,C:.3,D:0})[inond(m)]??null,gare:m=>m.gare!=null?-m.gare:null};
let bornes={};
function etalonne(){const l=D.maisons.filter(libre);for(const [k] of CRIT){const v=l.map(VAL[k]).filter(x=>x!=null).sort((a,b)=>a-b);bornes[k]=/jardin|park|sec/.test(k)?[0,1]:[v[Math.floor(v.length*.05)],v[Math.ceil(v.length*.95)-1]]}}
function partsNote(m){const p=P||POIDS0;let t=0;const l=CRIT.map(([k,nom])=>{const v=VAL[k](m),[a,b]=bornes[k]||[],o={k,nom,v,a,b};if(!+p[k])o.non='zero';else if(v==null||a==null)o.non='info';else if(a===b)o.non='egal';else{o.f=Math.max(0,Math.min(1,(v-a)/(b-a)));t+=+p[k]}return o});for(const o of l)if(!o.non){o.max=p[o.k]/t*100;o.pt=o.max*o.f}return l}
function maNote(m){return Math.round(partsNote(m).reduce((s,o)=>s+(o.pt||0),0))}

/* Visite : 1 bon, 2 moyen, 3 souci */
const VIS=[['Dehors',[['toit','Toit et gouttières'],['facade','Façade, fissures'],['chassis','Châssis et vitrage'],['abords','Jardin, terrasse, abords']]],['Dedans',[['humide','Humidité, moisissures, odeurs'],['murs','Murs, sols, plafonds'],['lumiere','Lumière'],['bruit','Bruit, fenêtres fermées puis ouvertes'],['eau','Pression de l’eau et évacuations']]],['Technique',[['tableau','Tableau et compteur électriques'],['chauffe','Chaudière : âge et entretien'],['isole','Isolation du toit et des murs'],['cave','Cave ou vide sanitaire']]],['Quartier',[['place','Se garer'],['voisins','Voisins et rue'],['reseau','Réseau mobile dans la maison']]]];
const PIECES=[['dehors','Extérieur'],['salon','Salon'],['cuisine','Cuisine'],['bain','Salle de bain'],['chambres','Chambres'],['autres','Cave, grenier, garage']];
const NOMV=Object.fromEntries(VIS.flatMap(g=>g[1])),soucis=(m,n=3)=>Object.entries(moi(m.id).vis?.c||{}).filter(([,v])=>v===n).map(([k])=>NOMV[k]).filter(Boolean);
const bilan=m=>{const v=moi(m.id).vis;if(!v)return '';const s=soucis(m),a=soucis(m,2);return [v.n?`Ma visite : ${v.n} sur 5`:'Visite notée',s.length?'Soucis : '+s.join(', '):'',a.length?'Moyen : '+a.join(', '):''].filter(Boolean).join('. ')+'.'};

/* Lecture des données */
const libre=m=>!m.dispo||m.dispo==='AVAILABLE',neuve=m=>m.perso?false:flat(m)?m.premier===D.app&&!!m.enligne&&age(m)<3:m.premier===D.mail,PEB=['A+','A','B','C','D','E','F'];
const m2=m=>{const x=/^([\d\s]+)€\/m²,? médiane ([\d\s]+)€.*\(([+-][\d,]+)\s*%\)/.exec(m.m2||'');return x?{m:+x[1].replace(/\s/g,''),med:+x[2].replace(/\s/g,''),p:parseFloat(x[3].replace(',','.'))}:null};
const prec=m=>{const p=m.fiche?.['Précompte']||'',d=/~\s?([\d\s]+)€\/an/.exec(p);if(d)return +d[1].replace(/\s/g,'');const k=/RC × ([\d,]+)/.exec(p),rc=/^([\d\s]+)€/.exec(m.fiche?.RC||'');return k&&rc?Math.round(rc[1].replace(/\s/g,'')*parseFloat(k[1].replace(',','.'))):null};
const coupe=t=>{const o=[];let p=0,b='';for(let i=0;i<t.length;i++){const c=t[i];if(c==='(')p++;if(c===')')p--;if(!p&&(c===','||c===';')&&t[i+1]===' '){o.push(b);b='';i++}else b+=c}o.push(b);return o.map(x=>x.trim()).filter(Boolean)};
/* Chaque question : pour toi, puis comme elle est posée à l'agence en français et en néerlandais. */
const QU={
  elec0:['Chiffrer la mise en conformité électrique','Avez-vous un devis pour la mise en conformité de l’électricité ?','Is er een raming voor het conform maken van de elektriciteit?'],
  elec:['Demander le rapport électrique : conforme ou non ?','L’installation électrique est-elle conforme ? Puis-je recevoir le rapport ?','Is de elektriciteit conform? Mag ik het keuringsverslag ontvangen?'],
  rc:['Demander le revenu cadastral (RC)','Quel est le revenu cadastral ?','Wat is het kadastraal inkomen?'],
  chauf:['Quel chauffage, et de quelle année ?','Quel est le type de chauffage, et de quelle année ?','Welke verwarming is er, en van welk jaar?'],
  toit:['Âge du toit, et est-il isolé ?','Quel âge a le toit, et est-il isolé ?','Hoe oud is het dak, en is het geïsoleerd?'],
  vitr:['Double vitrage partout ?','Y a-t-il du double vitrage partout ?','Is er overal dubbele beglazing?'],
  park:['Où se garer ? Garage, place ou rue ?','Où peut-on se garer : garage, place privée ou rue ?','Waar kan ik parkeren: garage, staanplaats of op straat?'],
  jard:['Y a-t-il un jardin ou une cour ?','Y a-t-il un jardin ou une cour, et de quelle surface ?','Is er een tuin of koer, en hoe groot is die?'],
  eau:['Y a-t-il déjà eu de l’eau ? Demander le rapport d’inondation officiel','La maison a-t-elle déjà été inondée ? Puis-je recevoir le rapport d’inondation ?','Is de woning ooit overstroomd? Mag ik het overstromingsrapport ontvangen?'],
  scores:['Demander les scores d’inondation P et G','Quels sont les scores d’inondation P et G ?','Wat zijn de P-score en de G-score voor overstroming?'],
  bail:['Jusqu’à quand court le bail, et le préavis est-il donné ?','Jusqu’à quand court le bail, et le préavis a-t-il été donné ?','Tot wanneer loopt het huurcontract, en is de opzeg al gegeven?'],
  libre:['Quand la maison sera-t-elle libre ?','Quand la maison sera-t-elle libre ?','Wanneer komt de woning vrij?'],
  charges:['Demander les charges par mois, et ce qu’elles comprennent','À combien s’élèvent les charges communes par mois, et que comprennent-elles ?','Hoeveel bedragen de gemeenschappelijke kosten per maand, en wat is inbegrepen?'],
  fonds:['Montant du fonds de réserve ?','Quel est le montant du fonds de réserve de la copropriété ?','Hoeveel zit er in het reservefonds van het gebouw?'],
  pv:['Lire les PV d’assemblée générale des 3 dernières années : travaux votés, impayés, conflits','Puis-je recevoir les procès-verbaux des assemblées générales des trois dernières années ? Des travaux sont-ils votés ou prévus ?','Mag ik de verslagen van de algemene vergadering van de laatste drie jaar ontvangen? Zijn er werken gestemd of gepland?'],
  lift:['Quel étage, et y a-t-il un ascenseur ?','À quel étage se trouve l’appartement, et y a-t-il un ascenseur ?','Op welke verdieping ligt het appartement, en is er een lift?'],
  box:['Prix du garage ou de la place, et est-ce obligatoire ?','Combien coûte le garage ou la place de parking, et est-ce obligatoire de l’acheter ?','Hoeveel kost de garage of staanplaats, en is de aankoop verplicht?'],
  eau2:['L’immeuble a-t-il déjà été inondé ? Demander le rapport officiel','L’immeuble a-t-il déjà été inondé ? Puis-je recevoir le rapport d’inondation ?','Is het gebouw ooit overstroomd? Mag ik het overstromingsrapport ontvangen?'],
  libre2:['Quand l’appartement sera-t-il libre ?','Quand l’appartement sera-t-il libre ?','Wanneer komt het appartement vrij?'],
  sin:['Y a-t-il eu des sinistres : eau, incendie, tempête ? L’assureur te le demandera','Y a-t-il eu des sinistres ces dernières années (dégât des eaux, incendie, tempête) ?','Waren er de laatste jaren schadegevallen (waterschade, brand, storm)?'],
  bloc:['Recevoir la police d’assurance de l’immeuble, sa franchise et les sinistres récents','Puis-je recevoir la police d’assurance de l’immeuble, avec la franchise et les sinistres des dernières années ?','Mag ik de blokpolis van het gebouw ontvangen, met de vrijstelling en de schadegevallen van de laatste jaren?'],
  citerne:['Demander l’attestation de la citerne à mazout','La citerne à mazout a-t-elle une attestation valable, et est-elle enterrée ?','Is er een geldig attest voor de stookolietank, en is ze ondergronds?'],
  dix:['Demander les factures et les attestations décennales des travaux','Avez-vous les factures et les attestations d’assurance décennale des travaux ?','Hebt u de facturen en de attesten van de tienjarige aansprakelijkheid van de werken?'],
  offres:['Y a-t-il déjà des offres ?','Y a-t-il déjà des offres ?','Zijn er al biedingen?']};
/* L'électricité est dans la fiche, sinon dans le résumé du mail */
const elec=m=>m.fiche?.['Électricité']||(/(électricité|installation électrique) (non |pas )?conforme/i.exec([m.moins,m.plus,m.resume].join(' ')))?.[0]||'';
/* 'oui' si l'annonce donne une disponibilité claire, 'doute' si elle parle d'une location, sinon '' */
const libreA=m=>{const d=m.fiche?.['Disponibilité']||'';return /locati|locataire|\bloué/i.test([m.moins,d].join(' '))?'doute':m.dits?.includes("Libre à l'acte")||(d&&!/demander|non publié|non précis|vérifier|overleg|déterminer|convenir/i.test(d))?'oui':''};
function questions(m){
  const f=m.fiche||{},flou=v=>!v||/demander|non publié|attente|non précis|à vérifier/i.test(v),d=t=>m.dits?.includes(t),q=[],A=flat(m);
  if(A){if(m.charges==null)q.push('charges');q.push('pv','fonds');if(m.lift==null||m.etage==null)q.push('lift')}
  if(/(non|pas) conforme/i.test(elec(m)))q.push('elec0');else if(flou(elec(m)))q.push('elec');
  if(flou(f.RC))q.push('rc');if(flou(f.Chauffage)&&!d('Pompe à chaleur')&&!d('Chaudière à condensation'))q.push('chauf');
  if(!A&&flou(f.Toiture)&&!(d('Toit rénové')&&d('Toit isolé')))q.push('toit');if(flou(f.Vitrage))q.push('vitr');
  if(!m.parking?.ok&&!(m.parking?.oblige&&m.parking.eur))q.push(A&&/supplément/.test(m.parking?.t)?'box':'park');if(!A&&!m.jardin&&!(G[m.id]?.aire-G[m.id]?.bati>25))q.push('jard');
  if(/[CD]/.test(inond(m)))q.push(A?'eau2':'eau');else if(!inond(m)&&region(m)==='F')q.push('scores');
  if(loue(m))q.push('bail');else if(libreA(m)!=='oui')q.push(A?'libre2':'libre');
  {const x=faitsA(m),y=new Date().getFullYear()-10;q.push(A?'bloc':'sin');if(x.chauf==='mazout')q.push('citerne');if(x.annee>=y||x.renove>=y||x.etat==='renovee')q.push('dix')}
  q.push('offres');return q.map(k=>[k,QU[k][0]]);
}
/* Contrôle rapide : ce qu'on irait vérifier ailleurs */
const DB=b=>{const x=/(\d\d)(\d\d)$/.exec(b?.category||b?.categorie||'');return x?[+x[1],`${x[1]} à ${x[2]} dB`]:[75,'75 dB ou plus']};
const SOURCES={route:'route',rail:'train',avion:'avions'};
const bruits=g=>g?.bruit&&Object.entries(g.bruit).map(([k,v])=>[SOURCES[k],...DB(v)]).sort((a,b)=>b[1]-a[1]);
function controle(m){
  const g=G[m.id],e=elec(m),r=[],p=(e,k,t)=>r.push([e,k,t]),i=scores(m),n=inond(m),b=bruits(g),x=m2(m);
  if(flat(m)){const c=m.charges;p(m.cop||m.imm?.t==='grand'?'voir':c==null?'inc':c>=200?'voir':'ok','Copropriété',(m.imm?imm(m,true)+'. ':'')+(c==null?`Charges non publiées, autour de ${eur(Math.round(charges(m)/10)*10)} par mois dans ce type d’immeuble`:c?`${eur(c)} de charges par mois`:'Pas de charges communes selon l’annonce')+(m.cop?'. L’annonce cite des travaux de copropriété':''));if(m.etage!=null||m.lift!=null)p(m.lift===false&&m.etage>2?'voir':'ok','Accès',[m.etage!=null&&(m.etage?rang(m.etage):'Rez-de-chaussée'),m.lift?'ascenseur':m.lift===false&&m.etage?'sans ascenseur':m.lift==null&&m.etage?'ascenseur à vérifier':''].filter(Boolean).join(', ').replace(/^./,x=>x.toUpperCase()))}
  if(region(m)==='F')p(!n?'inc':n==='D'?'non':n==='C'?'voir':'ok','Inondation',!i?(g&&!g.exact?'Adresse trop floue pour lire la carte':'Score inconnu'):`${i.p&&i.g&&i.p!==i.g?`${i.p} pour le terrain, ${i.g} pour le bâtiment`:'Score '+n} : ${INO[n]}${i.src==='carte'?'. Lu sur la carte officielle':''}`);
  p(/(non|pas) conforme/i.test(e)?'voir':/conforme/i.test(e)?'ok':'inc','Électricité',/(non|pas) conforme/i.test(e)?'Non conforme, à chiffrer':/conforme/i.test(e)?'Conforme':'Pas dit dans l’annonce');
  const di=m.fiche?.['Disponibilité'],cl=libreA(m);p(loue(m)||cl==='doute'?'voir':cl?'ok':'inc','Occupation',loue(m)?'Louée en ce moment, demande la fin du bail':cl==='doute'?'L’annonce parle d’une location, vérifie qu’elle est libre':cl?(di||'Libre à l’acte'):'Aucun locataire annoncé, à confirmer');
  if(b)p(!b.length?'ok':b[0][1]>=65?'non':'voir','Bruit',b.length?b.map(([k,,t])=>`${k} ${t}`).join(', ')+' en moyenne':'Aucun grand axe bruyant à cette adresse');
  if(region(m)==='F'&&PEB.includes(m.peb))p(/[EF]/.test(m.peb)?'non':'ok','Rénovation obligatoire',/[EF]/.test(m.peb)?'Oui, jusqu’au PEB D dans les 6 ans':`Non, le PEB ${m.peb} suffit`);
  if(g?.sol?.j)p(g.sol.j[0][0]<3.5?'voir':'ok','Soleil au jardin',`≈ ${hs(g.sol.j[0][0])} en juin, ≈ ${hs(g.sol.j[1][0])} en mars, par beau temps`);
  if(x)p(x.p>15?'voir':'ok','Prix au m²',`${String(Math.abs(x.p)).replace('.',',')} % ${x.p<0?'sous':'au-dessus de'} la médiane`);
  if(m.eq?.preemption)p('voir','Droit de préemption','Une autorité peut acheter avant toi, le notaire vérifie');
  if(m.eq?.protege)p('voir','Bâtiment protégé','Travaux soumis à autorisation');
  {const z=ASSUR.risques(faitsA(m)),v=ASSUR.niveau(faitsA(m),z),l=z.filter(y=>y[0]===(v==='ko'?'non':v==='op'?'voir':'inc')).map(y=>y[1].toLowerCase());p({ko:'non',op:'voir',inc:'inc',ok:'ok'}[v],ASSU,v==='ok'?'Rien de spécial à signaler à l’assureur':`${v==='inc'?'À demander':'À régler avec l’assureur'} : ${l.join(', ')}`)}
  return r;
}
const ASSU='Assurance',EC={ok:['ok','Bon'],voir:['op','À voir'],non:['ko','Attention'],inc:['','Inconnu'],info:['','Info']},surveiller=m=>controle(m).filter(x=>x[1]!==ASSU&&(x[0]==='voir'||x[0]==='non')).map(x=>x[1]);
const RANG=['non','voir','info','ok'],ligneCtrl=([e,k,t])=>`<li><span class="et ${EC[e][0]}">${EC[e][1]}</span><div><b>${k}</b><span>${esc(t)}</span></div></li>`;
/* Ce qui demande une action d'abord ; ce que l'annonce ne dit pas tient en une ligne à déplier. */
function blocControle(m){
  const l=controle(m),su=l.filter(x=>x[0]!=='inc').sort((a,b)=>RANG.indexOf(a[0])-RANG.indexOf(b[0])),i=l.filter(x=>x[0]==='inc');
  return `<ul class="ctrl">${su.map(ligneCtrl).join('')}</ul>${i.length?`<details class="inc"${$('f-ctrl')?.querySelector('.inc')?.open?' open':''}><summary><span><b>Pas dit dans l’annonce : ${i.length}</b><small>${esc(i.map(x=>x[1]).join(', '))}</small></span></summary><ul class="ctrl">${i.map(ligneCtrl).join('')}</ul></details>`:''}`;
}
/* Quatre réponses avant de lire le reste ; chacune mène à son détail. */
function essentiel(m){
  const x=mois(m),c=controle(m),al=c.filter(z=>z[0]==='non'||z[0]==='voir').map(z=>z[1]),inc=c.filter(z=>z[0]==='inc').map(z=>z[1]),q=questions(m).filter(([k])=>!(moi(m.id).q||[]).includes(k)).length,e=U?.net?possible(region(m)).p-prixT(m):null;
  const t=(v,b,p,cl='')=>`<button type="button" class="${cl}" ${v==='profil'?'data-profil':`data-va="${v}"`}><b>${b}</b><span>${esc(p)}</span></button>`;
  return t('s-cout','≈ '+eur(x.t),'par mois, estimé')+(e==null?t('profil','Ton budget ?','ajoute ton revenu net'):e>=0?t('s-profil','Dans ton budget',`${eur(e)} de marge`,'bon'):t('s-profil','+ '+eur(-e),'au-dessus de ton budget','non'))+t('s-ctrl',al.length?`${al.length} à surveiller`:inc.length?`${inc.length} inconnue${inc.length>1?'s':''}`:'Rien à signaler',al.length?al.join(', '):inc.join(', ')||'dans ce qui est publié',al.length?'voir':inc.length?'':'bon')+(q?t('s-dem',`${q} question${q>1?'s':''}`,'à poser à l’agence'):t('s-suivi','Tout est demandé','suite dans ton suivi','bon'));
}
const hs=h=>h<.5?'moins de 30 min':`${Math.floor(h)||''}${h>=1?' h':''}${h%1?h<1?'30 min':' 30':''}`;
/* Terrain : une demande par maison, puis gardé dans ce navigateur */
const encours={};
async function terrain(m,court){
  const v=G[m.id];if(v?.v>1&&v.a===(m.adresse||'')&&(court||v.bruit))return v;if(region(m)!=='F'||!m.lat)return null;
  const k=m.id+(court?'':'+');return encours[k]??=TERRAIN.releve(m,court).then(x=>{x.a=m.adresse||'';G[m.id]=x;ecrit('terrain',G);return x}).finally(()=>delete encours[k]);
}
/* En fond, seulement pour les maisons dont l'annonce tait le score d'inondation */
async function fond(){
  for(const id in G)if(!(G[id].v>1)||!D.maisons.some(m=>m.id===id))delete G[id];
  if(navigator.connection?.saveData)return;const l=D.maisons.filter(m=>libre(m)&&!scores(m)&&!G[m.id]&&m.lat&&region(m)==='F');let n=0,rate=0;
  const f=async()=>{while(l.length&&rate<3){try{if((await terrain(l.shift(),true))?.p)n++}catch{rate++}}};await Promise.all([f(),f()]);
  if(n&&page==='liste'&&!document.querySelector('dialog[open]')){const y=scrollY;liste();scrollTo(0,y)}
}
/* histo : [[date, prix], …] donné par Imino, du plus ancien au plus récent */
const histo=m=>m.histo?.length>1?m.histo:null,baisse=m=>Math.max(0,(histo(m)?histo(m)[0][1]:m.avant||0)-m.prix);
const etiq=m=>(libre(m)?'':`<span class="et ${m.dispo==='OPTION'?'op':'ko'}">${esc(genre(m,DISPO[m.dispo]||'Indisponible'))}</span>`)+(moi(m.id).st?`<span class="et mien">${esc(STATUT[moi(m.id).st]||'')}</span>`:'')+(/[CD]/.test(inond(m))?`<span class="et ${inond(m)==='D'?'ko':'op'}">Inondation ${inond(m)}</span>`:'')+(loue(m)?`<span class="et op">${genre(m,'Louée')}</span>`:'')+(baisse(m)?`<span class="et ok">${genre(m,'Baissée')} de ${eur(baisse(m))}</span>`:'')+(m.tier==='N'?'<span class="et">À négocier</span>':'');
const plaque=(m,mien)=>m.perso&&!mien?`<span class="pl perso" title="Bien ajouté à la main"><span class="lu">Bien ajouté à la main</span>${IC.crayon}</span>`:mien?`<span class="pl mien" title="Ma note sur 100"><span class="lu">Ma note </span>${maNote(m)}</span>`:`<span class="pl${m.score<70?' bas':''}" title="Note du radar sur 100"><span class="lu">Note </span>${+m.score}</span>`;
const bref=m=>[flat(m)&&'Appartement',m.surface&&m.surface+' m²',m.chambres&&m.chambres+' ch.',m.peb&&'PEB '+m.peb,flat(m)&&m.etage!=null&&rang(m.etage),m.imm?.t==='grand'&&'grand immeuble',m.jardin?.ok&&'jardin',m.terrasse?.ok&&(m.terrasse.t==='balcon'?'balcon':'terrasse'),m.parking?.ok?'parking':m.parking?.eur&&`parking + ${eur(m.parking.eur)}`].filter(Boolean).join(', ');
const bComp=(m,c='comp')=>`<button type="button" class="${c}" data-comp="${esc(m.id)}" aria-pressed="${choix.includes(m.id)}" aria-label="Comparer ${esc(m.ville)}">${IC.comp}<span>Comparer</span></button>`;
function bascule(id){
  const la=choix.includes(id);if(!la&&choix.length>2){mot('3 biens au maximum','Voir',()=>location.hash='comparer');return false}
  choix=la?choix.filter(i=>i!==id):[...choix,id];ecrit('comparer',choix);nav();
  for(const b of document.querySelectorAll('[data-comp]'))b.setAttribute('aria-pressed',choix.includes(b.dataset.comp));
  if(page!=='comparer'){if(la)mot('Retiré du comparateur');else if(choix.length<2)mot('Ajouté. Choisis encore un bien à comparer.');else mot(choix.length+' biens à comparer','Comparer',()=>location.hash='comparer')}
  return true;
}
const bCoeur=m=>`<button type="button" class="coeur" data-fav="${esc(m.id)}" aria-pressed="${!!moi(m.id).fav}" aria-label="Favori : ${esc(m.ville)}">${IC.coeur}</button>`;
/* Quand Imino n'a que quelques photos, celles du site de l'agence les remplacent. */
/* Imino ne donne ses premières photos qu'en vignette. « nettes » (maj.py) ou N (retrouvées sur une fiche) relient chaque vignette à la même photo chez l'agence. SEC : l'adresse de secours si elle ne répond pas. */
const brut=u=>/^https:\/\//.test(u||'')?u:'',N=lit('nettes',{}),SEC={},vig=u=>u.includes('media.imino.be/'),cleV=u=>u.split('/').pop().split('.')[0];
const photos=m=>{const a=(m.photosAgence?.length||0)>(m.photos?.length||0),l=(a?m.photosAgence:m.photos||[]).filter(brut),n={...N[m.id],...m.nettes},o=[];for(const u of l){const g=vig(u)&&brut(n[cleV(u)])||u;if(g!==u)SEC[g]??=u;if(!o.includes(g))o.push(g)}return o};
const img=(u,alt,tard)=>`<img src="${esc(u)}" alt="${alt}" referrerpolicy="no-referrer" ${tard?'loading="lazy"':''}${SEC[u]?` data-s="${esc(SEC[u])}"`:''}>`;
/* Version légère, pour les listes et les miniatures */
const mini=(u,alt='',tard=true)=>{const p=PHOTOS.petite(u)||SEC[u]||u,s=SEC[u]||u;return `<img src="${esc(p)}" alt="${alt}" referrerpolicy="no-referrer" ${tard?'loading="lazy"':''}${s!==p?` data-s="${esc(s)}"`:''}>`};

/* Liste */
/* Un filtre = ses clés dans F, son texte, son test. `ok` rend null quand l'annonce ne donne pas l'info : F.doute décide alors. */
const flouJ=x=>!x||(!x.ok&&!/ni garage ni|pas de garage|garage non|commun|seulement/i.test(x.t||'')&&/vérifier|demander|aucune mention|aucun existant|rien (sur|dans|de publié)|non (mentionné|décrit)|n'apparaît pas|n'en parle|sans détail|ni décrit/i.test(x.t||''));
const TRAVAUX=/rénover|rafraîch|refaire|travaux/i,oui=x=>x?.ok?true:flouJ(x)?null:false;
const FIL={
  type:{k:['type'],vite:1,t:()=>F.type==='appart'?'Appartements':'Maisons',ok:m=>flat(m)===(F.type==='appart')},
  prix:{k:['pmin','prix'],t:()=>F.pmin&&F.prix?`${eur(F.pmin)} à ${eur(F.prix)}`:F.prix?`Jusqu’à ${eur(F.prix)}`:`Dès ${eur(F.pmin)}`,ok:m=>m.prix>=(F.pmin||0)&&m.prix<=(F.prix||1e9)},
  mois:{k:['mois'],t:()=>`Jusqu’à ${eur(F.mois)} par mois`,ok:m=>mois(m).t<=F.mois},
  com:{k:['com'],t:()=>F.com.length>2?F.com.length+' communes':F.com.join(', '),ok:m=>F.com.includes(commune(m))},
  route:{k:['route'],t:()=>`Trajet ${duree(F.route)} au plus`,ok:m=>auto(m)?mn(auto(m).s*POINTE)<=F.route:null},
  ch:{k:['ch'],t:()=>`${F.ch} chambres et +`,ok:m=>m.chambres?m.chambres>=F.ch:null},
  surf:{k:['surf'],t:()=>`${F.surf} m² et +`,ok:m=>m.surface?m.surface>=F.surf:null},
  peb:{k:['peb'],t:()=>`PEB ${F.peb} ou mieux`,ok:m=>PEB.includes(m.peb)?PEB.indexOf(m.peb)<=PEB.indexOf(F.peb):null},
  jardin:{k:['jardin'],t:()=>'Jardin',ok:m=>oui(m.jardin)},
  parking:{k:['parking'],t:()=>'Parking',ok:m=>/supplément/.test(m.parking?.t)||oui(m.parking)},
  /* Propres aux appartements : une maison passe toujours. */
  etage:{k:['etage'],app:1,t:()=>({rez:'Rez-de-chaussée',bas:'2e étage au plus',haut:'3e étage ou plus'})[F.etage],ok:m=>!flat(m)||(m.etage==null?null:F.etage==='rez'?m.etage===0:F.etage==='bas'?m.etage<3:m.etage>2)},
  lift:{k:['lift'],app:1,t:()=>'Ascenseur ou rez',ok:m=>!flat(m)||m.etage===0||(m.lift??null)},
  terr:{k:['terr'],app:1,t:()=>'Terrasse, balcon ou jardin',ok:m=>!flat(m)||oui(m.jardin)||oui(m.terrasse)},
  chg:{k:['chg'],app:1,t:()=>`Charges ${eur(F.chg)} au plus`,ok:m=>!flat(m)||(m.charges==null?(charges(m)>F.chg*1.3?false:null):m.charges<=F.chg)},
  /* « sansg » n'écarte que les grands immeubles connus : une taille inconnue passe. */
  imm:{k:['imm'],app:1,t:()=>({petit:'Petit immeuble',sansg:'Pas de grand immeuble',grand:'Grand immeuble'})[F.imm],ok:m=>!flat(m)||(F.imm==='sansg'?m.imm?.t!=='grand':m.imm?m.imm.t===F.imm:null)},
  rc:{k:['rc'],app:1,t:()=>`RC ${eur(F.rc)} au plus`,ok:m=>!flat(m)||(m.rcx?m.rcx<=F.rc:null)},
  gare:{k:['gare'],t:()=>`Gare à ${F.gare} km au plus`,ok:m=>m.gare!=null?m.gare<=F.gare:null},
  bon:{k:['bon'],t:()=>'Sans travaux annoncés',ok:m=>!TRAVAUX.test(m.moins||'')},
  sec:{k:['sec'],t:()=>F.sec==='ab'?'Inondation A ou B':'Sans inondation C ni D',ok:m=>F.sec==='ab'?/[AB]/.test(inond(m)):!/[CD]/.test(inond(m))},
  pos:{k:['pos'],t:()=>'Dans mon budget',ok:m=>!U?.net||prixT(m)<=possible(region(m)).p},
  as:{k:['as'],t:()=>F.as==='ok'?'Simple à assurer':'Assurance sans point bloquant',ok:m=>{const v=nivA(m);return F.as==='ok'?(v==='inc'?null:v==='ok'):v!=='ko'}},
  jours:{k:['jours'],t:()=>F.jours==='neuf'?'En ligne depuis 7 jours au plus':'En ligne depuis 30 jours ou plus',ok:m=>m.enligne?(F.jours==='neuf'?age(m)<=7:age(m)>=30):null},
  indispo:{k:['indispo'],t:()=>'Avec les vendues et retirées',ok:()=>true},
  neuf:{k:['neuf'],vite:1,t:()=>'Nouveautés',ok:neuve},nonvu:{k:['nonvu'],vite:1,t:()=>'Pas encore vues',ok:m=>!VU[m.id]},baisse:{k:['baisse'],vite:1,t:()=>'Prix baissés',ok:m=>!!baisse(m)},nego:{k:['nego'],vite:1,t:()=>'À négocier',ok:m=>m.tier==='N'}
};
const actifs=()=>Object.keys(FIL).filter(c=>FIL[c].k.some(k=>F[k])&&(c!=='route'||W)&&!(FIL[c].app&&F.type==='maison')),autres=()=>actifs().filter(c=>c!=='type');
const teste=(m,a)=>(F.indispo||libre(m))&&moi(m.id).st!=='ecartee'&&a.every(c=>FIL[c].ok(m)??!!F.doute);
const passe=m=>teste(m,actifs());
const nF=()=>actifs().filter(c=>!FIL[c].vite).length;
const lot=()=>{const a=actifs();return D.maisons.filter(m=>teste(m,a)&&(page!=='liste'||!Q||trouve(m)))};
const avec=x=>{const g=F;F={...F,...x};const l=lot();F=g;return l};
const sans=c=>avec(Object.fromEntries(FIL[c].k.map(k=>[k,undefined])));
/* Ne garde que des filtres connus et bien formés (filtres enregistrés, copie venue d'un autre appareil) */
function fOk(x){const o={};if(!x||typeof x!=='object')return o;
  for(const k of['pmin','prix','mois','route','ch','surf','gare','chg','rc'])if(Number.isFinite(x[k])&&x[k]>0)o[k]=x[k];
  for(const k of['jardin','parking','lift','terr','bon','indispo','neuf','nonvu','baisse','nego','doute','pos'])if(x[k])o[k]=true;
  if(PEB.includes(x.peb))o.peb=x.peb;if(['maison','appart'].includes(x.type))o.type=x.type;if(['rez','bas','haut'].includes(x.etage))o.etage=x.etage;if(['petit','sansg','grand'].includes(x.imm))o.imm=x.imm;if(['ok','sans'].includes(x.as))o.as=x.as;if(x.sec)o.sec=x.sec==='ab'?'ab':'cd';if(['neuf','long'].includes(x.jours))o.jours=x.jours;
  if(Array.isArray(x.com)&&x.com.length)o.com=x.com.filter(c=>typeof c==='string').slice(0,40).sort();
  if(TRI[x.tri])o.tri=x.tri;return o}
const rOk=l=>Array.isArray(l)?l.filter(x=>x&&typeof x.n==='string'&&x.n.trim()).slice(0,6).map(x=>({n:x.n.trim().slice(0,30),f:fOk(x.f)})):[];
const memeF=(a,b)=>JSON.stringify(fOk(a))===JSON.stringify(fOk(b));
const TRI={score:'Meilleure note',moi:'Ma note',cout:'Coût par mois',vu:'Plus récentes',prix:'Prix croissant',m2:'Prix au m²',route:'Trajet le plus court',trav:'Prix, travaux compris'};
function trie(l){const t=F.tri||'score',mt={},totM=m=>mt[m.id]??=totT(m);return l.sort((a,b)=>(t==='prix'?a.prix-b.prix:t==='moi'?maNote(b)-maNote(a):t==='cout'?mois(a).t-mois(b).t:t==='trav'?totM(a)-totM(b):t==='m2'?(a.surface?a.prix/a.surface:1e9)-(b.surface?b.prix/b.surface:1e9):t==='route'?(auto(a)?.s??1e9)-(auto(b)?.s??1e9):t==='vu'?(b.enligne||b.premier).localeCompare(a.enligne||a.premier):(a.tier==='N')-(b.tier==='N'))||b.score-a.score)}
function carteM(m,une){
  const p=photos(m).slice(0,5),tr=W&&m.lat?`<p>${esc(enVoiture(m))} en voiture, ${esc(enVoiture(m,POINTE))} en pointe</p>`:'';
  const im=`<div class="im"><div class="defile">${p.map((u,i)=>`<div>${une?img(u,'',i>0):mini(u)}</div>`).join('')||'<div class="vide">Pas de photo</div>'}</div>${plaque(m,F.tri==='moi')}${neuve(m)&&!une?`<span class="neuf">${flat(m)?'Nouveau':'Nouvelle'}</span>`:''}${p.length>1?`<div class="points">${p.map((_,i)=>`<i${i?'':' class="ici"'}></i>`).join('')}</div>`:''}${une?`<div class="dit"><p>${(flat(m)?'L’appartement du jour'+(neuve(m)?', nouveau':''):'La maison du jour')+(passe(m)?'':', hors de tes filtres')}</p><h2>${esc(m.ville)}</h2><span class="eu">${eur(m.prix)}</span><p>${esc(bref(m))}</p></div>`:''}</div>`;
  return `<div class="c${libre(m)?'':' off'}"><a href="#${esc(m.id)}">${im}${une?'':`<div class="l1"><h2>${esc(m.ville)}</h2><span class="eu">${eur(m.prix)}</span></div><p>${esc(bref(m))}</p>${tr}<p>${F.tri==='trav'?`≈ ${eur(totT(m))} avec frais et travaux`:`≈ ${eur(mois(m).t)} par mois, estimé`}</p>${m.enligne?`<p>${enVente(m)}</p>`:''}${signes(m)}${etiq(m)}`}</a>${p.length>1?`<button type="button" class="gl g" data-gl="-1" aria-label="Photo précédente">${IC.gauche}</button><button type="button" class="gl" data-gl="1" aria-label="Photo suivante">${IC.droite}</button>`:''}${bComp(m)}${bCoeur(m)}</div>`;
}
const signes=m=>(U?.net&&libre(m)&&prixT(m)<=possible(region(m)).p?'<span class="et ok">Dans ton budget</span>':'')+(VU[m.id]?'<span class="et dv">Déjà vue</span>'.replace('vue<',flat(m)?'vu<':'vue<'):'');
/* La même annonce en une ligne, pour parcourir vite */
function ligneM(m){
  const p=photos(m)[0];
  return `<div class="c d${libre(m)?'':' off'}"><a href="#${esc(m.id)}"><div class="im">${p?mini(p):'<div class="vide">Pas de photo</div>'}${plaque(m,F.tri==='moi')}</div><div class="tx"><h2>${esc(m.ville)}</h2><span class="eu">${eur(m.prix)}</span><p>${esc(bref(m))}</p><p>${F.tri==='trav'?`≈ ${eur(totT(m))} avec travaux`:`≈ ${eur(mois(m).t)} par mois`}</p>${neuve(m)?`<span class="et ok">${flat(m)?'Nouveau':'Nouvelle'}</span>`:''}${signes(m)}${etiq(m)}</div></a>${bComp(m)}${bCoeur(m)}</div>`;
}
/* Travaux : ce que l'annonce laisse penser, puis ce que tu coches (S[id].tr = {c : postes, d : devis}) */
function faitsT(m){
  const a=faitsA(m),e=m.eq||{},f=m.fiche||{},t=f.Toiture||'';
  return{app:a.app,reg:a.reg,m2:a.m2,niv:+e.etages||0,fac:a.fac,front:+e.front||0,annee:a.annee,kwh:m.kwh||(a.reg==='F'?CLASSE[m.peb]:0)||0,peb:m.peb,elec:a.elec,chauf:/accumulat/i.test(f.Chauffage||'')?'elec':a.chauf==='elec'?'':a.chauf,texte:[m.moins,m.resume].filter(Boolean).join('. '),toitOk:!!m.dits?.includes('Toit isolé')||a.etat==='renovee'||(/isol/i.test(t)&&!/non isol|non précis/i.test(t)),vitre:f.Vitrage||'',arenover:a.etat==='renover'};
}
const profT=m=>({cat:region(m)==='F'&&U?.impo?U.bien==='garde'?1:categorie():0,rev:U?.impo?U.impo-5000*(U.dep||0):null,occupe:habite()});
const trOk=x=>{if(!x||typeof x!=='object')return;const c=Array.isArray(x.c)?x.c.filter(k=>TRAV.P[k]):[],d=Object.fromEntries(Object.entries(x.d||{}).filter(([k,v])=>TRAV.P[k]&&v>0&&v<1e6).map(([k,v])=>[k,Math.round(v)]));return{c,d}};
const choixT=m=>{const t=moi(m.id).tr;return t?trOk(t):{c:Object.keys(TRAV.propose(faitsT(m))),d:{}}};
const travM=m=>{const t=choixT(m);return TRAV.calcule(faitsT(m),t.c,t.d,profT(m))},netT=x=>(x.net[0]+x.net[1])/2,totT=m=>budget(m).t+netT(travM(m));
const entre=(a,b)=>Math.round(a)===Math.round(b)?eur(a):`${nb(a)} à ${eur(b)}`,parMois=c=>{const t=K.taux/1200,n=K.duree*12;return t?c*t/(1-(1+t)**-n):c/n};
const chaufT=(m,x)=>{const q=x.k1*(m.surface||0)*REEL;return(x.pac||chaufElec(m)?q/2.5*K.elec:q*K.gaz)/12};
let pliT=false;
function blocTravaux(m){
  const z=$('s-trav'),f=faitsT(m),t=choixT(m),pr=TRAV.propose(f),x=TRAV.calcule(f,t.c,t.d,profT(m)),b=budget(m).t,U2={toit:'m² de toit',murs:'m² de murs',sol:'m²',vitres:'m² de vitres',sols:'m²',peint:'m² à peindre'};
  const lg=k=>{const [,nom,a,h,u,,,app]=TRAV.P[k];if(f.app&&!app)return '';const on=t.c.includes(k),y=on?x.l.find(q=>q.k===k):TRAV.calcule(f,[k],{},{}).l[0];
    return `<li><label><input type="checkbox" data-t="${k}"${on?' checked':''}><span><b>${nom}</b><small>${[u&&`≈ ${y.n} ${U2[u]}`,on&&pr[k]].filter(Boolean).join(', ')}</small></span><span class="mt">${entre(y.bas,y.haut)}</span></label>${on?`<label class="dv"><span>${y.devis?'Ton devis':'Tu as un devis ?'}</span><span class="un"><input type="text" inputmode="numeric" enterkeyhint="done" maxlength="9" data-dv="${k}" value="${t.d[k]||''}" placeholder="Montant" aria-label="Montant du devis : ${nom}"><i>€</i></span></label>`:''}</li>`};
  const on=Object.keys(TRAV.P).filter(k=>t.c.includes(k)&&(!f.app||TRAV.P[k][7])),off=Object.keys(TRAV.P).filter(k=>!t.c.includes(k)&&(!f.app||TRAV.P[k][7]));
  const e0=energie(m),eco=x.k1&&e0?e0-chaufT(m,x):0;
  z.innerHTML=`<h2>Budget travaux</h2>${on.length?`<p class="men"><span>${entre(x.net[0],x.net[1])}</span></p><p class="det" style="margin-top:2px">${x.prime[1]?`${x.aide==='W'?'Aide':'Primes'} de ${entre(x.prime[0],x.prime[1])} déjà déduite${x.aide==='W'?'':'s'}. `:''}${moi(m.id).tr?'D’après ce que tu as coché.':'Proposé d’après l’annonce, à corriger ici.'}</p>`:`<p>${moi(m.id).tr?'Aucun travail coché.':'L’annonce ne cite aucun travail à prévoir.'} Ajoute ce que tu remarques à la visite.</p>`}
  ${on.length?`<ul class="tv">${on.map(lg).join('')}</ul>`:''}<details class="nrj" id="t-plus"${pliT?' open':''}><summary>Ajouter des travaux</summary><ul class="tv">${off.map(lg).join('')}</ul></details>
  ${on.length?`<ul class="pres cout" style="margin-top:10px"><li><div><span>Prix, frais et travaux</span><b>${entre(Math.round((b+x.net[0])/100)*100,Math.round((b+x.net[1])/100)*100)}</b></div></li><li><div><span>Si tu empruntes aussi les travaux</span><b>+ ${eur(parMois(netT(x)))} par mois</b></div></li>${x.peb?`<li><div><span>PEB estimé après travaux</span><b>${m.peb&&m.peb!==x.peb?`${esc(m.peb)} vers ${x.peb}`:x.peb}, ≈ ${x.k1} kWh/m²</b></div></li>`:''}${eco>5?`<li><div><span>Chauffage économisé</span><b>≈ ${eur(eco)} par mois</b></div></li>`:''}</ul>`:''}
  <p class="det">${on.length?x.note+' ':''}${f.app?'Le toit, les murs et la façade dépendent de la copropriété : regarde les PV. ':''}Fourchettes de fin 2026, TVA comprise, calculées avec des surfaces estimées. Seul un devis compte${x.peb?', et seul un certificateur peut fixer le PEB':''}. Sources : ${[TRAV.S.prixI,TRAV.S.prixK,TRAV.S.prixT,TRAV.S['prime'+f.reg]].map(([n,u])=>`<a href="${u}" rel="noopener">${n}</a>`).join(', ')}.</p>${moi(m.id).tr?'<button type="button" class="b" id="t-raz">Revenir à la proposition</button>':''}`;
  const garde=(c,d)=>{note(m.id,{tr:{c,d}},m);blocTravaux(m)};
  for(const i of z.querySelectorAll('[data-t]'))i.onchange=()=>{const k=i.dataset.t,d={...t.d};let c=t.c.filter(q=>q!==k&&!(i.checked&&q===TRAV.OU[k]));if(i.checked)c=[...c,k];else delete d[k];garde(c,d);z.querySelector(`[data-t="${k}"]`)?.focus({preventScroll:true})};
  for(const i of z.querySelectorAll('[data-dv]')){i.onchange=()=>{const v=nombreU(i.value),d={...t.d};if(v>0&&v<1e6)d[i.dataset.dv]=v;else delete d[i.dataset.dv];garde(t.c,d)};i.onkeydown=e=>{if(e.key==='Enter')i.blur()}}
  $('t-plus').ontoggle=e=>{pliT=e.target.open};if($('t-raz'))$('t-raz').onclick=()=>{note(m.id,{tr:null},m);blocTravaux(m)};
}

/* Avis à plusieurs : S[id].avis = {uid : {n : 1 à 5, t : une phrase}}. Sans compte, la clé est « moi », reprise à la connexion. */
const NOTA=['','Non','Bof','Pourquoi pas','J’aime','Coup de cœur'],cleMoi=()=>C.ok?C.uid:'moi';
const avis1=x=>{if(!x||typeof x!=='object')return;const o={};if([1,2,3,4,5].includes(x.n))o.n=x.n;if(typeof x.t==='string'&&x.t.trim())o.t=x.t.slice(0,280);return Object.keys(o).length?o:undefined};
const lesAvis=id=>{const a=moi(id).avis||{},k=cleMoi();return{mien:avis1(a[k]),autres:Object.entries(a).filter(([u])=>u!==k&&C.membres?.[u]).map(([u,v])=>[C.membres[u],avis1(v)]).filter(x=>x[1])}};
const ecartA=id=>{const {mien,autres}=lesAvis(id),n=[mien?.n,...autres.map(x=>x[1].n)].filter(Boolean);return n.length>1?Math.max(...n)-Math.min(...n):0};
const texteA=a=>[a.n?NOTA[a.n]:'',a.t&&`« ${a.t} »`].filter(Boolean).join(', ');
function adopte(){let c=0;for(const id in S){const a=S[id].avis;if(a?.moi){a[C.uid]??=a.moi;delete a.moi;c=1}}if(c)ecritL('suivi',S)}
function blocAvis(m){
  const z=$('f-avis'),{mien,autres}=lesAvis(m.id),e=ecartA(m.id),garde=x=>{const a={...moi(m.id).avis},v=avis1({...a[cleMoi()],...x});if(v)a[cleMoi()]=v;else delete a[cleMoi()];note(m.id,{avis:Object.keys(a).length?a:null},m)};
  z.innerHTML=`<p class="fg">Ton avis</p><div class="puces" role="group" aria-label="Ton avis">${NOTA.slice(1).map((t,i)=>`<button type="button" class="puce" data-av="${i+1}" aria-pressed="${mien?.n===i+1}">${t}</button>`).join('')}</div><label class="ch"><span class="lu">Ton avis en une phrase</span><input type="text" id="i-avis" maxlength="280" enterkeyhint="done" placeholder="En une phrase : pourquoi ?" value="${esc(mien?.t||'')}"></label>${C.ok&&C.regles===false?'<p class="au">Ton avis reste sur cet appareil pour l’instant : la base doit encore être mise à jour.</p>':commun()?autres.map(([n,a])=>`<p class="au"><b>${esc(n)}</b> ${esc(texteA(a))}</p>`).join('')||`<p class="au">Pas encore d’avis de ${esc(etL(autresM()))}.</p>`:''}${e>1?'<p class="au dis">Vos avis sont très différents : parlez-en avant d’avancer.</p>':''}`;
  for(const b of z.querySelectorAll('[data-av]'))b.onclick=()=>{const n=+b.dataset.av;garde({n:mien?.n===n?0:n});blocAvis(m);z.querySelector(`[data-av="${n}"]`).focus({preventScroll:true})};
  $('i-avis').oninput=x=>garde({t:x.target.value});$('i-avis').onkeydown=x=>{if(x.key==='Enter')x.target.blur()};
}
/* En tête du suivi : les désaccords, puis ce qui attend ton avis */
function aDiscuter(ids){
  if(!commun())return '';const l=ids.filter(id=>S[id].st!=='ecartee').map(id=>[id,D.maisons.find(m=>m.id===id)]).filter(x=>x[1]),des=l.filter(([id])=>ecartA(id)>1),att=l.filter(([id])=>{const a=lesAvis(id);return a.autres.length&&!a.mien});
  const li=([id,m],t)=>`<li><a href="#${esc(id)}"><b>${esc(m.ville)}</b>, ${eur(m.prix)}</a><span>${t}</span></li>`;
  return des.length||att.length?`<div class="disc">${des.length?`<h2>Pas d’accord</h2><ul>${des.map(x=>{const a=lesAvis(x[0]);return li(x,esc([a.mien&&['Toi',a.mien],...a.autres].filter(Boolean).filter(y=>y[1].n).map(([n,v])=>`${n} : ${NOTA[v.n].toLowerCase()}`).join(', ')))}).join('')}</ul>`:''}${att.length?`<h2>À toi de donner ton avis</h2><ul>${att.map(x=>li(x,esc(lesAvis(x[0]).autres.map(([n,v])=>`${n} : ${texteA(v)}`).join(', ')))).join('')}</ul>`:''}</div>`:'';
}

/* Photos de visite */
async function pelli(z,m,piece){
  let l=[];try{l=await VISITES.liste(m.id)}catch{}if(!z?.isConnected)return;if(piece)l=l.filter(x=>x.piece===piece);
  const nomP=k=>PIECES.find(p=>p[0]===k)?.[1]||'Visite';
  z.innerHTML=(piece?`<label class="b phb">${IC.photo}${l.length?'Autre photo':'Photo'}<input type="file" accept="image/*" multiple class="lu"></label>`:l.length?`<p class="fg">Mes photos (${l.length})</p>`:'')+(l.length?`<div class="pel">${l.map((x,i)=>`<span><button type="button" data-vp="${i}" aria-label="Agrandir la photo ${i+1}, ${nomP(x.piece)}"><img src="${x.petit}" alt=""></button>${piece?`<button type="button" class="x" data-xp="${x.k}" aria-label="Supprimer la photo ${i+1}">${IC.croix}</button>`:''}</span>`).join('')}</div>`:'')+(!piece&&l.length&&navigator.canShare?'<button type="button" class="b ag" data-ep>Envoyer mes photos</button>':'');
  for(const b of z.querySelectorAll('[data-vp]'))b.onclick=()=>{ouvre($('d-photos'));PHOTOS.ouvre($('d-photos'),l.map(x=>x.grand),+b.dataset.vp,{img:(u,a)=>`<img src="${u}" alt="${esc(a)}">`,mini:u=>`<img src="${l.find(x=>x.grand===u).petit}" alt="">`,IC,titre:'visite à '+esc(m.ville),ferme,change(){}})};
  for(const b of z.querySelectorAll('[data-xp]'))b.onclick=async()=>{try{const r=await VISITES.retire(+b.dataset.xp);pelli(z,m,piece);change=true;mot('Photo supprimée','Annuler',async()=>{await r();pelli(z,m,piece)})}catch{mot('La photo n’a pas pu être supprimée')}};
  const i=z.querySelector('input');if(i)i.onchange=async()=>{const f=[...i.files];if(!f.length)return;z.querySelector('.phb').setAttribute('aria-busy',true);const [n,non]=await VISITES.ajoute(m.id,piece,f);change=true;await pelli(z,m,piece);if(non)mot(n?`${non} photo${non>1?'s':''} n’a pas pu être gardée`:'La photo n’a pas pu être gardée. Vérifie la place libre sur ton téléphone.')};
  const e=z.querySelector('[data-ep]');if(e)e.onclick=async()=>{try{const f=await VISITES.fichiers(m.id,plat(m.ville).replace(/[^a-z]+/g,'-'));if(!navigator.canShare({files:f}))return mot('Ce navigateur ne sait pas envoyer ces photos');await navigator.share({files:f,title:'Visite à '+m.ville})}catch(x){if(x.name!=='AbortError')mot('L’envoi a échoué, réessaie')}};
}

/* Tri rapide : un bien à la fois. Garder = favori, écarter = statut Écartée, plus tard = seulement sur cet appareil. */
let TQ=[],TA=[],sigT='';
const aTrier=m=>libre(m)&&passe(m)&&(!Q||trouve(m))&&!actif(moi(m.id));
const fileTri=()=>{const l=trie(D.maisons.filter(m=>aTrier(m)&&!TARD[m.id]));return[...l.filter(m=>!VU[m.id]),...l.filter(m=>VU[m.id])].map(m=>m.id)};
function tri(){
  const z=$('p-tri'),sg=JSON.stringify([F,Q]);if(sg!==sigT){sigT=sg;TQ=[];TA=[]}
  if(!TQ.length)TQ=fileTri();TQ=TQ.filter(id=>{const m=D.maisons.find(x=>x.id===id);return m&&aTrier(m)});
  const m=D.maisons.find(x=>x.id===TQ[0]),n=TQ.length,nt=D.maisons.filter(x=>TARD[x.id]&&aTrier(x)).length,an=TA.length?'<button type="button" class="b" id="tr-an">Annuler</button>':'';
  if(!m){z.innerHTML=`<h1 class="titre">Tri rapide</h1><div class="rien"><b>Tout est trié</b>${nt?`${nMais(nt)} mis de côté pour plus tard.`:'Les prochaines nouveautés viendront ici.'}<div class="pistes">${nt?'<button type="button" class="b plein" id="tr-tard">Reprendre ceux mis de côté</button>':''}<a class="b" href="#suivi">Voir mon suivi</a>${an}</div></div>`;
    if(nt)$('tr-tard').onclick=()=>{for(const x of D.maisons)if(aTrier(x))delete TARD[x.id];ecrit('tard',TARD);tri()};if(an)$('tr-an').onclick=annule;return}
  if(!VU[m.id]){VU[m.id]=new Date().toISOString().slice(0,10);ecrit('vus',VU)}
  const p=photos(m).slice(0,12),c=controle(m).filter(x=>x[0]==='non'||x[0]==='voir').map(x=>x[1]),x=mois(m),tv=travM(m),e=U?.net?possible(region(m)).p-prixT(m):null;let i=0;
  z.innerHTML=`<div class="tr-h"><h1>Tri rapide</h1><span role="status">${n} à trier</span>${an}</div>
  <div class="tr-c" id="tr-c"><div class="tr-p">${p.length?img(p[0],'Photo de '+esc(m.ville),false):'<div class="vide">Pas de photo</div>'}${plaque(m)}<span class="tr-o" data-o="garder">Garder</span><span class="tr-o" data-o="ecarter">Écarter</span>${p.length>1?`<button type="button" class="tr-g" data-tp="-1" aria-label="Photo précédente"></button><button type="button" class="tr-g d" data-tp="1" aria-label="Photo suivante"></button><div class="points">${p.map((_,k)=>`<i${k?'':' class="ici"'}></i>`).join('')}</div>`:''}</div>
  <a class="tr-t" href="#${esc(m.id)}"><span class="l1"><b>${esc(m.ville)}</b><b>${eur(m.prix)}</b></span><span>${esc(bref(m))}</span><span>≈ ${eur(x.t)} par mois${tv.l.length?`, travaux ${entre(tv.net[0],tv.net[1])}`:''}</span>${e==null?'':`<span class="${e>=0?'bon':'non'}">${e>=0?`Dans ton budget, ${eur(e)} de marge`:`${eur(-e)} au-dessus de ton budget`}</span>`}${c.length?`<span>À surveiller : ${esc(c.join(', ').toLowerCase())}</span>`:''}<span class="lien">Voir la fiche</span></a></div>
  <div class="tr-b"><button type="button" data-d="ecarter">${IC.croix}Écarter</button><button type="button" data-d="tard">${IC.horloge}Plus tard</button><button type="button" data-d="garder">${IC.coeur}Garder</button></div>`;
  if(p.length){const im=()=>z.querySelector('.tr-p img');if(im())PHOTOS.ameliore(im(),p[0]);const va=k=>{i=(i+k+p.length)%p.length;const o=im()||z.querySelector('.tr-p .vide'),t=document.createElement('div');t.innerHTML=img(p[i],'Photo '+(i+1),false);o.replaceWith(t.firstChild);PHOTOS.ameliore(im(),p[i]);[...z.querySelectorAll('.points i')].forEach((q,j)=>q.classList.toggle('ici',j===i))};for(const b of z.querySelectorAll('[data-tp]'))b.onclick=()=>va(+b.dataset.tp);
    const s=D.maisons.find(q=>q.id===TQ[1]);if(s&&photos(s)[0])Object.assign(new Image(),{referrerPolicy:'no-referrer',src:photos(s)[0]})}
  for(const b of z.querySelectorAll('[data-d]'))b.onclick=()=>decide(b.dataset.d);if(an)$('tr-an').onclick=annule;glisse($('tr-c'));
}
function decide(d){
  const id=TQ[0],m=D.maisons.find(x=>x.id===id),c=$('tr-c');if(!m||c.dataset.fini)return;c.dataset.fini=1;
  TA.push([id,d,S[id]&&JSON.parse(JSON.stringify(S[id]))]);
  if(d==='garder')note(id,{fav:true},m);else if(d==='ecarter')note(id,{st:'ecartee'},m);else{TARD[id]=new Date().toISOString().slice(0,10);for(const i in TARD)if(!D.maisons.some(x=>x.id===i))delete TARD[i];ecrit('tard',TARD)}
  TQ.shift();const suite=()=>{if(page==='tri')tri()};if(matchMedia('(prefers-reduced-motion:reduce)').matches)return suite();
  c.style.transition='transform .2s ease-in,opacity .2s';c.style.transform=d==='garder'?'translateX(110%) rotate(8deg)':d==='ecarter'?'translateX(-110%) rotate(-8deg)':'translateY(-40px)';c.style.opacity=0;setTimeout(suite,190);
}
function annule(){const [id,d,av]=TA.pop()||[];if(!id)return;if(d==='tard'){delete TARD[id];ecrit('tard',TARD)}else{if(av)S[id]=av;else delete S[id];if(!actif(S[id]))delete R0[id];ecrit('repere',R0);ecrit('suivi',S);nav()}TQ=[id,...TQ.filter(x=>x!==id)];tri()}
/* Glisser à droite pour garder, à gauche pour écarter. Le défilement vertical reste normal. */
function glisse(c){
  let a=null,g=false;const o=k=>c.querySelector(`[data-o="${k}"]`),fin=v=>{if(!a)return;const dx=v?a.dx:0;a=null;if(Math.abs(dx)>90)return decide(dx>0?'garder':'ecarter');c.style.transition='transform .18s';c.style.transform='';for(const k of['garder','ecarter'])o(k).style.opacity=0};
  c.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;a={x:e.clientX,y:e.clientY,dx:0};g=false});
  c.addEventListener('pointermove',e=>{if(!a)return;const dx=e.clientX-a.x,dy=e.clientY-a.y;if(!g){if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy))return;g=true;try{c.setPointerCapture(e.pointerId)}catch{}}a.dx=dx;c.style.transition='none';c.style.transform=`translateX(${dx}px) rotate(${dx/28}deg)`;o('garder').style.opacity=Math.max(0,Math.min(1,dx/90));o('ecarter').style.opacity=Math.max(0,Math.min(1,-dx/90))});
  c.addEventListener('pointerup',()=>fin(true));c.addEventListener('pointercancel',()=>fin(false));
  c.addEventListener('click',e=>{if(g){e.preventDefault();e.stopPropagation();g=false}},true);c.addEventListener('dragstart',e=>e.preventDefault());
}

/* Dossier d'une page, à enregistrer en PDF avec la fenêtre d'impression du navigateur */
let dosT='banque',dosR=false,dosW=true;
function dossier(m){
  const z=$('p-dossier'),B=dosT==='banque',b=budget(m),x=travM(m),tw=B&&dosW&&x.l.length?Math.round(netT(x)/100)*100:0,emp=b.l+tw,f=m.fiche||{},A=flat(m),g=G[m.id],F2=region(m)==='F',an=faitsA(m).annee,ct=contact(m),L=(t,l)=>`<h2>${t}</h2><table><tbody>${l.filter(q=>q&&q[1]).map(([k,v,c])=>`<tr${c?' class="fort"':''}><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`,li=(t,l)=>l.length?`<h2>${t}</h2><ul>${l.map(q=>`<li>${esc(q)}</li>`).join('')}</ul>`:'';
  const bien=[['Type',(A?'Appartement':'Maison')+(m.surface?`, ${m.surface} m² habitables`:'')+(m.chambres?`, ${m.chambres} chambre${m.chambres>1?'s':''}`:'')],['Année',an||f['Année']],['PEB',m.peb&&m.peb+(m.kwh?`, ${m.kwh} kWh/m² par an`:'')],['Terrain',g?.aire&&!A?`${nb(g.aire)} m² au cadastre`:m.terrain],['Électricité',elec(m)&&!/non publié|demander/i.test(elec(m))?elec(m):'Non publiée'],['Revenu cadastral',f.RC],['Inondation',inond(m)&&`Score ${inond(m)}, ${INO[inond(m)]}`],A&&['Charges communes',m.charges!=null?eur(m.charges)+' par mois':'Non publiées']];
  const cond=[`Obtention du crédit${B?'':` : ${eur(Math.round(emp/1000)*1000)}`}, avec un délai à fixer`,/(non|pas) conforme/i.test(elec(m))?'Électricité non conforme : qui paie la mise en conformité ? Sinon, l’acheteur a 18 mois après l’acte':!/conforme/i.test(elec(m))&&'Rapport de contrôle électrique à recevoir avant de signer',F2&&'Attestation de sol (bodemattest) sans pollution connue',F2&&(!an||an<2001)&&!A&&'Attestation amiante à recevoir',F2&&/[CD]/.test(inond(m))&&'Historique d’inondation du bien et scores P et G',faitsA(m).chauf==='mazout'&&'Citerne à mazout : attestation valable',(loue(m)||libreA(m)==='doute')&&'Bail en cours : fin du bail et date de libération par écrit',m.eq?.preemption&&'Droit de préemption signalé',m.eq?.protege&&'Bien protégé : autorisations pour les travaux',F2&&/[EF]/.test(m.peb||'')&&'Obligation de rénover après l’achat, à cause du PEB '+m.peb,A&&'Documents de la copropriété (article 3.94 du Code civil), dont les travaux déjà votés','Renseignements urbanistiques : permis et constructions en règle'].filter(Boolean);
  const co=controle(m).filter(q=>q[0]!=='ok'&&q[1]!=='Prix au m²').map(q=>`${q[1]} : ${q[2]}`),qs=questions(m).filter(([k])=>!(moi(m.id).q||[]).includes(k)).map(([k])=>QU[k][1]),ph=photos(m)[0];
  const sit=U?[['Revenu net du ménage',U.net&&eur(U.net)+' par mois'],['Autres crédits',U.dettes!=null&&eur(U.dettes)+' par mois'],['Mensualité face au revenu',U.net&&`${Math.round((parMois(emp)+(U.dettes||0))/U.net*100)} % avec les autres crédits`],['Acheteurs',(U.nb===2?'Deux personnes':'Une personne')+(U.dep?`, ${U.dep} à charge`:'')],['Autre logement',{non:'Premier achat',ancien:'Aucun aujourd’hui',vend:'En vente',garde:'Conservé',part:'Part, usufruit ou nue-propriété'}[U.bien]]]:[];
  document.title=`Dossier ${B?'banque':'notaire'}, ${m.ville}`;
  z.innerHTML=`<div class="ndos"><p class="act" style="margin:0 0 12px"><a class="b" href="#${esc(m.id)}">${IC.gauche}Retour à la fiche</a></p><h1 class="titre">Dossier en une page</h1><div class="types" style="margin-top:10px">${[['banque','Pour la banque'],['notaire','Pour le notaire']].map(([k,t])=>`<button type="button" data-dt="${k}" aria-pressed="${dosT===k}">${t}</button>`).join('')}</div>${B?`${x.l.length?`<label class="coche"><input type="checkbox" id="ds-w"${dosW?' checked':''}><span>Compter les travaux, ${entre(x.net[0],x.net[1])}</span></label>`:''}${U?.net?`<label class="coche"><input type="checkbox" id="ds-r"${dosR?' checked':''}><span>Ajouter ma situation et mes revenus</span></label>`:''}`:''}<p class="act" style="margin:14px 0 8px"><button type="button" class="b plein" id="ds-p">Enregistrer en PDF</button></p><p class="det" style="margin:0 0 18px">Dans la fenêtre qui s’ouvre, choisis « Enregistrer au format PDF » comme imprimante.</p></div>
  <div class="feu"><header><div><h1>${A?'Appartement':'Maison'} à ${esc(m.ville)}</h1><p>${esc(m.adresse||'Adresse non publiée')}</p><p class="px">${eur(m.prix)}</p><p>${B?'Demande de crédit pour l’achat':'Points à vérifier avant l’offre et le compromis'}, ${new Date().toLocaleDateString('fr-BE',{day:'numeric',month:'long',year:'numeric'})}</p></div>${ph?img(ph,'',false):''}</header>
  <div class="col"><div>${L('Le bien',bien)}${B?li('Travaux prévus',dosW?x.l.map(q=>`${q.nom} : ${entre(q.bas,q.haut)}${q.devis?', sur devis':', estimé'}`):[]):L('Contact',[['Agence',cleA(m)===m.id?'':cleA(m)],['Téléphone',ct.tel],['Adresse mail',ct.mail]])+li('À surveiller ou inconnu',co)}${B&&dosR?L('Ma situation',sit):''}</div>
  <div>${B?L('Plan de financement',[['Prix demandé',eur(m.prix)],prixT(m)>m.prix&&['Parking obligatoire',eur(prixT(m)-m.prix)],['Droits d’enregistrement'+tauxD(m).replace(' %','\u00a0%'),eur(b.d)],['Notaire et acte d’achat, estimés',eur(b.n)],['Acte de crédit, estimé',eur(b.c)],tw&&['Travaux, milieu de la fourchette, primes déduites',eur(tw)],['Total',eur(b.t+tw),1],['Apport',eur(Math.min(K.apport,b.t))],['Crédit demandé',eur(emp),1],['Part du prix empruntée',Math.round(emp/prixT(m)*100)+' %']])+L('Hypothèses du crédit',[['Durée',K.duree+' ans'],['Taux fixe',K.taux.toFixed(2).replace('.',',')+' %'],['Mensualité',eur(parMois(emp)),1]])+(F2&&/[EF]/.test(m.peb||'')?li('À savoir',['Rénovation obligatoire jusqu’au PEB D dans les 6 ans']):''):li('Conditions à prévoir dans l’offre',cond)+li('Questions encore ouvertes',qs)}</div></div>
  <footer>Montants estimés, à confirmer. ${m.perso&&!m.agence?'':'Annonce : '}${esc((m.perso?m.agence:ok(m.agence)||'https://imino.be/fr/publication/'+m.id).replace(/^https:\/\/(www\.)?/,'').split('?')[0].slice(0,90))}</footer></div>`;
  for(const q of z.querySelectorAll('[data-dt]'))q.onclick=()=>{dosT=q.dataset.dt;dossier(m)};if($('ds-w'))$('ds-w').onchange=e=>{dosW=e.target.checked;dossier(m)};if($('ds-r'))$('ds-r').onchange=e=>{dosR=e.target.checked;dossier(m)};$('ds-p').onclick=()=>print();
}

/* Notifications : critères gardés sur l'appareil, envoyés chiffrés */
let AL=lit('alertes',null);
const critA=()=>({neuf:+!!AL.neuf,baisse:+!!AL.baisse,suivi:+!!AL.suivi,t:AL.t||'',ch:AL.besoins&&besoinCh()||0,max:AL.besoins&&U?.net?Object.fromEntries(['F','B','W'].map(g=>[g,Math.round(possible(g).p)])):AL.max?{F:AL.max,B:AL.max,W:AL.max}:null,s:Object.keys(S).filter(id=>actif(S[id])&&S[id].st!=='ecartee').slice(0,60).map(id=>id.slice(0,8)),x:Object.keys(S).filter(id=>S[id].st==='ecartee').slice(-60).map(id=>id.slice(0,8)),r:AL.rappel===0?[]:Object.entries(S).filter(([,x])=>x.st==='visite'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(x.visite||'')&&+new Date(x.visite)>Date.now()).sort((a,b)=>a[1].visite<b[1].visite?-1:1).slice(0,10).map(([id,x])=>[x.visite.slice(0,16),(x.v?.ville||'').slice(0,40),id])});
async function pousseA(force){
  if(!AL?.on||!C.ok||!nuage||!ALERTES.pret())return;const a=await ALERTES.abonne(),t=JSON.stringify([a,critA()]);let h=0;for(const c of t)h=(h*31+c.charCodeAt(0))|0;
  if(!force&&AL.h===h&&AL.u===C.uid)return;await nuage.alerte(AL.id,await ALERTES.scelle({...a,...critA()}));AL.h=h;AL.u=C.uid;ecrit('alertes',AL);
}
function alertes(info){
  const d=$('d-alertes'),h=x=>`<div class="fh"><h2>Notifications</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>${x}`,er=info?`<p class="alerte" role="alert">${info}</p>`:'';
  if(!ALERTES.possible())return d.innerHTML=h(IOS&&!SEUL?'<p>Sur iPhone, il faut d’abord installer le site : dans Safari, touche Partager, puis « Sur l’écran d’accueil ». Ouvre-le ensuite depuis l’icône et reviens ici.</p>':'<p>Ce navigateur ne sait pas recevoir de notifications.</p>');
  if(!ALERTES.pret())return d.innerHTML=h('<p>L’envoi n’est pas encore réglé. Il manque la clé du site.</p>');
  if(!C.ok)return d.innerHTML=h('<p>Il faut un compte pour recevoir des notifications : c’est lui qui garde ton abonnement, chiffré.</p><p class="act"><button type="button" class="b plein" data-compte>Me connecter</button></p>');
  const a=AL||{neuf:1,baisse:1,suivi:1,rappel:1,besoins:U?.net?1:0},on=!!AL?.on;
  d.innerHTML=h(`<p class="sous">À chaque mise à jour du radar, d’habitude une fois par jour.</p>${er}<div class="crit">${[['neuf','Nouveaux biens',''],['baisse','Baisses de prix',''],['suivi','Mes biens suivis','Prix, ou bien plus disponible'],['rappel','Mes visites','Un rappel la veille, en fin de journée'],...(U?.net||besoinCh()?[['besoins','Seulement dans mon budget et mes besoins',[U?.net&&`jusqu’à ${eur(possible('F').p)} en Flandre`,besoinCh()&&besoinCh()+' chambres'].filter(Boolean).join(', ')]]:[])].map(([k,t,x])=>`<label class="coche"><input type="checkbox" data-al="${k}"${a[k]??k==='rappel'?' checked':''}><span><b>${t}</b>${x?`<br><small>${x}</small>`:''}</span></label>`).join('')}</div>
  <p class="fg">Type de bien</p><div class="seg">${[['','Les deux'],['maison','Maisons'],['appart','Appartements']].map(([k,t])=>`<button type="button" class="puce" data-at="${k}" aria-pressed="${(a.t||'')===k}">${t}</button>`).join('')}</div>
  <p class="act" style="margin-top:22px"><button type="button" class="b plein" id="al-on">${on?'Enregistrer':'Activer sur cet appareil'}</button>${on?'<button type="button" class="b" id="al-es">Tester l’affichage</button><button type="button" class="b" id="al-off">Désactiver</button>':''}</p>
  <p class="det">Tes critères partent chiffrés. Seul le script d’envoi du site peut les lire, et rien ne s’affiche dans son journal public.</p>`);
  const lire=()=>{for(const i of d.querySelectorAll('[data-al]'))a[i.dataset.al]=+i.checked};
  for(const b of d.querySelectorAll('[data-at]'))b.onclick=()=>{a.t=b.dataset.at;for(const o of d.querySelectorAll('[data-at]'))o.setAttribute('aria-pressed',o===b)};
  $('al-on').onclick=async e=>{e.target.disabled=true;lire();const p=await Notification.requestPermission();
    if(p!=='granted')return alertes(p==='denied'?'Les notifications sont bloquées pour ce site. Touche l’icône à gauche de l’adresse, puis Autorisations, et autorise les notifications.':'Il faut autoriser les notifications pour continuer.');
    const av=AL;AL={...a,on:1,id:AL?.id??crypto.getRandomValues(new Uint8Array(1))[0]%8};
    try{await pousseA(true);ecrit('alertes',AL);alertes();mot(on?'Critères enregistrés':'Notifications activées');if(!on)ALERTES.essai().catch(()=>{})}
    catch(x){AL=av;alertes(x.code==='permission-denied'?'La base refuse l’abonnement : ses règles ne sont pas à jour.':navigator.brave||/push service/i.test(x.message)?'Brave bloque les notifications par défaut. Dans Brave, ouvre Paramètres, puis « Confidentialité et sécurité », et active « Utiliser les services Google pour la messagerie push ». Relance Brave et réessaie.':'L’activation a échoué. Vérifie ton réseau et réessaie.')}};
  if(on){$('al-es').onclick=()=>ALERTES.essai().catch(()=>mot('L’affichage a échoué'));$('al-off').onclick=async e=>{e.target.disabled=true;try{await nuage.alerte(AL.id,null);await ALERTES.coupe().catch(()=>{});AL=null;localStorage.removeItem('alertes');alertes();mot('Notifications désactivées')}catch{alertes('La désactivation a échoué. Réessaie.')}}}
}
/* Maisons, appartements ou les deux */
const blocTypes=(l,v=F.type||'')=>[['','Tout'],['maison','Maisons'],['appart','Appartements']].map(([k,t])=>`<button type="button" data-type="${k}" aria-pressed="${v===k}">${t} <span>${l.filter(m=>!k||flat(m)===(k==='appart')).length}</span></button>`).join('');
function barre(){
  const x=$('barre').scrollLeft,n=nF();
  $('types').innerHTML=blocTypes(D.maisons.filter(m=>libre(m)&&moi(m.id).st!=='ecartee'));
  $('barre').innerHTML=`<button type="button" class="puce${n?' actif':''}" data-filtres>${IC.filtre}Filtres${n?' ('+n+')':''}</button><select class="puce" id="tri" aria-label="Trier">${Object.entries(TRI).filter(([k])=>k!=='route'||W).map(([k,v])=>`<option value="${k}"${(F.tri||'score')===k?' selected':''}>${v}</option>`).join('')}</select>${F.tri==='moi'?'<button type="button" class="puce" data-poids>Régler ma note</button>':''}${E.map((e,i)=>{const g=F;F={...e.f,neuf:true};const k=D.maisons.filter(passe).length;F=g;return `<button type="button" class="puce mien" data-rech="${i}" aria-pressed="${memeF(F,e.f)}">${esc(e.n)}${k?`<b>${k} nouveau${k>1?'x':''}</b>`:''}</button>`}).join('')}<button type="button" class="puce" data-f="neuf" aria-pressed="${!!F.neuf}">Nouveautés</button><button type="button" class="puce" data-f="nonvu" aria-pressed="${!!F.nonvu}"${Object.keys(VU).length||F.nonvu?'':' hidden'}>Pas encore vues</button><button type="button" class="puce" data-f="baisse" aria-pressed="${!!F.baisse}">Prix baissés</button><button type="button" class="puce" data-f="nego" aria-pressed="${!!F.nego}"${F.type==='appart'&&!F.nego?' hidden':''}>À négocier</button>`+(F.type==='maison'?'':`<button type="button" class="puce" data-sansg aria-pressed="${F.imm==='sansg'}">Sans grand immeuble</button>`);
  $('barre').scrollLeft=x;
}
const nMais=n=>{const w=MOTS[F.type||''];return n>1?n+' '+w[1]:n?'1 '+w[0]:w[2]};
function resultat(n){
  const a=actifs().filter(c=>!FIL[c].vite),t=D.maisons.filter(m=>libre(m)&&moi(m.id).st!=='ecartee'&&(!F.type||FIL.type.ok(m))).length;
  $('res').innerHTML=`<div class="tl"><p role="status"><b>${nMais(n)}</b>${F.indispo||!(autres().length||Q)?'':` sur ${t}`}</p><a class="b tri-b" href="#tri">Trier un par un</a><span class="vues" role="group" aria-label="Affichage"><button type="button" data-dense="" aria-pressed="${!DENSE}" aria-label="Grandes photos">${IC.grand}</button><button type="button" data-dense="1" aria-pressed="${DENSE}" aria-label="Liste compacte">${IC.lignes}</button></span></div>${a.length?`<div>${a.map(c=>`<button type="button" class="ote" data-ote="${c}" aria-label="Retirer le filtre : ${esc(FIL[c].t())}">${esc(FIL[c].t())}${IC.croix}</button>`).join('')}${a.length>1?'<button type="button" class="ote tout" data-raz>Tout effacer</button>':''}</div>`:''}`;
}
/* Quand rien ne passe : quel filtre retirer pour revoir des annonces ? */
function vide(){
  const l=actifs(),compte=g=>[g,avec(Object.fromEntries(g.flatMap(c=>FIL[c].k).map(k=>[k,undefined]))).length],tri=x=>x.map(compte).filter(y=>y[1]).sort((y,z)=>z[1]-y[1]).slice(0,3);
  let a=tri(l.map(c=>[c]));if(!a.length)a=tri(l.flatMap((c,i)=>l.slice(i+1).map(e=>[c,e])));
  return `<div class="rien" style="grid-column:1/-1"><b>${MOTS[F.type||''][2]} ne passe ces filtres</b>${a.length?'Pour en revoir, retire :':Q&&!actifs().length?'Vérifie le nom de la commune ou de la rue.':'Il faut en retirer plusieurs, ou repartir de zéro.'}<div class="pistes">${a.map(([g,n])=>`<button type="button" class="b" data-ote="${g.join(' ')}">${g.map(c=>`« ${esc(FIL[c].t())} »`).join(' et ')} : ${nMais(n)}</button>`).join('')}<button type="button" class="b" data-raz>Tout effacer</button></div></div>`;
}
/* Recherche : sans accents, et les noms français des communes flamandes marchent aussi. */
let Q='';const FR={alost:'aalst',hal:'halle',termonde:'dendermonde',grammont:'geraardsbergen',tubeke:'tubize',vilvorde:'vilvoorde',lennik:'lennik'};
const plat=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const trouve=m=>{const t=plat(m.ville+' '+(m.adresse||''));return Q.split(/\s+/).every(w=>t.includes(w)||(FR[w]&&t.includes(FR[w])))};
/* Par paquets : la page reste courte et rapide. Le nombre affiché survit au retour d'une fiche, pas à un nouveau tri. */
let montre=24,sigL='';
/* L'app s'ouvre sur Tout plutôt que sur les appartements, pour montrer la maison du jour. Sauf si le profil ne cherche que des appartements. */
function surTout(){if(F.type!=='appart'||U?.type==='appart')return false;delete F.type;ecrit('filtres',F);return true}
/* La maison du widget : la mieux notée du dernier mail, « À négocier » après les autres. Celles que tu as écartées passent leur tour. */
function maisonDuJour(){const l=(D.radar||D.maisons).filter(m=>!flat(m)&&m.vu===D.mail&&libre(m)&&moi(m.id).st!=='ecartee');return l.sort((a,b)=>(a.tier==='N')-(b.tier==='N')||b.score-a.score)[0]}
/* L'appartement du jour : le mieux noté des nouveaux du jour. Il n'en arrive pas tous les jours : sinon, un autre chaque jour parmi les 14 mieux notés. */
function appartDuJour(){
  const l=(D.radar||D.maisons).filter(m=>flat(m)&&libre(m)&&photos(m).length).sort((a,b)=>b.score-a.score||a.prix-b.prix||(a.id<b.id?-1:1)),ok=m=>moi(m.id).st!=='ecartee',n=l.find(m=>neuve(m)&&ok(m));if(n)return n;
  const t=l.slice(0,14),j=Math.round(Date.parse(D.app||D.mail)/864e5)||0;for(let i=0;i<t.length;i++){const m=t[(j+i)%t.length];if(ok(m))return m}
}
function liste(){
  etalonne();barre();changements();const l=trie(D.maisons.filter(m=>passe(m)&&(!Q||trouve(m)))),sg=JSON.stringify([F,Q]);if(sg!==sigL){sigL=sg;montre=24}
  /* Toujours en tête, quels que soient les filtres, le tri ou l'affichage : la maison dans Maisons, l'appartement dans Appartements, les deux dans Tout. Seule une recherche les retire. */
  const unes=Q?[]:[F.type!=='appart'&&maisonDuJour(),F.type!=='maison'&&appartDuJour()].filter(Boolean);
  $('une').className=unes.length>1?'tetes':'';$('une').innerHTML=unes.map(m=>carteM(m,true)).join('');
  const reste=l.filter(m=>!unes.includes(m));$('grille').className='grille'+(DENSE?' dense':'');$('grille').dataset.n=reste.length;$('grille').innerHTML=reste.slice(0,montre).map(m=>DENSE?ligneM(m):carteM(m)).join('')+(reste.length>montre?`<div class="encore"><button type="button" class="b" id="l-plus">Voir ${Math.min(24,reste.length-montre)} biens de plus</button><small>${montre} affichés sur ${reste.length}</small></div>`:'');
  if(!l.length)$('grille').innerHTML=vide();resultat(l.length);
}
/* Ce qui a changé sur les maisons suivies, par rapport au repère gardé dans ce navigateur */
function changements(){
  const o=[],bientot=Date.now()+2*864e5;let ajout=false;
  for(const [id,s] of Object.entries(S)){if(!actif(s)||s.st==='ecartee')continue;const m=D.maisons.find(x=>x.id===id),r=R0[id],nom=esc(m?.ville||s.v?.ville||'Un bien');
    if(!m){if(r&&!r.x)o.push([id,`<b>${nom}</b> n’est plus dans le radar`,false]);continue}
    if(!r){R0[id]=repere(m);ajout=true;continue}
    if(m.prix!==r.p)o.push([id,`<b>${nom}</b> ${m.prix<r.p?'baisse':'monte'} de ${eur(r.p)} à ${eur(m.prix)}`,true]);
    if((m.dispo||'AVAILABLE')!==r.d)o.push([id,`<b>${nom}</b> : ${esc(genre(m,DISPO[m.dispo]||'Disponible').toLowerCase())}`,true]);
    if(s.st==='visite'&&s.visite&&+new Date(s.visite)>Date.now()&&+new Date(s.visite)<bientot)o.push([id,`Visite à <b>${nom}</b> ${esc(quand(s.visite))}`,true,true]);
  }
  for(const [id,s] of Object.entries(S)){const j=s.ct?Math.floor((Date.now()-new Date(s.ct))/864e5):0,m=D.maisons.find(x=>x.id===id);if(j>=3&&m&&libre(m)&&(!s.st||s.st==='contacter'))o.push([id,`Une réponse pour <b>${esc(m.ville)}</b> ? Message préparé il y a ${j} jours`,true,true])}
  if(ajout)ecrit('repere',R0);
  $('nouv').innerHTML=o.length?`<h2>${o.every(x=>x[3])?'À ne pas oublier':'Du nouveau dans ton suivi'}</h2><ul>${o.map(([id,t,l])=>`<li>${l?`<a href="#${esc(id)}">${t}</a>`:t}</li>`).join('')}</ul>${o.every(x=>x[3])?'':'<button type="button" class="b" data-vu>C’est vu</button>'}`:'';
}
/* Explication d'une note, ouverte en appuyant dessus.
   La note des maisons vient du mail : on dit ce que vaut chaque critère, sans les points, car leur détail ferait deviner un trajet privé. */
const PTS={m2:['Prix au m²',25],peb:['PEB',20],gare:['Gare ou métro',15],ext:['Jardin, terrasse ou balcon',12],park:['Parking',10],taille:['Surface et chambres',10],acces:['Étage et ascenseur',8]},
  PERTES={charges:'Charges élevées',inond:'Risque d’inondation',renover:'À rafraîchir ou rénover',cop:'Travaux de copropriété cités',louee:'Loué actuellement'},NIVN={bien:'Bien',moyen:'Moyen',faible:'Faible',info:'Pas connu',neutre:'Compté',retire:'Points retirés'};
const kmT=x=>String(x).replace('.',',')+' km',pcT=x=>x.p>=0?`${nb(x.p)} % au-dessus de la médiane de la commune`:`${nb(-x.p)} % sous la médiane de la commune`;
function faitNote(m,k){const x=m2(m),t=v=>v==null?'':String(v);
  return{prix:eur(m.prix),m2:m.surface?eur(m.prix/m.surface)+'/m²'+(x?', '+pcT(x):''):'',mois:'≈ '+eur(mois(m).t)+' par mois',route:enVoiture(m),peb:m.peb?'PEB '+m.peb:'',surf:m.surface?m.surface+' m²':'',jardin:m.jardin?.ok?t(m.jardin.t):m.terrasse?.ok?t(m.terrasse.t):t(m.jardin?.t),park:t(m.parking?.t),sec:inond(m)&&'Score '+inond(m),gare:m.gare!=null?`À ${kmT(m.gare)}${m.gareNom?', '+m.gareNom:''}`:'',
    taille:[m.surface&&m.surface+' m²',m.chambres&&m.chambres+(m.chambres>1?' chambres':' chambre')].filter(Boolean).join(', '),ext:[m.jardin,m.terrasse].filter(v=>v?.ok).map(v=>v.t).join(', ')||t(m.terrasse?.t||m.jardin?.t),acces:[m.etage==null?'Étage non publié':m.etage?m.etage+(m.etage>1?'e':'er')+' étage':'Rez',m.lift?'avec ascenseur':m.lift===false?'sans ascenseur':''].filter(Boolean).join(', ')}[k]||''}
/* Du plus lourd au plus léger dans la note du mail */
function critMail(m){
  const l=[],p=(nom,niv,t)=>l.push([nom,niv,t]),x=m2(m),a=auto(m),s=m.surface||0,c=m.chambres||0,g=(m.jardin?.ok&&parseInt(String(m.terrain||'').replace(/\D*([\d\s.]*).*/,'$1').replace(/\D/g,''))>=200)?2:0,tl=(c>3?5:c===3?4:2)+(s>=120?3:s>=100?2:1)+g,sc=scores(m),i=inond(m);
  p('Trajet en voiture',a?(mn(a.s)<=20?'bien':mn(a.s)<=30?'moyen':'faible'):'neutre',a?enVoiture(m)+' vers ton lieu de travail':'Ajoute ton lieu de travail dans les réglages pour voir le temps ici');
  p('Gare proche',m.gare==null?'info':m.gare<=1.5?'bien':m.gare<=3?'moyen':'faible',faitNote(m,'gare')||'Distance absente de la fiche');
  p('PEB',!m.peb?'info':/^[AB]/.test(m.peb)?'bien':m.peb==='C'?'moyen':'faible',faitNote(m,'peb')||'Non publié');
  p('Parking',!m.parking?'info':m.parking.ok?'bien':'moyen',faitNote(m,'park')||(m.parking?'À vérifier':'Non décrit sur la fiche'));
  p('Surface, chambres et jardin',!s?'info':tl>=8?'bien':tl>=6?'moyen':'faible',[faitNote(m,'taille'),m.jardin?.ok?'jardin confirmé':'jardin à vérifier'].filter(Boolean).join(', '));
  p('Prix total',m.total?'neutre':'info',m.total?eur(m.total)+' droits compris. Plus il est bas, plus la note monte':'Non calculé');
  p('Prix au m²',!x?'info':x.p<=-5?'bien':x.p<=5?'moyen':'faible',x?pcT(x).replace(/^./,z=>z.toUpperCase()):'Pas assez de biens comparables');
  p('Inondation',!sc||sc.src==='carte'?'info':i==='A'?'bien':'retire',!sc?'Aucun score publié, donc aucun point retiré. À vérifier':sc.src==='carte'?`Absent de l’annonce, donc pas compté. La carte officielle donne ${i}`:i==='A'?'Score A, aucun point retiré':`Score ${i}, ${INO[i]}`);
  return l;
}
const ligneN=(nom,val,det,cl,jg)=>`<li><p class="no"><b>${esc(nom)}</b><strong${cl?` class="${cl}"`:''}>${esc(val)}</strong></p>${jg==null?'':`<div class="jg" aria-hidden="true"><i style="width:${Math.round(jg*100)}%"></i></div>`}${det?`<p class="det">${esc(det)}</p>`:''}</li>`;
/* Points entiers dont la somme donne la note affichée */
function entiers(l,total){const o=l.map(x=>Math.floor(x));let r=total-o.reduce((a,b)=>a+b,0);for(const i of l.map((x,i)=>i).sort((a,b)=>l[b]-o[b]-l[a]+o[a])){if(r<1)break;o[i]++;r--}return o}
function expliqueNote(m,q){
  const moiN=q==='moi',n=moiN?maNote(m):+m.score,tete=`<div class="fh"><h2>${moiN?'Ma note':flat(m)?'Note calculée':'Note du radar'} : ${n} / 100</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>`;let h;
  if(moiN){
    const l=partsNote(m),c=l.filter(o=>!o.non).sort((a,b)=>b.pt-a.pt),e=entiers(c.map(o=>o.pt),n),non=l.filter(o=>o.non),
      dit={prix:v=>eur(-v),m2:v=>eur(-v)+'/m²',mois:v=>eur(-v)+' par mois',route:v=>duree(mn(-v)),peb:v=>'PEB '+PEB[-v],surf:v=>v+' m²',gare:v=>kmT(-v)};
    h=`<p class="sous">Chaque critère compare ce bien aux autres biens disponibles ici, maisons et appartements. Tes réglages décident de son poids.</p><ul class="nl">${c.map((o,i)=>ligneN(o.nom,`${e[i]} sur ${Math.round(o.max)}`,[faitNote(m,o.k),dit[o.k]?`tous les points à ${dit[o.k](o.b)}, aucun à ${dit[o.k](o.a)}`:''].filter(Boolean).join(' : '),'',o.f)).join('')}</ul>
      ${non.length?`<p class="det">Pas comptés : ${non.map(o=>`${o.nom.toLowerCase().replace('peb','PEB')} (${o.k==='route'&&!W?'lieu de travail à ajouter':{zero:'mis à 0 dans tes réglages',info:'info absente',egal:'pareil partout'}[o.non]})`).join(', ')}.</p>`:''}
      ${m.perso?'':`<p class="det">${flat(m)?'La note calculée':'La note du radar'} est de ${+m.score} : elle suit les mêmes règles pour tous, sans tes réglages.</p>`}
      <div class="fa">${m.perso?'':`<button type="button" class="b" data-note="radar">Voir l’autre note</button>`}<button type="button" class="b plein" data-poids>Changer mes priorités</button></div>`;
  }else{
    const t=m.det,pert=t?Object.keys(PERTES).filter(k=>t[k]<0):[];
    h=(flat(m)?t?`<p class="sous">Elle additionne sept critères, pour un total de 100, puis retire des points pour les soucis.</p><ul class="nl">${Object.entries(PTS).sort((a,b)=>t[b[0]]/b[1][1]-t[a[0]]/a[1][1]).map(([k,[nom,mx]])=>ligneN(nom,`${t[k]} sur ${mx}`,faitNote(m,k),'',Math.max(0,Math.min(1,t[k]/mx)))).join('')}${pert.map(k=>ligneN(PERTES[k],'− '+-t[k],k==='charges'?(t.est?`Non publiées, estimées à ${eur(t.est)} par mois`:eur(m.charges)+' par mois'):k==='inond'?'Score '+PIRE(m.inond?.p,m.inond?.g):'','ko')).join('')}</ul>`:'<p class="sous">Le détail arrive à la prochaine mise à jour des annonces.</p>'
      :`<p class="sous">Calculée dans le mail du ${jour(m.vu)}. Les critères sont rangés du plus important au moins important.</p><ul class="nl">${critMail(m).map(([a,b,c])=>ligneN(a,NIVN[b],c,{bien:'ok',moyen:'moy',faible:'ko',retire:'ko'}[b]||'')).join('')}</ul>${critMail(m).some(c=>c[1]==='info')?'<p class="det">Une info absente ne donne pas zéro : le radar met quelques points par défaut. C’est une bonne question pour l’agence.</p>':''}<p class="det">Le trajet compte à partir d’un repère privé. C’est pour ça que les points exacts ne sont pas affichés.</p>`)
      +`<p class="det">${P?`Ma note est de ${maNote(m)} : elle compare ce bien aux autres et suit tes priorités.`:'Tu peux aussi créer ta propre note, avec ce qui compte pour toi.'}</p><div class="fa">${P?'<button type="button" class="b plein" data-note="moi">Voir ma note en détail</button>':'<button type="button" class="b plein" data-poids>Créer ma note</button>'}</div>`;
  }
  $('d-pourquoi').innerHTML=tete+h;
}
function poids(){
  const p=P||POIDS0;$('d-note').innerHTML=`<div class="fh"><h2>Ma note</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div><p class="sous">Donne plus de poids à ce qui compte pour toi. À 0, le critère est ignoré.</p>${CRIT.filter(([k])=>k!=='route'||W).map(([k,t])=>`<label class="cur"><span>${t}<b id="w-${k}">${+p[k]}</b></span><input type="range" min="0" max="5" step="1" value="${+p[k]}" data-w="${k}"></label>`).join('')}${W?'':'<p class="det">Ajoute ton lieu de travail dans les réglages pour compter aussi le trajet.</p>'}<div class="fa"><button type="button" class="b" id="w-raz">Par défaut</button><button type="button" class="b plein" data-ferme>Voir le classement</button></div>`;
  if(!P){P={...POIDS0};ecrit('poids',P)}
  for(const i of $('d-note').querySelectorAll('[data-w]'))i.oninput=()=>{P[i.dataset.w]=+i.value;$('w-'+i.dataset.w).textContent=i.value;ecrit('poids',P);change=true};
  $('w-raz').onclick=()=>{P={...POIDS0};ecrit('poids',P);change=true;poids()};
}
/* Mode visite */
function visite(m){
  const v=()=>moi(m.id).vis||{},garde=x=>{const n={...v(),...x};for(const k of['c','p'])if(n[k]&&!Object.keys(n[k]).length)delete n[k];if(!n.n)delete n.n;note(m.id,{vis:Object.keys(n).length?n:null},m);change=true};
  $('d-visite').innerHTML=`<div class="fh"><h2>Visite à ${esc(m.ville)}</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div><p class="sous">${esc(m.adresse||'')}</p>
  <p class="fg">Impression générale</p><div class="seg">${[1,2,3,4,5].map(n=>`<button type="button" class="puce" data-n="${n}" aria-pressed="${v().n===n}" aria-label="${n} sur 5">${n}</button>`).join('')}</div>
  ${VIS.map(([g,l])=>`<p class="fg">${g}</p>${l.map(([k,t])=>`<div class="ctl" role="group" aria-label="${esc(t)}"><span>${esc(t)}</span>${[[1,'Bon'],[2,'Moyen'],[3,'Souci']].map(([n,x])=>`<button type="button" data-k="${k}" data-n2="${n}" aria-pressed="${v().c?.[k]===n}">${x}</button>`).join('')}</div>`).join('')}`).join('')}
  <p class="fg">Pièce par pièce</p>${PIECES.map(([k,t])=>`<label class="ch">${t}<textarea rows="2" data-p="${k}">${esc(v().p?.[k]||'')}</textarea></label><div data-pel="${k}"></div>`).join('')}<p class="det">Tes photos restent sur cet appareil : elles ne sont ni synchronisées ni partagées avec la liste commune.</p>
  <div class="fa"><button type="button" class="b plein" data-ferme>Terminer</button></div>`;
  const q=x=>$('d-visite').querySelectorAll(x);
  for(const b of q('[data-n]'))b.onclick=()=>{const n=v().n===+b.dataset.n?0:+b.dataset.n;garde({n});for(const o of q('[data-n]'))o.setAttribute('aria-pressed',+o.dataset.n===n)};
  for(const b of q('[data-k]'))b.onclick=()=>{const c={...v().c},n=+b.dataset.n2;if(c[b.dataset.k]===n)delete c[b.dataset.k];else c[b.dataset.k]=n;garde({c});for(const o of q(`[data-k=${b.dataset.k}]`))o.setAttribute('aria-pressed',c[b.dataset.k]===+o.dataset.n2)};
  for(const z of q('[data-pel]'))pelli(z,m,z.dataset.pel);
  for(const t of q('[data-p]'))t.oninput=()=>{const p={...v().p};if(t.value.trim())p[t.dataset.p]=t.value;else delete p[t.dataset.p];garde({p})};
}
/* Partager une sélection : seulement les identifiants des maisons, rien de personnel */
async function partage(ids,titre){const n=ids.length;ids=ids.filter(id=>!D.maisons.find(m=>m.id===id)?.perso);if(!ids.length)return mot('Les biens ajoutés à la main ne se partagent qu’avec une liste commune.');if(ids.length<n)mot('Les biens ajoutés à la main ne sont pas dans ce lien.');const u=location.origin+location.pathname+'#selection='+ids.join(',');try{if(navigator.share)await navigator.share({title:titre,url:u});else{await navigator.clipboard.writeText(u);mot('Lien copié')}}catch(e){if(e.name!=='AbortError')mot('Le partage a échoué, réessaie')}}
function selection(){
  const ids=[...new Set((/^#selection=([0-9a-f,-]+)$/.exec(location.hash)?.[1]||'').split(','))].filter(x=>/^[0-9a-f-]{36}$/.test(x)).slice(0,12),l=ids.map(id=>D.maisons.find(m=>m.id===id)).filter(Boolean),abs=ids.length-l.length;
  $('p-selection').innerHTML=`<h1 class="titre">Sélection partagée</h1><p class="sous">${l.length} bien${l.length>1?'s':''} choisi${l.length>1?'s':''} pour toi.${abs?` ${abs} autre${abs>1?'s ne sont':' n’est'} plus en ligne.`:''}</p><p class="act" style="margin:8px 0 22px">${l.length>1&&l.length<4?'<button type="button" class="b plein" id="s-cmp">Les comparer</button>':''}${l.length?'<button type="button" class="b" id="s-fav">Tout ajouter à mon suivi</button>':''}<a class="b" href="#">Voir toute la liste</a></p><div class="grille">${l.map(m=>carteM(m)).join('')}</div>`;
  if($('s-cmp'))$('s-cmp').onclick=()=>{choix=l.map(m=>m.id);ecrit('comparer',choix);location.hash='comparer'};
  if($('s-fav'))$('s-fav').onclick=()=>{for(const m of l)note(m.id,{fav:true},m);selection();mot('Ajoutés à ton suivi')};
}
/* Marché : un échantillon, les biens que le radar a retenus */
let marcheT='';
const COMMUNE={21001:'Anderlecht',23002:'Asse',23003:'Beersel',23016:'Dilbeek',23024:'Gooik',23025:'Grimbergen',23027:'Halle',23044:'Liedekerke',23077:'Sint-Pieters-Leeuw',23094:'Zaventem',25105:'Tubize',41002:'Aalst',41011:'Denderleeuw',41024:'Haaltert',41034:'Lede',41048:'Ninove',41082:'Erpe-Mere',42004:'Buggenhout',42006:'Dendermonde',42011:'Lebbeke'};
const commune=m=>/Grembergen|Dendermonde/.test(m.ville+(m.adresse||''))?'Dendermonde':COMMUNE[m.ins]||m.ville.replace(/ \(.*/,'');
function marche(){
  const ty=marcheT||(F.type==='appart'?'appart':'maison'),ap=ty==='appart',[un,des]=MOTS[ty],l=(D.radar||D.maisons).filter(m=>libre(m)&&flat(m)===ap),g={},f=[...D.maisons.filter(m=>m.fin&&m.enligne),...(D.archives||[])].filter(m=>flat(m)===ap),dj=f.map(m=>Math.round((new Date(m.fin)-new Date(m.enligne))/864e5)),nbB=l.filter(baisse).length,n0=x=>x==null?'':nb(x);
  for(const m of l)(g[commune(m)]??=[]).push(m);
  $('p-marche').innerHTML=`<h1 class="titre">Le marché</h1><div class="types" id="m-types" role="group" aria-label="Type de bien">${['maison','appart'].map(k=>`<button type="button" data-m="${k}" aria-pressed="${k===ty}">${k==='appart'?'Appartements':'Maisons'}</button>`).join('')}</div><p class="sous">Calculé sur les ${l.length} ${des} du radar encore disponibles. C’est un échantillon choisi, pas tout le marché.</p>
  <div class="faits"><div><b>${eur(mediane(l.map(m=>m.prix)))}</b><span>prix médian</span></div><div><b>${n0(mediane(l.map(m=>m.surface&&m.prix/m.surface)))} €</b><span>par m², médiane</span></div><div><b>${n0(mediane(l.filter(m=>m.enligne).map(age)))} jours</b><span>en vente, médiane</span></div><div><b>${nbB} sur ${l.length}</b><span>ont baissé leur prix</span></div><div><b>${f.length}</b><span>${ap?'partis':'parties'} depuis le 23 décembre</span></div><div><b>${dj.length>4?nb(mediane(dj))+' jours':'Trop tôt'}</b><span>pour partir, médiane</span></div></div>
  <div class="tab"><table class="mar"><thead><tr><th scope="col">Commune</th><th scope="col">Nombre</th><th scope="col">Prix médian</th><th scope="col">€/m²</th><th scope="col">Jours</th></tr></thead><tbody>${Object.entries(g).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).map(([c,v])=>`<tr><th scope="row">${esc(c)}</th><td>${v.length}</td><td>${n0(mediane(v.map(m=>m.prix)))} €</td><td>${n0(mediane(v.map(m=>m.surface&&m.prix/m.surface)))}</td><td>${n0(mediane(v.filter(m=>m.enligne).map(age)))}</td></tr>`).join('')}</tbody></table></div><p class="det">Avec une ou deux annonces, une médiane ne dit pas grand-chose. Le délai de départ s’affichera après 5 départs. Une annonce retirée n’est pas toujours une vente.</p>`;
  for(const b of $('m-types').querySelectorAll('button'))b.onclick=()=>{marcheT=b.dataset.m;marche()};
}
function filtres(){
  const L=D.maisons,arr=(l,p)=>[Math.floor(Math.min(...l)/p)*p,Math.ceil(Math.max(...l)/p)*p],[lo,hi]=arr(L.map(m=>m.prix),1e4),[mlo,mhi]=arr(L.map(m=>mois(m).t),50),d=$('d-filtres'),q='<i></i>',N=16;
  const seg=(k,o)=>`<div class="seg">${o.map(([v,t])=>`<button type="button" class="puce" data-k="${k}" data-v="${v}">${t}${q}</button>`).join('')}</div>`,tog=o=>`<div class="seg">${o.map(([k,t])=>`<button type="button" class="puce" data-b="${k}">${t}${q}</button>`).join('')}</div>`;
  const par={};for(const m of L)if(libre(m))par[commune(m)]=(par[commune(m)]||0)+1;for(const c of F.com||[])par[c]??=0;
  const cs=Object.keys(par).sort((a,b)=>par[b]-par[a]||a.localeCompare(b)),coupeC=cs.length>10?8:cs.length;
  d.innerHTML=`<div class="fh"><h2>Filtres</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>
  <div id="f-rech"></div>
  <p class="fg" style="margin-top:8px">Type de bien</p>${seg('type',[['','Tout'],['maison','Maisons'],['appart','Appartements']])}
  <div class="cur"><span>Prix<b id="o-prix"></b></span><div class="duo"><div class="hist" aria-hidden="true">${'<i></i>'.repeat(N)}</div><input type="range" id="i-pmin" aria-label="Prix minimum" min="${lo}" max="${hi}" step="5000" value="${F.pmin||lo}"><input type="range" id="i-prix" aria-label="Prix maximum" min="${lo}" max="${hi}" step="5000" value="${F.prix||hi}"></div></div>
  <label class="cur"><span>Coût par mois au plus<b id="o-mois"></b></span><input type="range" id="i-mois" min="${mlo}" max="${mhi}" step="50" value="${F.mois||mhi}"></label><p class="det" style="margin-top:4px">Crédit, précompte, chauffage, charges communes${K.assur.non?'':' et assurances'}, avec ${eur(K.apport)} d’apport sur ${K.duree} ans. Réglable sur une fiche.</p>
  ${U?.net?`<p class="fg">Ton profil</p>${tog([['pos','Dans mon budget']])}<p class="det">Jusqu’à ${eur(possible('F').p)} en Flandre, ${eur(possible('B').p)} à Bruxelles et ${eur(possible('W').p)} en Wallonie.</p>`:''}
  ${W?`<label class="cur"><span>Trajet en heure de pointe<b id="o-route"></b></span><input type="range" id="i-route" min="10" max="60" step="5" value="${F.route||60}"></label>`:''}
  <p class="fg">Communes</p><div class="seg" id="f-com">${cs.map((c,i)=>`<button type="button" class="puce" data-co="${esc(c)}"${i>=coupeC&&!F.com?.includes(c)?' hidden':''}>${esc(c)}${q}</button>`).join('')}${cs.length>coupeC?`<button type="button" class="puce plus" id="f-plus">Toutes les communes</button>`:''}</div>
  <p class="fg">Chambres</p>${seg('ch',[['','Toutes'],[2,'2 et +'],[3,'3 et +'],[4,'4 et +']])}
  <p class="fg">Surface</p>${seg('surf',[['','Toutes'],[100,'100 m² et +'],[120,'120 m² et +'],[150,'150 m² et +'],[180,'180 m² et +']])}
  <p class="fg">PEB</p>${seg('peb',[['','Tous'],['B','B ou mieux'],['C','C ou mieux'],['D','D ou mieux']])}
  <p class="fg">Confort</p>${tog([['jardin','Jardin'],['parking','Parking'],['bon','Sans travaux annoncés']])}
  <div id="f-app"><p class="fg">Taille de l’immeuble</p>${seg('imm',[['','Peu importe'],['sansg','Pas de grand'],['petit','Petit'],['grand','Grand seulement']])}<p class="det">Grand : 7 étages ou plus, 25 logements ou plus, ou un concierge. « Pas de grand » garde les immeubles dont la taille n’est pas connue.</p>
  <p class="fg">Étage de l’appartement</p>${seg('etage',[['','Peu importe'],['rez','Rez-de-chaussée'],['bas','2e au plus'],['haut','3e ou plus']])}
  <p class="fg">Dans l’immeuble</p>${tog([['lift','Ascenseur ou rez'],['terr','Terrasse, balcon ou jardin']])}
  <p class="fg">Charges par mois</p>${seg('chg',[['','Peu importe'],[100,'100 € au plus'],[150,'150 € au plus'],[250,'250 € au plus']])}<p class="det">Quand l’annonce ne donne pas ses charges, le site les estime d’après la taille de l’immeuble et écarte celles qui dépasseraient nettement.</p>
  <p class="fg">Revenu cadastral, non indexé</p>${seg('rc',[['','Peu importe'],[1000,'1 000 € au plus'],[1250,'1 250 € au plus'],[1500,'1 500 € au plus']])}<p class="det">Peu d’annonces publient les charges ou le RC : active « Garder aussi quand l’info manque » pour ne pas les perdre. Ces réglages ne touchent pas les maisons.</p></div>
  <p class="fg">Gare</p>${seg('gare',[['','Peu importe'],[1,'1 km au plus'],[2,'2 km au plus']])}
  <p class="fg">Inondation</p>${seg('sec',[['','Peu importe'],['cd','Sans C ni D'],['ab','Score A ou B connu']])}
  <p class="fg">Assurance</p>${seg('as',[['','Peu importe'],['sans','Sans point bloquant'],['ok','Simple']])}<p class="det">D’après l’inondation, l’électricité, le chauffage, les travaux et l’occupation connus.</p>
  <p class="fg">En ligne depuis</p>${seg('jours',[['','Peu importe'],['neuf','7 jours au plus'],['long','30 jours ou plus']])}
  <p class="fg">Affichage</p>${tog([['doute','Garder aussi quand l’info manque'],['indispo','Montrer les vendues et retirées']])}<p class="det">« L’info manque » : l’annonce ne dit rien du jardin, du parking ou de l’étage, par exemple.</p>
  <div id="f-nom"></div>
  <div class="fa"><button type="button" class="b" data-raz>Effacer</button><button type="button" class="b plein" data-ferme id="o-n"></button></div>`;
  const tous=x=>d.querySelectorAll(x),v2=(k,v)=>['ch','surf','gare','chg','rc'].includes(k)&&v?+v:v,cpt=(b,n)=>{b.querySelector('i').textContent=n;b.classList.toggle('zero',!n)};
  const bascC=c=>{const l=F.com||[];return l.includes(c)?l.filter(x=>x!==c):[...l,c]};
  function maj(){
    $('o-n').textContent=(n=>n?'Voir '+nMais(n):nMais(0))(lot().length);$('f-app').hidden=F.type==='maison';
    $('o-prix').textContent=FIL.prix.k.some(k=>F[k])?FIL.prix.t():'Tous les prix';$('o-mois').textContent=F.mois?eur(F.mois):'Peu importe';if(W)$('o-route').textContent=F.route?duree(F.route):'Peu importe';
    for(const b of tous('[data-k]')){const {k,v}=b.dataset;b.setAttribute('aria-pressed',String(F[k]||'')===v);cpt(b,avec({[k]:v2(k,v)}).length)}
    for(const b of tous('[data-b]')){b.setAttribute('aria-pressed',!!F[b.dataset.b]);cpt(b,avec({[b.dataset.b]:true}).length)}
    for(const b of tous('[data-co]')){b.setAttribute('aria-pressed',!!F.com?.includes(b.dataset.co));cpt(b,avec({com:[b.dataset.co]}).length)}
    const h=Array(N).fill(0),w=(hi-lo)/N,ix=p=>Math.min(N-1,Math.floor((p-lo)/w));for(const m of sans('prix'))h[ix(m.prix)]++;const mx=Math.max(1,...h);
    [...tous('.hist i')].forEach((e,i)=>{e.style.height=h[i]?Math.max(10,h[i]/mx*100)+'%':'0';e.className=lo+(i+1)*w>(F.pmin||lo)&&lo+i*w<(F.prix||hi)?'dans':''});
    ecrit('filtres',F);enreg();
  }
  /* Filtres enregistrés */
  function enreg(){
    $('f-rech').innerHTML=E.length?`<p class="fg" style="margin-top:8px">Mes filtres enregistrés</p><div class="seg">${E.map((e,i)=>`<span class="rec"><button type="button" class="puce mien" data-rf="${i}" aria-pressed="${memeF(F,e.f)}">${esc(e.n)}</button><button type="button" class="rond" data-rs="${i}" aria-label="Supprimer : ${esc(e.n)}">${IC.croix}</button></span>`).join('')}</div>`:'';
    const deja=E.some(e=>memeF(F,e.f)),n=$('f-nom');
    if(!autres().length||deja||E.length>=6){if(n.querySelector('button'))n.innerHTML=''}else if(!n.querySelector('button')){n.innerHTML='<button type="button" class="b ag">Enregistrer ces filtres</button>';n.firstChild.onclick=()=>{n.innerHTML=`<label class="ch">Nom de ces filtres<input type="text" maxlength="30" value="${esc((F.type==='appart'?actifs():autres()).slice(0,2).map(c=>FIL[c].t()).join(', ').slice(0,30))}"></label><button type="button" class="b ag plein">Enregistrer</button>`;const i=n.querySelector('input'),ok=()=>{const nom=i.value.trim();if(!nom)return i.focus();E=[...E,{n:nom.slice(0,30),f:fOk(F)}];ecrit('recherches',E);enreg();n.innerHTML='<p class="det" role="status">Enregistré. Tu le retrouves au-dessus de la liste.</p>'};i.focus();i.select();i.onkeydown=e=>{if(e.key==='Enter')ok()};n.lastChild.onclick=ok;n.lastChild.scrollIntoView({block:'center'})}}
    for(const b of tous('[data-rf]'))b.onclick=()=>{F={...E[b.dataset.rf].f};ecrit('filtres',F);filtres()};
    for(const b of tous('[data-rs]'))b.onclick=()=>{const x=E[b.dataset.rs];E=E.filter(e=>e!==x);ecrit('recherches',E);enreg();const l=document.createElement('p');l.className='det';l.setAttribute('role','status');l.innerHTML=`« ${esc(x.n)} » supprimé. <button type="button" class="lien">Annuler</button>`;$('f-rech').append(l);l.lastChild.onclick=()=>{E=[...E,x];ecrit('recherches',E);enreg()}};
  }
  const a=$('i-pmin'),z=$('i-prix');
  a.oninput=()=>{if(+a.value>z.value-1e4)a.value=z.value-1e4;F.pmin=+a.value<=lo?0:+a.value;maj()};z.oninput=()=>{if(+z.value<+a.value+1e4)z.value=+a.value+1e4;F.prix=+z.value>=hi?0:+z.value;maj()};
  $('i-mois').oninput=e=>{F.mois=+e.target.value>=mhi?0:+e.target.value;maj()};if(W)$('i-route').oninput=e=>{F.route=+e.target.value>=60?0:+e.target.value;maj()};
  for(const b of tous('[data-k]'))b.onclick=()=>{F[b.dataset.k]=v2(b.dataset.k,b.dataset.v);maj()};
  for(const b of tous('[data-b]'))b.onclick=()=>{F[b.dataset.b]=!F[b.dataset.b];maj()};
  for(const b of tous('[data-co]'))b.onclick=()=>{const l=bascC(b.dataset.co);F.com=l.length?l:undefined;maj()};
  if($('f-plus'))$('f-plus').onclick=e=>{for(const b of tous('[data-co]'))b.hidden=false;e.target.remove()};
  maj();
}

/* Compte et liste commune : l'écran. La synchronisation est dans nuage.js, chargé seulement si besoin. */
const de=n=>(/^[aeiouyàâéèêîôû]/i.test(n)?'d’':'de ')+esc(n);
const commun=()=>C.ok&&Object.keys(C.membres||{}).length>1,autresM=()=>Object.entries(C.membres||{}).filter(([k])=>k!==C.uid).map(([,n])=>n),etL=l=>l.length>1?l.slice(0,-1).join(', ')+' et '+l.at(-1):l[0]||'';
const ouGarde=()=>!C.ok?'Visible sur cet appareil uniquement.':commun()?`Partagé avec ${etL(autresM())}.`:'Enregistré dans ton compte, pas partagé.';/* regles : faux tant que la base n'accepte pas les avis et les travaux */
const quiM=id=>{const p=commun()&&nuage?.par(id);return p?`Modifié par ${p.nom}, le ${new Date(p.le).toLocaleString('fr-BE',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}.`:''};
let nuP=null,invite=null;
function chargeNuage(){return nuP??=import('./nuage.js?v=5').then(async m=>{nuage=m;await m.demarre({lis:k=>k==='suivi'?S:lit(k,null),pose:poseNuage,mot,vue:()=>{const cl=()=>JSON.stringify([C.ok,C.liste,C.membres]),a=cl();C=m.vue();if(C.ok)adopte();if(C.etat==='ok')pousseA().catch(()=>{});if(a!==cl()){if($('d-compte').open)compte();recharge()}else if($('co-etat'))$('co-etat').textContent=ETATS[C.etat]||''}});C=m.vue();return m}).catch(e=>{nuP=null;throw e})}
/* Ce qui arrive de la base passe par les mêmes contrôles que le reste. */
function poseNuage(k,v,ids){
  if(k==='suivi'){S=v&&typeof v==='object'?v:{};mesBiens();for(const id of ids||[]){const m=D.maisons.find(x=>x.id===id);if(!actif(S[id]))delete R0[id];else if(m&&!R0[id])R0[id]=repere(m)}ecritL('repere',R0)}
  else if(k==='profil')U=v=uOk(v);
  else if(k==='credit'){for(const c of['apport','duree','taux','gaz','elec'])if(Number.isFinite(v?.[c]))K[c]=v[c];if(v?.assur){K.assur=aOk(v.assur);versU()}}
  else if(k==='travail'){W=v=point(v);V={};T={};ecritL('voiture',V);ecritL('transport',T);if(W)voitures().then(()=>recharge()).catch(()=>{})}
  else if(k==='poids')P=v=v&&CRIT.every(([c])=>Number.isFinite(v[c]))?v:null;
  else if(k==='recherches')E=v=rOk(v);
  else if(k==='agences')A=v=v&&typeof v==='object'?v:{};
  else if(k==='comparer')choix=v=Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,3):[];
  ecritL(k,k==='suivi'?S:v);recharge(k==='suivi'?ids:null);
}
const ecritL=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
/* Redessine la page sans déranger quelqu'un qui écrit ou qui a une fenêtre ouverte. */
let tRech;function recharge(ids){clearTimeout(tRech);tRech=setTimeout(()=>{
  if(!D.maisons.length)return;const id=location.hash.slice(1);if(document.querySelector('dialog[open]')){change=true;nav();return}
  if(/TEXTAREA|INPUT/.test(document.activeElement?.tagName)&&document.activeElement.type!=='range'){nav();document.activeElement.addEventListener('blur',()=>recharge(ids),{once:true});return}
  const y=scrollY;if(page==='fiche'){const m=D.maisons.find(x=>x.id===id);if(m&&(!ids||ids.includes(id)))fiche(m);nav()}else rend();scrollTo(0,y)},150)}
const deuxFois=(b,t,f)=>{b.onclick=()=>{if(b.dataset.sur)return f(b);b.dataset.sur=1;b.textContent=t;setTimeout(()=>{if(b.isConnected){delete b.dataset.sur;compte()}},6000)}};
const ETATS={charge:'Connexion à ton compte…',envoi:'Enregistrement…',ok:'Tout est synchronisé.',hors:'Hors ligne. Tes changements partiront au retour du réseau.',refus:'Un changement a été refusé par la base. Recharge la page.',erreur:'La base ne répond pas. Tes changements restent sur cet appareil et partiront plus tard.',quota:'La limite gratuite du jour est atteinte. Tes changements restent sur cet appareil et partiront demain.'};
function compte(info){
  const d=$('d-compte'),h=x=>`<div class="fh"><h2>Mon compte</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>${x}`,er=info?`<p class="alerte" role="alert">${esc(info)}</p>`:'';
  const vie='<p class="det">Avec un compte, ton suivi, tes notes, ton profil (revenus compris) et ton lieu de travail sont enregistrés dans une base Google Firebase située en Belgique. Les autres utilisateurs ne voient jamais ton profil ni ton lieu de travail. La personne qui gère ce site peut, techniquement, accéder à la base. Tu peux tout supprimer ici, à tout moment.</p>';
  if(!nuage){d.innerHTML=h(`<p class="sous">${info?'':'Chargement…'}</p>${er}${info?'<div class="fa"><button type="button" class="b plein" id="co-re">Réessayer</button></div>':''}`);if(info)$('co-re').onclick=()=>{compte();prepare()};else prepare();return}
  if(!C.ok){
    d.innerHTML=h(`<p class="sous">${invite?'Connecte-toi pour ouvrir ton invitation.':'Retrouve ton suivi sur tous tes appareils, et partage une liste avec quelqu’un.'}</p>${er}<p class="act" style="margin:18px 0"><button type="button" class="b plein" id="co-in">Continuer avec Google</button></p>${vie}<p class="det">Ce que tu suis déjà sur cet appareil sera ajouté à ton compte.</p>`);
    $('co-in').onclick=async e=>{e.target.disabled=true;const x=await nuage.entre();if(x||!C.ok)compte(x)};return}
  const au=Object.entries(C.membres).filter(([k])=>k!==C.uid),n=Object.values(S).filter(actif).length;
  d.innerHTML=h(`<p class="sous">${esc(C.nom)}, ${esc(C.mail)}</p><p class="det" role="status" id="co-etat">${ETATS[C.etat]||''}</p>${er}<div id="co-inv"></div>
  <h3>Liste commune</h3><p>${!au.length?'Invite quelqu’un : vous verrez les mêmes favoris, statuts, visites et notes, en direct.':C.mien?`Tu partages ta liste avec ${esc(etL(au.map(x=>x[1])))}.`:`Tu es dans la liste ${de(C.membres[C.liste]||'quelqu’un d’autre')}${au.length>1?`, avec ${esc(etL(au.filter(([k])=>k!==C.liste).map(x=>x[1])))}`:''}.`}</p>
  ${C.mien&&au.length?`<ul class="memb">${au.map(([k,x])=>`<li><span>${esc(x)}</span><button type="button" class="b" data-retm="${esc(k)}">Retirer</button></li>`).join('')}</ul>`:''}
  <p class="act" style="margin-top:12px">${C.mien?`<button type="button" class="b plein" id="co-lien">${IC.part}Inviter quelqu’un</button>`:'<button type="button" class="b" id="co-quit">Quitter cette liste</button>'}</p><p class="det" id="co-dit">${C.mien?'Le lien marche une seule fois, pendant 7 jours. Ton profil, tes revenus et ton lieu de travail ne sont jamais partagés.':'Si tu quittes, tu retrouves ta propre liste. Les biens de la liste commune y restent.'}</p>
  <h3>Ce compte</h3><p class="act"><button type="button" class="b" id="co-out">Me déconnecter</button><button type="button" class="b" id="co-supp">Supprimer mon compte</button></p><p class="det">Se déconnecter retire tes données de cet appareil, elles restent dans ton compte. Tes photos de visite, elles, restent sur cet appareil.</p>${vie}`);
  const essai=async(b,f,rate)=>{b.disabled=true;try{await f()}catch{compte(rate)}};
  if($('co-lien'))$('co-lien').onclick=e=>essai(e.currentTarget,async()=>{const u=location.origin+location.pathname+'#rejoindre='+await nuage.invitation();compte();$('co-dit').innerHTML=`Lien prêt, valable une fois pendant 7 jours :<br><span class="lienc">${esc(u)}</span>`;const b=$('co-lien');b.textContent=navigator.share?'Envoyer le lien':'Copier le lien';b.onclick=async()=>{try{if(navigator.share)await navigator.share({title:'Rejoins ma liste Radar maison',url:u});else{await navigator.clipboard.writeText(u);b.textContent='Lien copié'}}catch{}}},'Le lien n’a pas pu être créé. Vérifie ton réseau, puis réessaie.');
  for(const b of d.querySelectorAll('[data-retm]'))deuxFois(b,'Confirmer',b=>essai(b,()=>nuage.retire(b.dataset.retm),'Le retrait a échoué. Réessaie.'));
  if($('co-quit'))deuxFois($('co-quit'),'Confirmer : quitter la liste',b=>essai(b,()=>nuage.quitte(),'Impossible de quitter la liste pour l’instant. Réessaie.'));
  $('co-out').onclick=e=>essai(e.currentTarget,async()=>{if(await nuage.sort())return;compte('Des changements n’ont pas encore pu partir. Te déconnecter maintenant les perdrait.');deuxFois($('co-out'),'Confirmer : perdre ces changements',()=>nuage.sort(true))},'La déconnexion a échoué. Réessaie.');
  deuxFois($('co-supp'),'Confirmer : tout supprimer',b=>essai(b,()=>nuage.supprime(),'La suppression a échoué. Reconnecte-toi, puis réessaie.'));
  if(invite)accueil();
}
async function prepare(){try{await chargeNuage();if($('d-compte').open)compte()}catch{if($('d-compte').open)compte('Le module de connexion n’a pas pu se charger. Vérifie ton réseau ou ton bloqueur de publicité.')}}
/* Une invitation reçue : #rejoindre=code */
async function accueil(){
  const z=$('co-inv'),code=invite;let i;try{i=await nuage.lisInvitation(code)}catch{z.innerHTML='<p class="alerte" role="alert">L’invitation n’a pas pu être lue. Vérifie ton réseau et rouvre le lien.</p>';return}
  if(!z.isConnected||invite!==code)return;
  if(!i||i.mien||i.deja){invite=null;z.innerHTML=`<p class="alerte" role="alert">${!i?'Cette invitation a déjà servi ou a expiré. Demande un nouveau lien.':i.mien?'C’est ta propre invitation. Envoie-la à la personne à inviter.':'Tu es déjà dans cette liste.'}</p>`;return}
  const n=Object.values(S).filter(actif).length;
  z.innerHTML=`<div class="res"><p><b>${esc(i.nom)}</b> t’invite dans sa liste. Vous verrez les mêmes favoris, statuts, visites et notes.</p>${n?`<label class="coche"><input type="checkbox" id="co-avec"><span>Y ajouter aussi ${n>1?`mes ${n} biens suivis`:'le bien que je suis'}, avec mes notes</span></label>`:''}<p class="act"><button type="button" class="b plein" id="co-oui">Rejoindre la liste</button><button type="button" class="b" id="co-non">Non merci</button></p></div>`;
  $('co-non').onclick=()=>{invite=null;z.innerHTML=''};
  $('co-oui').onclick=async e=>{e.target.disabled=true;try{invite=null;await nuage.rejoins(code,i,!!$('co-avec')?.checked);change=true;compte();mot('Tu suis maintenant la même liste que '+i.nom)}catch(x){console.debug("rejoindre",x);compte('Impossible de rejoindre cette liste. Le lien a peut-être déjà servi : demandes-en un nouveau.')}};
}

/* Fenêtres : le bouton retour du téléphone les ferme */
function ouvre(d){d.showModal();d.scrollTop=0;history.pushState({f:1},'')}
const ferme=()=>{if(document.querySelector('dialog[open]'))history.back()};
addEventListener('popstate',()=>{const l=document.querySelectorAll('dialog[open]'),d=l[l.length-1];if(d){d.close();if(l.length>1)return;if(change&&page==='fiche'){change=false;const m=D.maisons.find(x=>x.id===location.hash.slice(1));if(m)fiche(m)}else if(d.id!=='d-photos'&&d.id!=='d-3d')rend();change=false;pousseA().catch(()=>{})}});
for(const d of document.querySelectorAll('dialog')){d.addEventListener('cancel',e=>{e.preventDefault();ferme()});d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-ferme]'))ferme()})}

/* Lieux proches : [type Imino, nom, recherche Google Maps, distance au-delà de laquelle on ne l'affiche pas] */
const PRES=[['BUS_STOP','Arrêt de bus','arrêt de bus'],['TRAM_STOP','Arrêt de tram','arrêt de tram',2000],['METRO_STATION','Métro','station de métro',2000],['TRAIN_STATION','Gare','gare'],['SUPERMARKET','Supermarché','supermarché'],['BAKERY','Boulangerie','boulangerie'],['PHARMACY','Pharmacie','pharmacie'],['SCHOOL','École','école'],['CHILDCARE','Crèche','crèche'],['PARK','Parc','parc'],['HOSPITAL','Hôpital','hôpital']];
const loin=d=>d<995?Math.max(10,Math.round(d/10)*10)+' m':(d/1000).toFixed(1).replace('.',',')+' km';
function blocPres(m){
  const l=PRES.filter(([k,,,max])=>m.pres?.[k]!=null&&!(k==='TRAIN_STATION'&&m.gare!=null)&&(!max||m.pres[k]<=max));
  return l.length?`<section class="bloc" id="s-pres"><h2>À proximité</h2><ul class="pres">${l.map(([k,t,q])=>{const c=`<span>${t}</span><b>${loin(m.pres[k])}</b>`;return `<li>${m.lat?`<a href="https://www.google.com/maps/search/${encodeURIComponent(q)}/@${m.lat},${m.lng},16z" rel="noopener">${c}</a>`:`<div>${c}</div>`}</li>`}).join('')}</ul><p class="det">Le plus proche de chaque type, d’après Imino. Touche une ligne pour le voir sur Google Maps.</p></section>`:'';
}
function blocOffre(m){
  const o=offre(m);if(!o)return libre(m)?'<section class="bloc" id="s-offre"><h2>Avant une offre</h2><p>Le prix affiché est un prix de départ : les offres commencent à ce montant. Demande à l’agence où en sont les offres déjà faites.</p>'+pOffre(m)+'</section>':'';
  return `<section class="bloc pc" id="s-offre"><h2>Avant une offre</h2><p class="men" style="font-size:24px">${eur(o.bas)} à ${eur(o.haut)}</p><p class="det" style="margin-top:4px">Fourchette pour commencer à discuter, face aux ${eur(m.prix)} demandés.</p>${o.r.length?`<ul class="p" style="margin-top:10px">${o.r.map(t=>`<li>${IC.plus}<span>${esc(t)}</span></li>`).join('')}</ul>`:''}${o.non.length?`<ul class="m">${o.non.map(t=>`<li>${IC.moins}<span>${esc(t)}, peu de marge</span></li>`).join('')}</ul>`:''}<p class="det">Calcul fait avec des règles simples, pas une expertise. Une offre acceptée t’engage : ajoute une condition pour l’obtention du crédit, et fais-la relire par un notaire.</p>${pOffre(m)}</section>`;
}
/* Ce que l'annonce dit, en mots courts */
function blocDits(m){
  const e=m.eq||{},l=[...(m.dits||[])],p=t=>{if(!l.includes(t))l.push(t)},n=(v,a,b)=>v&&p(v>1?`${v} ${b}`:`1 ${a}`);
  n(e.sdb,'salle de bain','salles de bain');n(e.wc,'WC','WC');if(e.cuisine)p('Cuisine '+e.cuisine);if(e.cave)p('Cave');if(e.solaire)p('Panneaux solaires');if(e.clim)p('Climatisation');if(e.terrasse)p(`Terrasse de ${e.terrasse} m²`);if(e.jardin)p(`Jardin de ${e.jardin} m²`);n(e.etages,flat(m)?'étage dans l’immeuble':'étage',flat(m)?'étages dans l’immeuble':'étages');if(flat(m)&&m.lift)p('Ascenseur');n(e.facades,'façade','façades');if(e.front)p(`Terrain large de ${String(e.front).replace('.',',')} m`);if(e.annee)p(genre(m,'Construite en ')+e.annee);if(e.renove)p(genre(m,'Rénovée en ')+e.renove);if(e.permis)p('Permis de bâtir délivré');
  return l.length?`<section class="bloc"><h2>Dans l’annonce</h2><p class="dits">${l.map(t=>`<span class="et${/Louée|rafraîchir|enchères/.test(t)?' op':''}">${esc(genre(m,t))}</span>`).join('')}</p><p class="det">Repéré automatiquement dans le texte de l’agence.</p></section>`:'';
}
/* Carte du terrain et relevé */
const LEG={photo:'Photo aérienne officielle. En jaune, la parcelle.',cadastre:'Plan officiel : bâtiments en rouge, parcelles en clair.',eau:'Bleu clair : faible risque avec le climat de 2050. Bleu moyen : faible risque aujourd’hui. Bleu foncé : risque moyen aujourd’hui. Carte officielle de 2023, à la base des scores P et G.',bruit:'Bruit moyen des grands axes sur 24 h, carte de 2021. Du jaune, 55 dB, au rouge foncé, 75 dB et plus. Les petites rues n’y sont pas.'};
async function blocTerrain(m){
  const ici=()=>location.hash.slice(1)===m.id&&$('t-carte');let c,sol,sur=[],trace,cadre,g=G[m.id];
  const dessine=()=>{if(!c||!g)return;trace?.remove();trace=g.poly?L.polygon(g.poly,{color:'#f6da6f',weight:3,fill:false}).addTo(c):null;if(trace&&!cadre){cadre=true;c.fitBounds(trace.getBounds(),{padding:[45,45],maxZoom:19,animate:false})}};
  const couche=k=>{if(!c)return;for(const x of[sol,...sur])x?.remove();const T=TERRAIN.carreaux;sol=L.tileLayer(k==='cadastre'?T.cadastre:T.photo,{maxZoom:20,attribution:'© Digitaal Vlaanderen',opacity:k==='bruit'?.55:1}).addTo(c);sur=(k==='eau'?T.eau.map(u=>L.tileLayer(u,{maxZoom:20,opacity:.75,attribution:'© VMM'})):k==='bruit'?['weg','spoor','lucht'].map(l=>L.tileLayer.wms(T.bruit,{layers:`hh:hh_${l}_lden_2021_c`,format:'image/png',transparent:true,opacity:.6,maxZoom:20,attribution:'© Departement Omgeving'})):[]).map(x=>x.addTo(c));if(k==='bruit')c.setZoom(Math.min(c.getZoom(),16));$('t-leg').textContent=LEG[k];dessine()};
  const faits=()=>{const h=[],non=g?.aire-g?.bati,b=bruits(g);if(g&&!g.exact)h.push(['Position','approximative, l’adresse exacte n’a pas été trouvée']);if(g?.aire&&!flat(m))h.push(['Terrain au cadastre',`${nb(g.aire)} m²${m.terrain&&Math.abs(parseInt(m.terrain)-g.aire)>.15*g.aire?`, l’annonce dit ${m.terrain}`:''}`]);if(flat(m)){}else if(non>25)h.push(['Non bâti',`≈ ${nb(non)} m²${g.vers?`, surtout côté ${g.vers}`:''}`]);else if(g?.bati&&g.bati<=g.aire*1.1)h.push(['Non bâti','presque rien, le bâtiment couvre la parcelle']);if(b)h.push(['Bruit des grands axes',b.length?b.map(([k,,t])=>`${k} ${t}`).join(', '):'moins de 55 dB']);$('t-faits').innerHTML=h.length?`<dl>${h.map(([k,v])=>`<div><dt>${k}</dt><dd class="maj">${esc(v)}</dd></div>`).join('')}</dl>${g.aire&&!flat(m)?'<p class="det">Mesuré sur le plan cadastral. L’orientation est déduite de la place du bâtiment, à vérifier sur la photo.</p>':''}`:''};
  $('t-leg').textContent=LEG.photo;if(g)faits();
  for(const b of $('p-fiche').querySelectorAll('[data-couche]'))b.onclick=()=>{for(const o of $('p-fiche').querySelectorAll('[data-couche]'))o.setAttribute('aria-pressed',o===b);couche(b.dataset.couche)};
  new IntersectionObserver(async(e,o)=>{if(!e.some(x=>x.isIntersecting))return;o.disconnect();try{await leaflet()}catch{return}if(!ici()||c)return;c=L.map('t-carte',{dragging:!matchMedia('(pointer:coarse)').matches,scrollWheelZoom:false,zoomSnap:.5}).setView(g?.pt||[m.lat,m.lng],18);if(g&&!g.exact)L.circleMarker([m.lat,m.lng],{color:'#f6da6f',weight:3,fill:false}).addTo(c);couche($('p-fiche').querySelector('[data-couche][aria-pressed=true]').dataset.couche)},{rootMargin:'300px'}).observe($('t-carte'));
  try{g=await terrain(m)||g;if(!ici())return;$('f-ctrl').innerHTML=blocControle(m);$('f-ess').innerHTML=essentiel(m);faits();dessine();if(g?.pt&&$('f-rue'))$('f-rue').href='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+g.pt.join()}catch{if(ici()&&!g)$('t-faits').innerHTML='<p class="det">Les cartes officielles de la Flandre n’ont pas répondu. Rouvre la fiche plus tard.</p>'}
}
/* Soleil et vue 3D : relief.js n'est chargé que pour une fiche */
let rl;const relief=()=>rl??=charge('script',{src:'relief.js?v=1'}).catch(e=>{rl=null;throw e});
const hm=t=>`${Math.floor(t/60)}:${String(Math.round(t%60)).padStart(2,'0')}`;
function blocSoleil(m){
  const ici=()=>location.hash.slice(1)===m.id&&$('t-sol'),dit=t=>{if(ici())$('t-sol').innerHTML=`<p class="det">${t}</p>`};
  const montre=x=>{if(!ici())return;$('t-sol').innerHTML=(x.j?`<table class="sol"><thead><tr><th>Par beau temps</th><th>Soleil direct</th><th>Surtout</th></tr></thead><tbody>${[['Fin juin'],['Fin mars et fin septembre'],['Fin décembre']].map(([t],i)=>{const [h,a,b]=x.j[i];return `<tr><th>${t}</th><td>${h<.5?'presque rien':'≈ '+hs(h)}</td><td>${a&&b>a?`${hm(a)} à ${hm(b)}`:'jamais plus de la moitié'}</td></tr>`}).join('')}</tbody></table>`:'<p>Le relevé ne montre presque pas d’espace ouvert sur cette parcelle, donc rien à mesurer.</p>')+`<button type="button" class="b plein" id="t-3d" style="margin-top:14px">Voir la maison en 3D</button><p class="det">${x.j?`Moyenne sur les ≈ ${nb(x.m2)} m² ouverts de la parcelle${x.m2<40?', cour ou avant compris':''}. `:''}Calculé avec les hauteurs mesurées par la Flandre entre 2013 et 2015 : une annexe ou un arbre plus récent n’y est pas, et les arbres comptent sans leurs feuilles.</p>`;$('t-3d').onclick=()=>vue3d(m)};
  if(G[m.id]?.v>1&&G[m.id].sol)return montre(G[m.id].sol);
  new IntersectionObserver(async(e,o)=>{if(!e.some(x=>x.isIntersecting))return;o.disconnect();
    try{const g=await terrain(m);if(!g?.exact||!g.l72||!g.poly)return dit('Il faut l’adresse exacte pour ce calcul, et l’annonce ne la donne pas ou le cadastre ne la connaît pas.');await relief();const x=RELIEF.bilan(await RELIEF.donnees(g));G[m.id].sol=x;ecrit('terrain',G);montre(x);if(ici())$('f-ctrl').innerHTML=blocControle(m)}catch{dit('Le relevé des hauteurs n’a pas répondu. Rouvre la fiche plus tard.')}
  },{rootMargin:'500px'}).observe($('b-sol'));
}
async function vue3d(m){
  const d=$('d-3d'),g=G[m.id],an=new Date(),J=[['21 juin',[an.getFullYear(),5,21]],['21 mars',[an.getFullYear(),2,21]],['21 déc.',[an.getFullYear(),11,21]],['Aujourd’hui',[an.getFullYear(),an.getMonth(),an.getDate()]]];let jr=J[0][1],t=960,v,x,mort=false,anim=0;
  d.innerHTML=`<canvas id="v-c" tabindex="0" role="img" aria-label="Modèle 3D de la maison et de ses voisins"></canvas><p id="v-att" role="status">Chargement du relief…</p><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button><button type="button" class="rond" id="v-n" aria-label="Mettre le nord en haut"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l4 9H8z" fill="currentColor"/><path d="M8 12l4 9 4-9"/></svg></button><div id="v-vues"><button type="button" class="puce" data-v="face">Recentrer</button><button type="button" class="puce" data-v="dessus">Vue de dessus</button></div>
  <div id="v-bas"><div class="v-l"><output id="v-h"></output><span id="v-j"></span></div><div class="v-g"><button type="button" class="rond" id="v-p" aria-label="Faire défiler la journée"></button><input type="range" id="v-t" step="5" aria-label="Heure"></div><div class="seg">${J.map(([k],i)=>`<button type="button" class="puce" data-j="${i}" aria-pressed="${!i}">${k}</button>`).join('')}</div><p class="det">Un doigt pour tourner, deux pour zoomer et déplacer. En jaune, la parcelle. Hauteurs de 2013 à 2015, photo aérienne récente.</p></div>`;
  ouvre(d);d.addEventListener('close',()=>{mort=true;cancelAnimationFrame(anim);v?.ferme();d.innerHTML=''},{once:true});
  const lecture=on=>{$('v-p').innerHTML=on?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5v14M15.500 5v14"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';$('v-p').setAttribute('aria-pressed',on)};lecture(false);
  const S=k=>RELIEF.soleil(jr,k,x.la,x.lo),bornes=()=>{let a=0,b=0;for(let k=240;k<1380;k+=5)if(S(k)[2]>.01){a||=k;b=k}$('v-t').min=a;$('v-t').max=b;t=Math.max(a,Math.min(b,t))};
  const maj=()=>{const s=S(t),b=x.jardin.length>=12;v.soleil(s);$('v-t').value=t;$('v-h').textContent=hm(t);$('v-j').textContent=b?`${Math.round(RELIEF.part(x,s)*100)} % du jardin au soleil`:'Pas de jardin relevé'};
  const arret=()=>{cancelAnimationFrame(anim);anim=0;lecture(false)};
  try{
    await relief();x=await RELIEF.donnees(g);if(mort)return;
    const ciel=s=>{const k=Math.max(0,Math.min(1,s[2]/.25));return[[.42,.8],[.44,.87],[.56,.94]].map(([a,b])=>a+(b-a)*k)};
    v=await RELIEF.ouvre($('v-c'),x,ciel);if(mort)return v.ferme();$('v-att').remove();v.boussole(a=>{$('v-n').firstElementChild.style.rotate=`${a-Math.PI}rad`});if(!v.photo)mot('La photo aérienne n’a pas répondu : voici le relief seul.');
    bornes();maj();$('v-t').oninput=e=>{arret();t=+e.target.value;maj()};$('v-n').onclick=()=>v.nord();for(const b of d.querySelectorAll('[data-v]'))b.onclick=()=>v[b.dataset.v]();
    for(const b of d.querySelectorAll('[data-j]'))b.onclick=()=>{jr=J[b.dataset.j][1];for(const o of d.querySelectorAll('[data-j]'))o.setAttribute('aria-pressed',o===b);bornes();maj()};
    $('v-p').onclick=()=>{if(anim)return arret();lecture(true);const a=+$('v-t').min,b=+$('v-t').max;if(t>=b-10)t=a;let q=performance.now();const pas=n=>{t+=(n-q)*(b-a)/9000;q=n;if(t>=b){t=b;maj();return arret()}maj();anim=requestAnimationFrame(pas)};anim=requestAnimationFrame(pas)};
  }catch(e){if(!mort)$('v-att').textContent=e.message==='webgl'?'Ce navigateur ne sait pas afficher la 3D.':'La vue 3D n’a pas pu se charger. Réessaie plus tard.'}
}
/* Message à l'agence, prêt à envoyer */
const cleA=m=>m.perso||/^(era|century21|weinvest|dewaele)\./.test(m.source||'')||!m.source?m.id:m.source;
/* Numéro et e-mail publiés par l'agence (maisons.json) ; ce que tu écris toi-même passe avant */
const publie=m=>{if(m.perso)return{tel:m.tel,mail:m.mail};const c=D?.contacts||{};let h='';try{h=new URL(m.agence).hostname.replace(/^www\./,'')}catch{}return c[m.id]||c[m.source]||c[h]||{}};
const contact=m=>{const p=publie(m),a=A[cleA(m)]||{};return{tel:a.tel||p.tel||'',mail:a.mail||p.mail||''}};
function message(m,quoi){
  let l=lit('langue',region(m)==='F'?'nl':'fr');const ch=quoi==='docs'?{v:false,q:false,p:false,d:true}:{v:true,q:true,p:false,d:false},cr=CRENEAU[m.id],a=(m.adresse||m.ville).replace(/, ?Belg.*$/,''),ag=()=>contact(m),pu=publie(m);
  const texte=()=>{const q=questions(m).map(x=>x[0]).filter(k=>!(moi(m.id).q||[]).includes(k)&&!(ch.d&&docsM(m).some(z=>z[3]===k))),do2=ch.d?docsM(m).filter(z=>!recuD(m,z[0])):[],n=lit('nom',''),fr=l==='fr';return[fr?'Bonjour,':'Goedendag,',fr?flat(m)?`Je suis intéressé par l’appartement situé ${a}, affiché à ${eur(m.prix)}.`:`Je suis intéressé par la maison située ${a}, affichée à ${eur(m.prix)}.`:`Ik heb interesse in ${flat(m)?'het appartement':'de woning'} ${a}, te koop voor ${eur(m.prix)}.`,ch.p&&presente(fr),ch.v&&(fr?flat(m)?'Est-il toujours disponible, et quand pourrais-je le visiter ?':'Est-elle toujours disponible, et quand pourrais-je la visiter ?':flat(m)?'Is het nog beschikbaar, en wanneer kan ik het bezoeken?':'Is ze nog beschikbaar, en wanneer kan ik ze bezoeken?')+(cr?(fr?' Je serais disponible le ':' Ik ben beschikbaar op ')+new Date(cr).toLocaleDateString(fr?'fr-BE':'nl-BE',{weekday:'long',day:'numeric',month:'long'})+(fr?' vers ':' rond ')+cr.slice(11,16)+'.':''),do2.length&&(fr?'Pourriez-vous m’envoyer ces documents ?':'Kunt u mij deze documenten bezorgen?')+'\n'+do2.map(z=>'- '+z[fr?1:2]).join('\n'),ch.q&&q.length&&(fr?'J’ai aussi quelques questions :':'Ik heb ook enkele vragen:')+'\n'+q.map(k=>'- '+QU[k][fr?1:2]).join('\n'),(fr?'Merci d’avance.':'Alvast bedankt.')+'\n\n'+(fr?'Cordialement,':'Met vriendelijke groeten,')+(n?'\n'+n:'')].filter(Boolean).join('\n\n')};
  const s=moi(m.id),d=$('d-agence');
  d.innerHTML=`<div class="fh"><h2>Contacter l’agence</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div><p class="sous">${esc(m.ville)}${m.source?', '+esc(m.source):''}</p>${s.ct?`<p class="det">Message préparé le ${jour(s.ct)}. <button type="button" class="lien" id="a-rep">J’ai reçu une réponse</button></p>`:''}
  <div class="seg"><button type="button" class="puce" data-l="nl">Néerlandais</button><button type="button" class="puce" data-l="fr">Français</button><button type="button" class="puce" data-m="v">Demander une visite</button><button type="button" class="puce" data-m="q">Poser mes questions</button><button type="button" class="puce" data-m="d">Demander les documents</button>${U&&presente(true)?'<button type="button" class="puce" data-m="p">Me présenter</button>':''}</div>
  <label class="ch">Message<textarea id="a-t" rows="11"></textarea></label><label class="ch">Ton nom, pour signer<input type="text" id="a-n" autocomplete="name" maxlength="60" value="${esc(lit('nom',''))}"></label>
  <div class="deux"><label class="ch">Téléphone de l’agence<input type="tel" id="a-p" maxlength="30" value="${esc(ag().tel||'')}"></label><label class="ch">E-mail de l’agence<input type="email" id="a-m" maxlength="80" value="${esc(ag().mail||'')}"></label></div><p class="det">${pu.tel||pu.mail?'Coordonnées publiées par l’agence. Tu peux les corriger, ta version reste':'Pas encore trouvées. Ce que tu ajoutes reste'} sur cet appareil${cleA(m)===m.id?'':' et sert pour ses autres annonces'}.</p>
  <div class="act" id="a-act"></div>
  <div class="fa"><button type="button" class="b" id="a-cop">Copier</button><a class="b plein" id="a-env" href="#">Envoyer par e-mail</a></div>`;
  const fait=()=>{note(m.id,{ct:new Date().toLocaleDateString('sv'),...(moi(m.id).st?{}:{st:'contacter'})},m);change=true};
  const maj=t=>{if(t!==false)$('a-t').value=texte();for(const b of d.querySelectorAll('[data-l]'))b.setAttribute('aria-pressed',b.dataset.l===l);for(const b of d.querySelectorAll('[data-m]'))b.setAttribute('aria-pressed',ch[b.dataset.m]);
    const tel=(ag().tel||'').replace(/[^\d+]/g,'');$('a-env').href=`mailto:${encodeURIComponent(ag().mail||'').replace('%40','@')}?subject=${encodeURIComponent((l==='fr'?flat(m)?'Appartement ':'Maison ':flat(m)?'Appartement ':'Woning ')+a)}&body=${encodeURIComponent($('a-t').value)}`;
    $('a-act').innerHTML=(tel?`<a class="b" href="tel:${tel}">Appeler</a>`:'')+(ok(m.agence)?`<a class="b" href="${ok(m.agence)}" target="_blank" rel="noopener">Page de l’agence</a>`:'')+(navigator.share?'<button type="button" class="b" id="a-sh">WhatsApp ou autre</button>':'');if($('a-sh'))$('a-sh').onclick=()=>navigator.share({text:$('a-t').value}).then(fait).catch(()=>{})};
  for(const b of d.querySelectorAll('[data-l]'))b.onclick=()=>{l=b.dataset.l;ecrit('langue',l);maj()};for(const b of d.querySelectorAll('[data-m]'))b.onclick=()=>{ch[b.dataset.m]=!ch[b.dataset.m];maj()};
  $('a-t').oninput=()=>maj(false);$('a-n').onchange=e=>{ecrit('nom',e.target.value.trim());maj()};
  $('a-p').onchange=$('a-m').onchange=()=>{const x={};for(const[k,i]of[['tel','a-p'],['mail','a-m']]){const v=$(i).value.trim();if(v&&v!==pu[k])x[k]=v}if(x.tel||x.mail)A[cleA(m)]=x;else delete A[cleA(m)];ecrit('agences',A);maj(false)};
  $('a-cop').onclick=async()=>{try{await navigator.clipboard.writeText($('a-t').value);$('a-cop').textContent='Copié';fait()}catch{$('a-t').select()}};$('a-env').onclick=fait;
  if($('a-rep'))$('a-rep').onclick=e=>{note(m.id,{ct:''},m);change=true;e.target.parentNode.textContent='Noté, plus de rappel.'};maj();
}
/* Visite dans Google Agenda : une heure, avec les questions pas encore cochées. Les notes n'y vont pas. */
function agenda(m){
  const s=moi(m.id),d=new Date(s.visite+':00Z'),f=t=>new Date(t).toISOString().slice(0,19).replace(/[-:]/g,''),q=questions(m).filter(([k])=>!(s.q||[]).includes(k)).map(([,t])=>'• '+t);
  return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:`Visite ${nom(m)} ${m.ville}, ${eur(m.prix)}`,dates:f(+d)+'/'+f(+d+36e5),ctz:'Europe/Brussels',location:m.adresse||m.ville,details:[location.origin+location.pathname+'#'+m.id,m.agence?'Agence : '+m.agence:'',q.length?'À demander :\n'+q.join('\n'):''].filter(Boolean).join('\n\n')});
}

/* Fiche */
/* Cases à cocher d'un bien, gardées dans son suivi */
const lieQ=(d,m,f)=>{for(const c of d.querySelectorAll('[data-q]'))c.onchange=()=>{const l=new Set(moi(m.id).q||[]);c.checked?l.add(c.dataset.q):l.delete(c.dataset.q);note(m.id,{q:[...l]},m);f?.()}};

/* Assurances : l'écran. Les règles et les prix sont dans assur.js. */
const ins=t=>esc(t).replace(/ ([:;!?€%])/g,'\u00a0$1');
const src=(...l)=>l.map(k=>`<a href="${ASSUR.S[k][1]}" target="_blank" rel="noopener">${esc(ASSUR.S[k][0])}</a>`).join(', ');
const lignesC=l=>`<ul class="cv">${l.map(([e,t,k,txt,s])=>`<li><b>${k}</b><span class="et ${e}">${t}</span><p>${ins(txt)}</p>${s.length?`<p class="src">${src(...s)}</p>`:''}</li>`).join('')}</ul>`;
const pli=(k,t,h,aide='')=>`<details class="pli" data-pli="${k}"${plis.has(k)?' open':''}><summary><b>${t}</b>${aide?`<span>${aide}</span>`:''}</summary><div>${h}</div></details>`,plis=new Set();
const liePlis=d=>{for(const e of d.querySelectorAll('[data-pli]'))e.ontoggle=()=>{e.open?plis.add(e.dataset.pli):plis.delete(e.dataset.pli)}};
function coutA(m){
  const c=assurM(m),o=optA(),dv=c.lignes.filter(z=>z.dv).length,hyp=[U?.nb==null&&'achat seul',!o.age&&c.lignes.some(z=>z.k==='srd')&&`emprunteur de ${ASSUR.DEF.age} ans`,o.fum==null&&c.lignes.some(z=>z.k==='srd')&&'non-fumeur',o.cont==null&&faitsA(m).but!=='louer'&&`${eur(ASSUR.DEF.cont)} de contenu`].filter(Boolean);
  return `<p class="men">≈ ${eur(c.an/12)} <small>par mois${dv?dv===c.lignes.length?', selon tes devis':', en partie selon tes devis':', estimés'}</small></p>
  <ul class="pres cout">${c.lignes.map(z=>`<li><div><span>${z.n}${z.dv?', ton devis':''}</span><b>${fourch(z)}</b></div></li>`).join('')}<li class="fort"><div><span>Total par an</span><b>${fourch(c)}</b></div></li></ul>
  <p class="det">${c.val?`À reconstruire : environ ${eur(c.val)}, sans rapport avec le prix d’achat. `:flat(m)?'Le bâtiment est assuré par l’immeuble, dans tes charges. ':'Surface inconnue, calculé pour une maison moyenne. '}${hyp.length?`Hypothèses : ${hyp.join(', ')}. `:''}Ordre de grandeur du site, pas une offre : seul un devis compte.${hyp.length?' <button type="button" class="lien" data-assur>Mettre mes infos</button>':''}</p>`;
}
function blocAssur(m,apres){
  const b=$('f-as'),x=faitsA(m),r=ASSUR.risques(x),n=ASSUR.NIV[ASSUR.niveau(x,r)],et=ASSUR.etapes(x),q=()=>moi(m.id).q||[],fait=()=>{const l=et.flatMap(e=>e[1]);return `${l.filter(([k])=>q().includes(k)).length} sur ${l.length}`},d=devis(m.id);
  const moinsCher=g=>Math.min(...d.filter(z=>groupe(z)===g).map(parAn)),ordre={non:0,voir:1,inc:2,info:3,ok:4};
  b.innerHTML=`<h2>Assurances <span class="et ${n[0]}">${n[1]}</span></h2><div id="as-cout">${coutA(m)}</div>
  <div class="act" style="margin-top:14px"><button type="button" class="b plein" data-devis>Demander un devis</button><button type="button" class="b" data-assur>Mes infos</button></div>
  ${pli('risques','Ce que l’assureur va regarder',lignesEt([...r].sort((a,b)=>ordre[a[0]]-ordre[b[0]]),EC),(k=>k?`${k} à régler`:'')(r.filter(z=>z[0]==='non'||z[0]==='voir').length))}
  ${pli('couv','Les assurances à prévoir ici',lignesC(ASSUR.couvertures(x,optA())))}
  ${pli('devis','Mes devis',`${d.length?`<ul class="dv">${d.map((z,i)=>`<li><label><input type="radio" name="dv-${groupe(z)}" data-dvc="${i}"${z.c?' checked':''}><span><b>${esc(z.n||'Sans nom')}</b><span>${DVT[z.t]}${z.f!=null?`, franchise ${eur(z.f)}`:''}${d.filter(y=>groupe(y)===groupe(z)).length>1&&parAn(z)===moinsCher(groupe(z))?', le moins cher':''}</span></span><b>${eur(z.p)}</b></label><button type="button" class="rond" data-dvs="${i}" aria-label="Supprimer ${esc(z.n||'ce devis')}">${IC.croix}</button></li>`).join('')}</ul><p class="det">Le devis coché remplace l’estimation. Moins cher ne veut pas dire mieux : compare aussi la franchise, l’inondation et le vol.</p>`:'<p class="det" style="margin-top:0">Ajoute les prix reçus : ils remplacent l’estimation et entrent dans le coût par mois.</p>'}
    <form id="dv-f"><label class="ch">Assurance<select id="dv-t">${Object.entries(DVT).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></label><label class="ch">Assureur<input type="text" id="dv-n" maxlength="40" autocomplete="off"></label><div class="deux"><label class="ch">Prime, en €<input type="text" inputmode="numeric" id="dv-p" maxlength="7" autocomplete="off"></label><label class="ch">Franchise, en €<input type="text" inputmode="numeric" id="dv-x" maxlength="6" autocomplete="off"></label></div><button class="b ag">Ajouter ce devis</button></form><p class="det">${C.ok?'Gardé dans ton compte, pas partagé.':'Gardé sur cet appareil.'}</p>`,d.length?`${d.length} reçu${d.length>1?'s':''}`:'')}
  ${pli('etapes','Quand faire quoi',et.map(([t,l])=>`<h3 class="aid">${t}</h3><div class="dem">${l.map(([k,t])=>`<label><input type="checkbox" data-q="${k}"${q().includes(k)?' checked':''}><span>${t}</span></label>`).join('')}</div>`).join(''),fait())}
  <p><a class="lien" href="#assurances">Le guide des assurances</a></p>`;
  liePlis(b);lieQ(b,m,()=>{b.querySelector('[data-pli=etapes] summary span').textContent=fait()});
  const garde=l=>{for(const g of['inc','srd']){const y=l.filter(z=>groupe(z)===g);if(y.length&&!y.some(z=>z.c))y.reduce((a,z)=>parAn(z)<parAn(a)?z:a).c=1}if(l.length)K.assur.dv[m.id]=l;else delete K.assur.dv[m.id];K.assur=aOk(K.assur);ecrit('credit',K);blocAssur(m,apres);apres()};
  for(const i of b.querySelectorAll('[data-dvc]'))i.onchange=()=>garde(d.map((z,k)=>groupe(z)===groupe(d[i.dataset.dvc])?{...z,c:k===+i.dataset.dvc?1:0}:z));
  for(const i of b.querySelectorAll('[data-dvs]'))i.onclick=()=>garde(d.filter((_,k)=>k!==+i.dataset.dvs));
  const num=i=>{const t=$(i).value.replace(/[^\d,.]/g,'').replace(',','.');return t===''?null:Math.round(+t)};
  $('dv-f').onsubmit=e=>{e.preventDefault();const p=num('dv-p'),f=num('dv-x');if(!(p>0&&p<1e5)){$('dv-p').setAttribute('aria-invalid',true);$('dv-p').focus();return mot('Indique la prime, en euros.')}if(d.length>=12)return mot('12 devis au plus par bien. Supprimes-en un.');garde([...d,{t:$('dv-t').value,n:$('dv-n').value.trim(),p,...(f!=null&&Number.isFinite(f)?{f}:{})}]);mot('Devis ajouté')};
  b.querySelector('[data-devis]').onclick=()=>{demande(m);ouvre($('d-devis'))};
}
/* Message pour un courtier : préparé ici, envoyé par toi */
function demande(m){
  let l=lit('langue',region(m)==='F'?'nl':'fr'),quoi=emprunt(m)>0?'tout':'hab';const d=$('d-devis'),x=faitsA(m),c=ASSUR.cout(x,optA(),emprunt(m));
  d.innerHTML=`<div class="fh"><h2>Demander un devis</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div><p class="sous">Pour un courtier, un assureur ou ta banque. Envoie-le à plusieurs.</p>
  <div class="seg"><button type="button" class="puce" data-l="nl">Néerlandais</button><button type="button" class="puce" data-l="fr">Français</button></div><div class="seg"><button type="button" class="puce" data-g="tout">Les deux</button><button type="button" class="puce" data-g="hab">Habitation</button><button type="button" class="puce" data-g="srd">Solde restant dû</button></div>
  <label class="ch">Message<textarea id="e-t" rows="14"></textarea></label><p class="det">Relis avant d’envoyer : adresse, montant du crédit, âge et tabac y sont. N’ajoute rien sur ta santé ici, le questionnaire médical de l’assureur sert à ça.</p>
  <div class="act">${navigator.share?'<button type="button" class="b" id="e-sh">WhatsApp ou autre</button>':''}</div><div class="fa"><button type="button" class="b" id="e-cop">Copier</button><a class="b plein" id="e-env" href="#">Envoyer par e-mail</a></div>`;
  const lien=()=>{$('e-env').href=`mailto:?subject=${encodeURIComponent(l==='fr'?'Demande de devis d’assurance':'Offerteaanvraag verzekering')}&body=${encodeURIComponent($('e-t').value)}`},maj=()=>{$('e-t').value=ASSUR.lettre(x,optA(),c,emprunt(m),l==='fr',quoi,lit('nom',''));for(const b of d.querySelectorAll('[data-l]'))b.setAttribute('aria-pressed',b.dataset.l===l);for(const b of d.querySelectorAll('[data-g]'))b.setAttribute('aria-pressed',b.dataset.g===quoi);lien()};
  for(const b of d.querySelectorAll('[data-l]'))b.onclick=()=>{l=b.dataset.l;ecrit('langue',l);maj()};for(const b of d.querySelectorAll('[data-g]'))b.onclick=()=>{quoi=b.dataset.g;maj()};
  $('e-t').oninput=lien;$('e-cop').onclick=async()=>{try{await navigator.clipboard.writeText($('e-t').value);$('e-cop').textContent='Copié'}catch{$('e-t').select()}};if($('e-sh'))$('e-sh').onclick=()=>navigator.share({text:$('e-t').value}).catch(()=>{});maj();
}
/* Page « Assurances » : tes biens, puis le guide */
function assurances(){
  const suivis=D.maisons.filter(m=>libre(m)&&actif(S[m.id])&&S[m.id].st!=='ecartee'),l=(suivis.length?suivis:[...D.maisons].filter(m=>libre(m)&&m.tier!=='N')).sort((a,b)=>b.score-a.score).slice(0,8),o=optA(),b=$('p-assurances');
  b.innerHTML=`<h1 class="titre">Assurances</h1><p class="sous">Ce qu’il te faut pour acheter, ce que ça coûte, et ce qui est gratuit.</p>
  <div class="reg" style="border:0"><p>${[o.age?o.age+' ans':`${ASSUR.DEF.age} ans par défaut`,o.nb===2?`à deux, ${o.q||50} % chacun`:'seul',(n=>n?n>1?'deux fumeurs':o.nb===2?'un fumeur':'fumeur':'non-fumeur')((o.fum||0)+(o.nb===2&&o.fum2||0)),`${eur(o.cont??ASSUR.DEF.cont)} de contenu`,`crédit sur ${K.duree} ans`].join(', ')}.</p><button type="button" class="b plein" data-assur>${['age','fum','cont'].every(k=>U?.[k]!=null)?'Modifier mes infos':'Mettre mes infos'}</button></div>
  <section class="bloc"><h2>${suivis.length?'Les biens que tu suis':'Les mieux notés'}</h2><ul class="ctrl large">${l.map(m=>{const n=ASSUR.NIV[nivA(m)],c=assurM(m);return `<li><span class="et ${n[0]}">${n[1]}</span><div><b><a href="#${esc(m.id)}">${esc(m.ville)}, ${eur(m.prix)}</a></b><span>${fourch(c)} par an${c.lignes.some(z=>z.dv)?', avec tes devis':''}${flat(m)?', immeuble assuré par les charges':''}</span></div></li>`}).join('')}</ul><p class="det">Solde restant dû compris. Ouvre un bien pour voir ce que l’assureur va regarder, et préparer la demande de devis.</p></section>
  <section class="bloc"><h2>Obligatoire, gratuit ou facultatif</h2>${lignesC(ASSUR.couvertures())}</section>
  <section class="bloc"><h2>Quand faire quoi</h2>${ASSUR.etapes().map(([t,l])=>`<h3 class="aid">${t}</h3><ul class="pu">${l.map(z=>`<li>${z[1]}</li>`).join('')}</ul>`).join('')}<p class="det">Sur la fiche d’un bien, cette liste se coche et s’adapte au bien.</p></section>
  <section class="bloc"><h2>Les pièges</h2><ul class="cv">${ASSUR.PIEGES.map(([k,t,s])=>`<li><b>${k}</b><p>${ins(t)}</p><p class="src">${src(s)}</p></li>`).join('')}</ul></section>
  <section class="bloc"><h2>Comment c’est calculé</h2><p>Maison : surface × 1 650 à 2 050 € par m² selon les façades, puis 1,2 à 2,2 € de prime pour 1 000 € à reconstruire, plus le contenu. Un score d’inondation C ou D élargit la fourchette vers le haut : c’est un choix du site, aucun assureur ne publie son barème.</p><p style="margin-top:8px">Appartement : seulement ton contenu, le bâtiment est dans les charges. Solde restant dû : montant emprunté, durée, âge et tabac, d’après des prix publiés par des courtiers. Les banques sont souvent plus chères.</p><p class="det">Prix : ${src('prix1','prix2','prix3','prix4','prix5')}. Règles sur l’eau : ${src('eau','tarif')}. Banque : ${src('banque')}. Panneaux solaires : ${src('solaire')}.</p><p class="det">Vérifié le ${ASSUR.LE}. Ce guide informe, il ne remplace ni un courtier, ni ton notaire, ni les conditions de ton contrat.</p></section>`;
}
/* Sommaire de la fiche, collé en haut de l'écran */
const SOMM=[['s-ctrl','Contrôle'],['s-profil','Budget'],['s-suivi','Suivi'],['s-cout','Coût'],['s-offre','Offre'],['s-trav','Travaux'],['f-as','Assurances'],['s-dem','Questions'],['s-ter','Terrain'],['s-pres','Autour'],['s-tech','Technique']];
function sommaire(){
  const n=$('f-nav'),l=SOMM.filter(([i])=>$(i)&&!$(i).hidden);n.innerHTML=l.map(([i,t])=>`<button type="button" data-va="${i}">${t}</button>`).join('');
  let la='',att=0;const suit=()=>{att=0;if(!n.isConnected||page!=='fiche')return removeEventListener('scroll',vu);let k='';let h=-1e9;for(const [i] of l){const y=$(i)?.getBoundingClientRect().top;if(y<150&&y>h){h=y;k=i}}if(k===la)return;la=k;for(const b of n.children){const o=b.dataset.va===k;b.setAttribute('aria-current',o);if(o)n.scrollTo({left:b.offsetLeft-n.clientWidth/2+b.clientWidth/2,behavior:'smooth'})}},vu=()=>{att||=requestAnimationFrame(suit)};
  addEventListener('scroll',vu,{passive:true});
}
const ligneEtape=m=>{const e=etape(m);return e?`<p>Prochaine étape : ${esc(e[0])}.</p><button type="button" class="b plein ag" data-etape="${e[2]}">${esc(e[1])}</button>`:''};
function fiche(m){
  if(!VU[m.id]){VU[m.id]=new Date().toISOString().slice(0,10);for(const i in VU)if(!D.maisons.some(x=>x.id===i))delete VU[i];ecrit('vus',VU)}
  const ph=photos(m),s=moi(m.id),x=m2(m),f=(k,v)=>v?`<div><b>${esc(v)}</b><span>${k}</span></div>`:'',fn=(q,k,v)=>`<button type="button" data-note="${q}"><b>${+v} / 100</b><span>${k}</span><u>Pourquoi ?</u></button>`,av=(k,v)=>v?`<div><dt>${k}</dt><dd class="maj">${esc(v.t)}</dd></div>`:'',q=questions(m);
  const carteG='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((m.adresse||m.ville)+', Belgique'),im=m.perso?'':'https://imino.be/fr/publication/'+esc(m.id);
  etalonne();$('p-fiche').innerHTML=`<div class="car" role="group" aria-label="Photos"><div class="defile" id="piste" tabindex="0">${ph.map((u,i)=>`<button type="button" data-gal="${i}">${img(u,`Photo ${i+1} sur ${ph.length}`,i>1)}</button>`).join('')||'<div class="vide">Pas de photo pour ce bien</div>'}</div>
  <button type="button" class="sur" id="f-ret" aria-label="Retour">${IC.gauche}</button><button type="button" class="sur" id="f-part" aria-label="Partager">${IC.part}</button>${bCoeur(m)}
  ${ph.length>1?`<button type="button" class="sur fl" id="av" aria-label="Photo précédente">${IC.gauche}</button><button type="button" class="sur fl" id="ap" aria-label="Photo suivante">${IC.droite}</button><button type="button" id="n" data-gal="-1" aria-label="Voir toutes les photos">1 / ${ph.length}</button>`:''}</div>
  ${ph.length>1?`<div id="mini" role="group" aria-label="Miniatures">${ph.map((u,i)=>`<button type="button" aria-label="Aller à la photo ${i+1}">${mini(u)}</button>`).join('')}</div>`:''}
  <div class="tete"><div><h1>${esc(m.ville)}</h1><p>${esc(m.adresse||'Adresse non publiée')}</p></div>${m.perso?plaque(m):`<button type="button" class="plb" data-note="radar" aria-label="Note ${+m.score} sur 100, voir pourquoi">${plaque(m)}</button>`}</div>
  <div class="prix"><b>${eur(m.prix)}</b><span>${m.parking?.oblige&&m.parking.eur?`+ ${eur(m.parking.eur)} de parking obligatoire, `:''}${eur(budget(m).t)} tous frais compris</span></div>${m.enligne?`<p class="vente">${enVente(m)}</p>`:''}${histo(m)?`<p class="vente">Prix : ${histo(m).map(([d,p],i)=>`${eur(p)} ${i?'depuis':''} le ${jour(d)}`.replace(/  /,' ')).join(', puis ')}</p>`:''}<div id="f-et">${libre(m)&&m.dispo?'<span class="et ok">À vendre</span>':''}${etiq(m)}</div>
  <div id="f-ess" class="ess">${essentiel(m)}</div>
  <p class="act" style="margin-top:12px"><a class="b" href="#dossier=${esc(m.id)}">Dossier PDF</a><button type="button" class="b" data-va="s-trav">Budget travaux</button>${m.perso?'<button type="button" class="b" id="f-modif">'+IC.crayon+'Modifier</button><button type="button" class="b" id="f-supp">Supprimer</button>':''}</p>
  ${x?`<div class="jauge"><b>${String(Math.abs(x.p)).replace('.',',')} % ${x.p<0?'sous':'au-dessus de'} la médiane</b> de la commune, au m²<div class="rail"><i style="left:${Math.max(3,Math.min(97,50+x.p))}%"></i></div><small><span>${nb(x.m)} €/m² ici</span><span>médiane ${nb(x.med)} €/m²</span></small></div>`:''}
  <div class="faits">${f('surface',m.surface&&m.surface+' m²')}${f(m.chambres>1?'chambres':'chambre',m.chambres)}${f('PEB',m.peb)}${flat(m)?f(m.etage?'étage'+(m.lift?', avec ascenseur':m.lift===false?', sans ascenseur':''):'étage',m.etage==null?'':m.etage?m.etage+(m.etage>1?'e':'er'):'Rez')+f('charges par mois',m.charges!=null&&eur(m.charges)):f('terrain',m.terrain)}${f(m.gareNom?'gare de '+esc(m.gareNom):'gare',m.gare!=null&&String(m.gare).replace('.',',')+' km')}${m.perso?'':fn('radar',flat(m)?'note calculée':'note du radar',m.score)}${P?fn('moi','ma note',maNote(m)):''}</div>
  <nav id="f-nav" aria-label="Sommaire de la fiche"></nav>
  <section class="bloc" id="s-ctrl" style="margin-top:18px"><h2>Contrôle rapide</h2><div id="f-ctrl">${blocControle(m)}</div></section>
  ${blocProfil(m)}
  <div class="corps"><aside>
    <section class="moi" id="s-suivi"><h2 style="font-size:21px;font-weight:800;margin-bottom:10px">${commun()?'Notre suivi':'Mon suivi'}</h2><div id="f-etape">${ligneEtape(m)}</div><div class="puces">${Object.entries(STATUT).map(([k,t])=>`<button type="button" class="puce" data-st="${k}" aria-pressed="${s.st===k}">${t}</button>`).join('')}</div>
    <label class="ch" id="l-vis"${s.st==='visite'?'':' hidden'}>Date et heure de la visite<input type="datetime-local" id="i-vis" value="${esc(s.visite||'')}"></label><a class="b ag" id="b-ag" target="_blank" rel="noopener" href="#"${s.st==='visite'&&s.visite?'':' hidden'}>Ajouter à Google Agenda</a>
    <label class="ch">Notes<textarea id="i-note" rows="3" placeholder="Impressions, travaux, questions…">${esc(s.note||'')}</textarea></label>${s.vis?`<p class="bil">${esc(bilan(m))}</p>`:''}<div id="f-avis"></div><div id="f-cli"></div><button type="button" class="b ag" id="b-vis">${s.vis?'Reprendre la visite':'Mode visite'}</button><small>${esc([quiM(m.id),ouGarde()].filter(Boolean).join(' '))}</small></section>
    ${blocRoute(m)}
    <section class="bloc" id="s-cout"><h2>Coût par mois</h2><p class="men"><span id="k-t0"></span> <small>par mois</small></p>
    <ul class="pres cout"><li><div><span>Crédit</span><b id="k-m"></b></div></li><li><div><span id="k-pn"></span><b id="k-p"></b></div></li><li><div><span>Chauffage et eau chaude, estimés</span><b id="k-e"></b></div></li>${flat(m)?`<li><div><span>${m.charges!=null?'Charges communes':'Charges communes, estimées'}</span><b id="k-c"></b></div></li>`:''}<li id="k-sl"><div><span>Assurances, estimées</span><b id="k-s"></b></div></li><li id="k-ml"><div><span>Électricité du ménage</span><b id="k-mm"></b></div></li></ul>${flat(m)?'<p class="det">Les charges comprennent parfois le chauffage : il serait alors compté deux fois ici. Demande le détail.</p>':''}<p class="det" id="k-d"></p>
    <details class="nrj"><summary>Prix, droits, notaire : le budget complet</summary><ul class="pres cout" id="k-b"></ul><p class="det" id="k-27"></p></details>
    <label class="cur"><span>Apport<b id="k-a"></b></span><input type="range" id="i-ap" min="0" max="200000" step="5000" value="${+K.apport}"></label>
    <label class="cur"><span>Durée<b id="k-n"></b></span><input type="range" id="i-du" min="10" max="30" step="5" value="${+K.duree}"></label>
    <label class="cur"><span>Taux fixe<b id="k-t"></b></span><input type="range" id="i-ta" min="2" max="7" step="0.05" value="${+K.taux}"></label>
    <details class="nrj"><summary>Régler le prix de l’énergie</summary>
    <label class="cur"><span>Gaz, par kWh<b id="k-g"></b></span><input type="range" id="i-ga" min="0.05" max="0.25" step="0.005" value="${+K.gaz}"></label>
    <label class="cur"><span>Électricité, par kWh<b id="k-l"></b></span><input type="range" id="i-el" min="0.15" max="0.60" step="0.01" value="${+K.elec}"></label>
    <p class="det">Estimation : 70 % de la consommation calculée par le PEB${m.kwh?` (${m.kwh} kWh/m² par an)`:', d’après sa classe'}, car la vraie consommation est souvent plus basse. Demande les factures.</p></details></section>
  </aside><div>
    ${m.plus||m.moins?`<section class="bloc pc"><h2>Pour et contre</h2>${m.plus?`<ul class="p">${coupe(m.plus).map(t=>`<li>${IC.plus}<span>${esc(t)}</span></li>`).join('')}</ul>`:''}${m.moins?`<ul class="m">${coupe(m.moins).map(t=>`<li>${IC.moins}<span>${esc(t)}</span></li>`).join('')}</ul>`:''}</section>`:''}
    ${m.resume?`<section class="bloc"><h2>En bref</h2><p>${esc(m.resume)}</p></section>`:''}
    ${blocOffre(m)}
    <section class="bloc" id="s-trav"></section>
    <section class="bloc" id="f-as"></section>
    <section class="bloc dem" id="s-docs"></section>
    ${q.length?`<section class="bloc dem" id="s-dem"><h2>À demander à l’agence</h2><p class="det" style="margin:0 0 6px">Coche ce qui a sa réponse. Le reste ira dans ton message.</p>${q.map(([k,t])=>`<label><input type="checkbox" data-q="${k}"${(s.q||[]).includes(k)?' checked':''}><span>${esc(t)}</span></label>`).join('')}<button type="button" class="b ag" data-ecrire>Préparer le message</button></section>`:''}
    ${region(m)==='F'&&m.lat?`<section class="bloc" id="s-ter"><h2>${flat(m)?'L’immeuble vu d’en haut':'Le terrain'}</h2><div id="t-carte" aria-label="Carte du terrain"></div><div class="seg">${[['photo','Photo aérienne'],['cadastre','Cadastre'],['eau','Inondation'],['bruit','Bruit']].map(([k,t])=>`<button type="button" class="puce" data-couche="${k}" aria-pressed="${k==='photo'}">${t}</button>`).join('')}</div><p class="det" id="t-leg"></p><div id="t-faits"></div></section>${flat(m)?'':'<section class="bloc" id="b-sol"><h2>Le soleil au jardin</h2><div id="t-sol"><p class="det">Calcul en cours…</p></div></section>'}`:''}
    ${blocPres(m)}
    ${blocDits(m)}
    <section class="bloc" id="s-tech"><h2>Fiche technique</h2><dl>${flat(m)?av('Terrasse',m.terrasse):''}${av('Jardin',m.jardin)}${av('Parking',m.parking)}${Object.entries(m.fiche||{}).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd class="maj">${k==='Précompte'&&!v.startsWith('~')&&prec(m)?`≈ ${eur(prec(m))} par an. `:''}${esc(v)}</dd></div>`).join('')}</dl></section>
    <p style="margin-top:16px"><a class="lien" href="${esc(carteG)}" rel="noopener">Ouvrir dans Google Maps</a>${m.lat?`<a class="lien" id="f-rue" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${(G[m.id]?.pt||[m.lat,m.lng]).join(',')}" rel="noopener">Voir la rue</a>`:''}${m.lat?'<a class="lien" href="#carte" id="f-carte">Voir sur la carte du radar</a>':''}${ok(m.agence)&&im?`<a class="lien" href="${im}" rel="noopener">Annonce Imino</a>`:''}</p>
    <p class="cred">${m.enligne?'La date de mise en vente est celle de la première apparition sur Imino, l’annonce peut être plus ancienne ailleurs. ':''}${m.perso?`Ajouté à la main${m.premier?' le '+jour(m.premier):''}. Le site ne connaît que ce qui a été rempli : prix, disponibilité et détails ne se mettent pas à jour tout seuls.`:flat(m)?`Repéré par le site le ${jour(m.premier||m.vu)}, vu pour la dernière fois le ${jour(m.vu)}. La note des appartements est calculée par le site, pas par le mail : prix au m² 25 points, PEB 20, transports 15, extérieur 12, parking 10, taille 10, étage et ascenseur 8, moins les charges au-delà de 150 € par mois et les soucis signalés. Étage, taille de l’immeuble, charges et parking sont lus automatiquement dans le texte de l’agence, vérifie-les.`:`Repérée par le radar le ${jour(m.premier||m.vu)}, vue pour la dernière fois le ${jour(m.vu)}.`}${W?' Transports en commun : <a href="https://transitous.org/sources/">Transitous et ses sources</a>. Voiture : <a href="https://project-osrm.org/">OSRM</a>. Données © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>. Durée en pointe : estimation, durée hors pointe × 1,5.':''} <a href="https://github.com/Mehdilab123/radar-maison">Code et contact</a></p>
  </div></div>
  <div class="pied"><button type="button" class="b plein" data-ecrire>Contacter</button>${contact(m).tel?`<a class="b" href="tel:${contact(m).tel.replace(/[^\d+]/g,'')}">Appeler</a>`:''}${ok(m.agence)||im?`<a class="b" href="${ok(m.agence)||im}" rel="noopener">Annonce</a>`:''}${bComp(m,'b')}</div>`;
  /* Photo affichée et suivante : la plus grande version publiée par l'agence */
  if(ph.length){
    const p=$('piste'),plus=()=>{const k=Math.round(p.scrollLeft/p.clientWidth);for(const j of[k,k+1]){const i=p.children[j]?.querySelector('img');if(i)PHOTOS.ameliore(i,ph[j])}};let t;plus();p.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(plus,140)});
    const l=(m.photos||[]).filter(brut),v=l.slice(0,l.findIndex(u=>!vig(u)));
    if(!m.nettes&&!(m.id in N)&&v.length&&v.length<4&&!m.photosAgence)PHOTOS.retrouve(v,l[v.length]).then(r=>{N[m.id]=r?Object.fromEntries(v.map((u,i)=>[cleV(u),r[i]])):0;ecrit('nettes',N);if(r&&p.isConnected)r.forEach((u,i)=>{SEC[u]=v[i];ph[i]=u;for(const e of[p,$('mini')]){const im=e?.children[i]?.querySelector('img');if(im){im.dataset.s=v[i];im.src=u}}})}).catch(()=>{});
  }
  if(ph.length>1){
    const p=$('piste'),i=()=>Math.round(p.scrollLeft/p.clientWidth),va=k=>p.scrollTo({left:((k+ph.length)%ph.length)*p.clientWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
    p.onscroll=()=>{$('n').textContent=i()+1+' / '+ph.length};$('av').onclick=()=>va(i()-1);$('ap').onclick=()=>va(i()+1);
    p.onkeydown=e=>{if(e.key==='ArrowRight'){e.preventDefault();va(i()+1)}if(e.key==='ArrowLeft'){e.preventDefault();va(i()-1)}};
  }
  for(const b of $('p-fiche').querySelectorAll('[data-gal]'))b.onclick=()=>{const p=$('piste'),k=b.dataset.gal<0?Math.round(p.scrollLeft/p.clientWidth):+b.dataset.gal;ouvre($('d-photos'));PHOTOS.ouvre($('d-photos'),ph,k,{img,mini,IC,titre:esc(m.ville),ferme,change:i=>p.scrollTo({left:i*p.clientWidth,behavior:'instant'})})};
  if($('mini')){const p=$('piste'),l=[...$('mini').children],ici=()=>{const i=Math.round(p.scrollLeft/p.clientWidth);l.forEach((b,k)=>b.setAttribute('aria-current',k===i));$('mini').scrollTo({left:l[i]?.offsetLeft-$('mini').clientWidth/2+30,behavior:'smooth'})};l.forEach((b,k)=>b.onclick=()=>p.scrollTo({left:k*p.clientWidth,behavior:'instant'}));p.addEventListener('scrollend',ici);l[0].setAttribute('aria-current',true);
    /* Safari ancien n'a pas scrollend */if(!('onscrollend' in window)){let t;p.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(ici,120)})}}
  $('f-ret').onclick=()=>pas>1?history.back():location.hash='';
  if(m.perso){$('f-modif').onclick=()=>{ajoute({id:m.id});ouvre($('d-ajout'))};$('f-supp').onclick=()=>{const a=S[m.id];delete S[m.id];ecrit('suivi',S);mesBiens();location.hash='suivi';mot('Bien supprimé','Annuler',()=>{S[m.id]=a;ecrit('suivi',S);mesBiens();rend()})}}
  $('f-part').onclick=async()=>{if(m.perso&&!m.agence)return mot('Ce bien n’a pas de lien à partager. Ta liste commune le montre déjà.');const u=m.perso?m.agence:location.origin+location.pathname+'#'+m.id;try{if(navigator.share)await navigator.share({title:`${m.ville}, ${eur(m.prix)}`,url:u});else{await navigator.clipboard.writeText(u);mot('Lien copié')}}catch{}};
  if($('f-carte'))$('f-carte').onclick=()=>{vise=m.id};
  for(const b of $('p-fiche').querySelectorAll('[data-st]'))b.onclick=()=>{const st=moi(m.id).st===b.dataset.st?'':b.dataset.st;note(m.id,{st},m);for(const o of $('p-fiche').querySelectorAll('[data-st]'))o.setAttribute('aria-pressed',o.dataset.st===st);$('l-vis').hidden=st!=='visite';ag();$('f-et').innerHTML=(libre(m)&&m.dispo?'<span class="et ok">À vendre</span>':'')+etiq(m);$('f-etape').innerHTML=ligneEtape(m);if(st==='ecartee')mot('Écarté : ce bien ne sera plus dans la liste.')};
  $('f-etape').onclick=e=>{const b=e.target.closest('[data-etape]')?.dataset.etape;if(b==='ecrire'){message(m);ouvre($('d-agence'))}else if(b==='visite'){visite(m);ouvre($('d-visite'))}else if(b==='offre')$('s-offre')?.scrollIntoView({behavior:'smooth'})};
  const ag=()=>{const s=moi(m.id);$('b-ag').hidden=!(s.st==='visite'&&s.visite);if(!$('b-ag').hidden)$('b-ag').href=agenda(m)};ag();$('b-ag').onclick=ag;
  $('i-vis').onchange=e=>{note(m.id,{visite:e.target.value},m);ag();$('f-etape').innerHTML=ligneEtape(m)};$('i-note').oninput=e=>note(m.id,{note:e.target.value},m);
  lieQ($('p-fiche'),m);
  const ct=cents,calc=()=>{const e=emprunt(m),qt=Math.round(e/prixT(m)*100),x=mois(m);$('k-t0').textContent='≈ '+eur(x.t);$('k-m').textContent=eur(x.c);$('k-pn').textContent=x.estime?'Précompte, moyenne du radar':'Précompte';$('k-p').textContent=eur(x.p);$('k-e').textContent=x.e==null?'Inconnu':eur(x.e);if($('k-c'))$('k-c').textContent=eur(x.ch);$('k-s').textContent=eur(x.a);$('k-sl').hidden=!!K.assur.non;$('k-mm').textContent=eur(x.m);$('k-ml').hidden=!x.m;if($('as-cout'))$('as-cout').innerHTML=coutA(m);
    $('k-a').textContent=eur(K.apport);$('k-n').textContent=K.duree+' ans';$('k-t').textContent=K.taux.toFixed(2).replace('.',',')+' %';$('k-g').textContent=ct(K.gaz);$('k-l').textContent=ct(K.elec);
    const b=budget(m),a=budget(m,true);
    $('k-b').innerHTML=[['Prix demandé',m.prix],...(prixT(m)>m.prix?[['Parking obligatoire',prixT(m)-m.prix]]:[]),['Droits d’enregistrement'+tauxD(m),b.d],['Notaire et acte d’achat',b.n],['Acte de crédit',b.c],['Total',b.t],['Ton apport',-Math.min(K.apport,b.t)],['À emprunter',b.l]].map(([k,v])=>`<li${/Total|emprunter/.test(k)?' class="fort"':''}><div><span>${k}</span><b>${v<0?'− '+eur(-v):eur(v)}</b></div></li>`).join('');
    $('k-27').textContent=(region(m)==='F'&&!TAUX27&&reduit()?`Avec un compromis signé avant le 1er janvier 2027, les droits seraient à 2 % : ${eur(b.d-a.d)} de moins. `:'')+(reduit()?'Vaut pour un seul logement, où tu habites.'+(U?.bien==='vend'?` Le tien doit être vendu dans les ${REVENTE[region(m)]}.`:''):`Taux plein : ${pourquoi()}.`)+' Pas compris : expertise de la banque, assurances payées en une fois, travaux, déménagement.';
    $('k-d').textContent=`Pour ${eur(e)} empruntés, soit ${qt} % du prix.${qt>90?' Au-delà de 90 %, les banques demandent en général un taux plus élevé.':''} ${[K.assur.non&&'assurances',!x.m&&'électricité du ménage'].filter(Boolean).join(' et ').replace(/^./,z=>'Pas compté : '+z)}`;ecrit('credit',K);$('f-ess').innerHTML=essentiel(m);if(U)$('f-prof').innerHTML=contenuProfil(m);if(!$('s-trav').contains(document.activeElement))blocTravaux(m)};
  for(const [i,k] of[['i-ap','apport'],['i-du','duree'],['i-ta','taux'],['i-ga','gaz'],['i-el','elec']])$(i).oninput=e=>{K[k]=+e.target.value;calc()};blocAssur(m,()=>calc());calc();blocManque(()=>{calc();if(!$('f-as').contains(document.activeElement))blocAssur(m,()=>calc())});
  $('b-vis').onclick=()=>{visite(m);ouvre($('d-visite'))};
  for(const b of $('p-fiche').querySelectorAll('[data-ecrire]'))b.onclick=()=>{message(m);ouvre($('d-agence'))};
  blocDocs(m);if($('of-go'))$('of-go').onclick=()=>{offreF(m);ouvre($('d-offre'))};
  blocTravaux(m);blocAvis(m);pelli($('f-cli'),m);sommaire();remplit(m);if($('t-carte')){blocTerrain(m);if($('b-sol'))blocSoleil(m)}
}

/* Carte */
let vise='',marques={},sigF='';
const charge=(t,a)=>new Promise((r,j)=>{const e=Object.assign(document.createElement(t),a);e.onload=r;e.onerror=j;document.head.append(e)});
let lf;const leaflet=()=>window.L?Promise.resolve():lf??=Promise.all([charge('link',{rel:'stylesheet',href:'leaflet/leaflet.css'}),charge('script',{src:'leaflet/leaflet.js'})]).catch(e=>{lf=null;throw e});
async function pageCarte(){
  try{await leaflet()}catch{$('carte').innerHTML='<div class="vide">La carte n’a pas pu être chargée. Recharge la page.</div>';return}
  if(page!=='carte')return;
  const neuf=!carte;
  if(neuf){carte=L.map('carte',{zoomSnap:.25,zoomControl:matchMedia('(min-width:760px)').matches});L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(carte);carte.on('click',()=>apercu(null))}
  carte.invalidateSize();for(const k in marques)marques[k].remove();marques={};
  const n=nF(),sg=JSON.stringify(fOk(F)),l=D.maisons.filter(m=>m.lat&&(passe(m)||m.id===vise));
  $('c-filtres').innerHTML=`<button type="button" class="puce${n?' actif':''}" data-filtres>${IC.filtre}Filtres${n?' ('+n+')':''}</button><span>${nMais(l.length)}</span>`;
  for(const m of l){marques[m.id]=L.marker([m.lat,m.lng],{title:(flat(m)?'Appartement, ':'')+m.ville+', '+eur(m.prix),zIndexOffset:m.score*20,icon:L.divIcon({className:'mk'+(flat(m)?' app':'')+(moi(m.id).fav?' fav':m.score<70?' bas':''),html:Math.round(m.prix/1000)+'k',iconSize:null})}).addTo(carte).on('click',()=>apercu(m))}
  if(W)marques.travail=L.marker(W,{interactive:false,zIndexOffset:3000,icon:L.divIcon({className:'mk tr',html:'Travail',iconSize:null})}).addTo(carte);
  const v=l.find(m=>m.id===vise);if(v){carte.setView([v.lat,v.lng],15);apercu(v)}else{if((neuf||sg!==sigF)&&l.length)carte.fitBounds(l.map(m=>[m.lat,m.lng]),{padding:[30,30],maxZoom:15});apercu(null)}
  vise='';sigF=sg;
}
const ligne=(m,plus='')=>`<a class="lg" href="#${esc(m.id)}">${photos(m)[0]?mini(photos(m)[0]):'<span class="vide">Pas de photo</span>'}<div><h3>${esc(m.ville)}</h3><p><b style="color:var(--ink)">${eur(m.prix)}</b>${libre(m)?'':', '+esc(genre(m,DISPO[m.dispo]||'Indisponible').toLowerCase())}</p>${plus||`<p>${esc(bref(m))}</p>`}</div></a>`;
function apercu(m){for(const e of document.querySelectorAll('.mk.ici'))e.classList.remove('ici');$('apercu').innerHTML=m?ligne(m,`<p>${esc(bref(m))}</p>${W?`<p>${esc(enVoiture(m,POINTE))} en heure de pointe</p>`:''}`):'';if(m)marques[m.id]?.getElement()?.classList.add('ici')}

/* ---------- Ajouter un bien trouvé ailleurs */
function ajoute(pre={}){
  const d=$('d-ajout'),id=pre.id,b0=id&&AJOUT.ok(S[id]?.v?.b)||pre.b||{};let b={...b0},t=b.t||(F.type==='appart'?'appart':'maison');
  const ch=(k,n,x='',type='text',plus='')=>`<label class="ch">${n}<span class="un"><input type="${type}" data-b="${k}" value="${esc(b[k]??'')}" autocomplete="off" enterkeyhint="next"${type==='text'&&plus!=='t'?' inputmode="numeric"':''}${plus==='t'?' maxlength="90"':' maxlength="12"'}>${x?`<i>${x}</i>`:''}</span></label>`,sel=(k,n,l)=>`<label class="ch">${n}<select data-b="${k}">${[['','Je ne sais pas'],...l].map(([v,z])=>`<option value="${v}"${String(b[k]??'')===String(v)?' selected':''}>${z}</option>`).join('')}</select></label>`;
  const dess=(info,err)=>{const A=t==='appart',plus=['an','rc','te','cc','et','el','ch','ja','pa','tel','mail','kw'].some(k=>b[k]!=null);
    d.innerHTML=`<div class="fh"><h2>${id?'Modifier ce bien':'Ajouter un bien'}</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>
    ${id?'':`<p class="sous">Trouvé sur Immoweb, chez une agence ou par quelqu’un ? Il aura son coût par mois, ses travaux et sa place dans ton suivi.</p>
    <label class="ch">Lien et texte de l’annonce<textarea id="aj-t" rows="4" placeholder="Colle ici le lien, et si possible tout le texte de la page"></textarea></label><p class="act" style="margin-top:10px"><button type="button" class="b" id="aj-lis">Remplir d’après ce texte</button></p><p class="det" id="aj-i" role="status">${info||'Le site ne peut pas ouvrir ces pages lui-même. Ce que tu colles est lu ici, sur ton appareil.'}</p>`}
    <div class="seg" role="group" aria-label="Type de bien" style="margin-top:18px">${[['maison','Maison'],['appart','Appartement']].map(([k,n])=>`<button type="button" class="puce" data-bt="${k}" aria-pressed="${t===k}">${n}</button>`).join('')}</div>
    ${ch('p','Prix demandé','€')}<div class="deux">${ch('cp','Code postal')}${ch('vi','Commune','','text','t')}</div>${ch('ru','Rue et numéro, si tu les connais','','text','t')}
    <div class="deux">${ch('s','Surface habitable','m²')}${ch('c','Chambres')}</div>${sel('k','PEB',AJOUT.PEB.map(x=>[x,x]))}
    <details class="nrj" id="aj-plus"${plus?' open':''}><summary>Plus de détails, pour des calculs plus justes</summary>
    <div class="deux">${ch('an','Année de construction')}${ch('rc','Revenu cadastral','€')}</div><div class="deux">${A?ch('cc','Charges par mois','€')+ch('et','Étage, 0 pour le rez'):ch('te','Terrain','m²')+ch('kw','Consommation du PEB','kWh/m²')}</div>
    <div class="deux">${sel('ch','Chauffage',Object.entries(AJOUT.CHAUF))}${sel('el','Électricité',[['ok','Conforme'],['non','Non conforme']])}</div><div class="deux">${sel('ja','Jardin',[[1,'Oui'],[0,'Non']])}${sel('pa','Garage ou parking',[[1,'Oui'],[0,'Non']])}</div>
    <div class="deux">${ch('tel','Téléphone','','tel','t')}${ch('mail','E-mail','','email','t')}</div></details>
    ${ch('l','Lien de l’annonce','','url','t')}${id?`<label class="ch">Disponibilité<select data-b="di">${[['','À vendre'],['OPTION','Sous option'],['SOLD','Vendu']].map(([v,z])=>`<option value="${v}"${(b.di||'')===v?' selected':''}>${z}</option>`).join('')}</select></label>`:''}
    <p class="alerte" role="alert" id="aj-e"${err?'':' hidden'}>${err||''}</p><div class="fa"><button type="button" class="b plein" id="aj-ok">${id?'Enregistrer':'Ajouter à mon suivi'}</button></div>`;
    if($('aj-lis'))$('aj-lis').onclick=()=>remplit2($('aj-t').value);
    for(const x of d.querySelectorAll('[data-bt]'))x.onclick=()=>{b=lire();t=x.dataset.bt;const v=$('aj-t')?.value;dess($('aj-i')?.innerHTML);if(v)$('aj-t').value=v;d.querySelector(`[data-bt="${t}"]`).focus()};
    $('aj-ok').onclick=garde};
  const TX=['vi','ru','tel','mail','l','k','ch','el','di'],lire=()=>{const o={...b,t};for(const i of d.querySelectorAll('[data-b]')){const k=i.dataset.b,v=i.value.trim();if(!v){delete o[k];continue}o[k]=TX.includes(k)?v:AJOUT.nombre(v)}return o};
  const remplit2=v=>{if(!v.trim())return dess('Colle d’abord le lien ou le texte de l’annonce.');const x=AJOUT.lis(v),n=Object.keys(x).filter(k=>!['l','t'].includes(k)).length;b={...lire(),...x};t=x.t||t;dess(n>3?`<b>${n} infos trouvées.</b> Relis-les avant d’ajouter, une erreur est possible.`:n||x.l?`<b>${x.vi?`Commune reconnue : ${esc(x.vi)}.`:'Lien reconnu.'}</b> Colle aussi le texte de la page pour remplir le reste, ou complète à la main.`:'<b>Rien de reconnu.</b> Complète à la main : prix, code postal et commune suffisent.');$('aj-t').value=v;d.querySelector('#aj-i').scrollIntoView({block:'nearest'})};
  const garde=async()=>{
    const o=lire(),er=$('aj-e'),dit=x=>{er.innerHTML=x;er.hidden=false;er.scrollIntoView({block:'nearest'})};if(t!=='appart')delete o.t;if(o.l&&!/^https?:\/\//.test(o.l))o.l='https://'+o.l;if(o.l)o.l=o.l.replace(/^http:/,'https:');
    if(!(o.p>=1000))return dit('Il manque le prix demandé.');if(!(o.cp>=1000&&o.cp<=9999))return dit('Il manque le code postal, avec quatre chiffres.');if(!o.vi)return dit('Il manque la commune.');
    const v=AJOUT.ok(o);if(!v)return dit('Vérifie le prix, le code postal et la commune.');
    const num=x=>plat(x).replace(/[^a-z0-9]+/g,' ').trim(),dj=!id&&D.maisons.find(m=>(v.l&&(m.agence||'').replace(/\/$/,'')===v.l.replace(/\/$/,''))||(v.ru&&num(m.adresse).startsWith(num(v.ru)+' ')&&(num(m.adresse).includes(String(v.cp))||plat(m.ville)===plat(v.vi))));
    if(dj)return dit(`Ce bien est déjà dans le site : <a href="#${esc(dj.id)}" id="aj-dj">${esc(dj.ville)}, ${eur(dj.prix)}</a>.`),$('aj-dj').onclick=e=>{e.preventDefault();ferme();setTimeout(()=>{location.hash=dj.id},80)};
    $('aj-ok').disabled=true;$('aj-ok').textContent='Recherche du lieu…';v.le=b0.le||new Date().toLocaleDateString('sv');
    if(v.ru!==b0.ru||v.cp!==b0.cp||v.vi!==b0.vi||v.la==null){delete v.la;delete v.lo;for(const q of[v.ru&&`${v.ru}, ${v.cp} ${v.vi}`,`${v.cp} ${v.vi}`].filter(Boolean)){try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=be&q='+encodeURIComponent(q),{...REF,signal:AbortSignal.timeout?.(8000)}),x=(await r.json())[0];if(x){v.la=+(+x.lat).toFixed(5);v.lo=+(+x.lon).toFixed(5);break}}catch{break}}}
    const k=id||crypto.randomUUID();S[k]={...S[k],...(id?{}:{fav:true}),v:{...S[k]?.v,ville:v.vi,prix:v.p,b:v}};if(id){delete V[k];delete T[k];delete G[k];ecrit('voiture',V);ecrit('transport',T);ecrit('terrain',G)}
    mesBiens();const m=D.maisons.find(x=>x.id===k);note(k,{},m);if(!R0[k]&&m){R0[k]=repere(m);ecrit('repere',R0)}voitures().catch(()=>{});change=true;
    if(document.querySelector('dialog[open]')===d){ferme();setTimeout(()=>{if(!id)location.hash=k;mot(id?'Modifications enregistrées':v.la==null?'Ajouté. Le lieu n’a pas été trouvé, donc pas de trajet.':'Ajouté à ton suivi')},90)}else rend();
  };
  dess(pre.info);if(pre.texte){const x=pre.texte;remplit2(x)}
}
/* Reçu par « Partager » depuis une autre app (manifest.json, share_target) */
function recu2(){const q=new URLSearchParams(location.search),t=['title','text','url'].map(k=>q.get(k)).filter(Boolean).join('\n');if(!t)return;history.replaceState(null,'',location.pathname+location.hash);if(document.querySelector('dialog[open]'))return;ajoute({texte:t.slice(0,20000)});ouvre($('d-ajout'))}

/* ---------- Documents à recevoir, cochés dans S[id].q avec le préfixe « d- » */
const recuD=(m,k)=>(moi(m.id).q||[]).includes('d-'+k),docsM=m=>{const x=faitsA(m);return DEM.docs({reg:region(m),app:flat(m),annee:x.annee,chauf:x.chauf,loue:loue(m)})},manqueD=m=>docsM(m).filter(z=>!recuD(m,z[0]));
function blocDocs(m){
  const l=docsM(m),n=l.length-manqueD(m).length,z=$('s-docs'),r=region(m);
  z.innerHTML=`<h2>Documents</h2><p class="det" style="margin:0 0 6px">${n===l.length?'Tu as tout reçu.':`${n} reçu${n>1?'s':''} sur ${l.length}. À avoir en main avant une offre, ou au plus tard avant le compromis.`}</p>${l.map(([k,t])=>`<label><input type="checkbox" data-do="${k}"${recuD(m,k)?' checked':''}><span>${esc(t)}</span></label>`).join('')}${n<l.length?`<button type="button" class="b ag" id="do-r">Réclamer ce qui manque</button>`:''}<p class="det">Le vendeur ou son agence doit les fournir. ${flat(m)?'Ceux de la copropriété viennent du syndic, article 3.94 du Code civil. ':''}Sources : ${[r==='F'?DEM.S.vl:r==='B'?DEM.S.bx:null,DEM.S.no].filter(Boolean).map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(', ')}.</p>`;
  for(const c of z.querySelectorAll('[data-do]'))c.onchange=()=>{const q=new Set(moi(m.id).q||[]),k='d-'+c.dataset.do,lie=l.find(x=>x[0]===c.dataset.do)[3];c.checked?q.add(k):q.delete(k);if(lie)c.checked?q.add(lie):q.delete(lie);note(m.id,{q:[...q],...(actif(moi(m.id))?{}:{fav:true})},m);const qi=lie&&document.querySelector(`#s-dem [data-q="${lie}"]`);if(qi)qi.checked=c.checked;blocDocs(m);z.querySelector(`[data-do="${c.dataset.do}"]`).focus({preventScroll:true})};
  if($('do-r'))$('do-r').onclick=()=>{message(m,'docs');ouvre($('d-agence'))};
}

/* ---------- Brouillon d'offre. S[id].v.of = {p : prix, fin : date limite, le : date d'envoi} */
const ofOk=x=>x&&Number.isFinite(x.p)&&x.p>0&&/^\d{4}-\d\d-\d\d$/.test(x.fin||'')?{p:Math.round(x.p),fin:x.fin,...(/^\d{4}-\d\d-\d\d$/.test(x.le||'')&&{le:x.le})}:undefined,ofM=m=>ofOk(moi(m.id).v?.of);
const pOffre=m=>{const o=ofM(m);return `${o?`<p class="alerte">Offre de <b>${eur(o.p)}</b> envoyée${o.le?` le ${jour(o.le)}`:''}, valable jusqu’au ${jour(o.fin)}.</p>`:''}<p class="act" style="margin-top:12px"><button type="button" class="b" id="of-go">${o?'Refaire une offre':'Préparer mon offre'}</button></p>`};
function offreF(m){
  const d=$('d-offre'),x0=faitsA(m),x={reg:region(m),app:flat(m),annee:x0.annee,chauf:x0.chauf,elec:x0.elec,loue:loue(m),vend:U?.bien==='vend'},C=DEM.conditions(x),r=offre(m),plus=n=>{const j=new Date();j.setDate(j.getDate()+n);return j.toLocaleDateString('sv')},ac=ofM(m);
  const credit=p=>Math.ceil(emprunt({...m,prix:p})/1000)*1000,o={nom:lit('nom',''),prix:ac?.p||r?.haut||m.prix,fin:plus(7),sem:4,c:C.filter(c=>c[4]).map(c=>c[0]),l:x.reg==='F'?'nl':'fr',auj:plus(0)};let cr=credit(o.prix)>0,main=false;
  const jl=(t,l)=>new Date(t+'T12:00').toLocaleDateString(l,{day:'numeric',month:'long',year:'numeric'}).replace(/^1 (?=\p{L}+ )/u,l==='fr-BE'?'1er ':'1 '),texte=()=>DEM.offre({...o,credit:cr?credit(o.prix):0,bien:`${o.l==='nl'?flat(m)?'appartement':'woning':flat(m)?'appartement':'maison'}, ${m.adresse||m.ville}`},x,eur,jl);
  d.innerHTML=`<div class="fh"><h2>Préparer mon offre</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div><p class="sous">${esc(m.ville)}, demandé ${eur(m.prix)}</p>
  <p class="alerte"><b>Une offre acceptée t’engage.</b> Ceci est un brouillon : fais-le relire par un notaire avant de l’envoyer. <a href="${DEM.S.of[1]}" target="_blank" rel="noopener">Pourquoi, sur notaire.be</a></p>
  <div class="deux"><label class="ch">Prix offert<span class="un"><input type="text" inputmode="numeric" id="of-p" maxlength="11" value="${nb(o.prix)}"><i>€</i></span></label><label class="ch">Valable jusqu’au<input type="date" id="of-f" min="${plus(0)}" value="${o.fin}"></label></div><p class="det" id="of-d"></p>
  <label class="ch">Nom et adresse des acheteurs<input type="text" id="of-n" maxlength="120" autocomplete="name" value="${esc(o.nom)}"></label>
  <p class="fg">Conditions</p><label class="coche"><input type="checkbox" id="of-c"${cr?' checked':''}><span><b>Obtenir mon crédit</b><br><small id="of-cr"></small></span></label><label class="ch" id="of-sl">Délai pour l’obtenir, après le compromis<select id="of-s">${[3,4,5,6,8].map(n=>`<option value="${n}"${n===o.sem?' selected':''}>${n} semaines</option>`).join('')}</select></label>
  ${C.map(([k,t,,,v])=>`<label class="coche"><input type="checkbox" data-oc="${k}"${v?' checked':''}><span>${t}</span></label>`).join('')}
  <div class="seg" style="margin-top:16px"><button type="button" class="puce" data-ol="nl">Néerlandais</button><button type="button" class="puce" data-ol="fr">Français</button></div>
  <label class="ch">Brouillon<textarea id="of-t" rows="16"></textarea></label>
  <div class="act" style="margin-top:12px"><button type="button" class="b" id="of-pdf">Télécharger le PDF</button><button type="button" class="b" id="of-co">Copier le texte</button><button type="button" class="b" id="of-en">J’ai envoyé cette offre</button></div>
  <div class="fa"><a class="b plein" id="of-no" href="#">Envoyer à mon notaire</a></div>`;
  const maj=garde=>{const k=credit(o.prix),e=(o.prix/m.prix-1)*100;$('of-cr').textContent=k>0?`${eur(k)}, avec ${eur(K.apport)} d’apport`:'Ton apport couvre tout';$('of-sl').hidden=!cr;$('of-d').textContent=`${Math.abs(e)<.05?'Le prix demandé':`${Math.abs(e).toFixed(1).replace('.',',')} % ${e<0?'sous':'au-dessus du'} ${e<0?'le ':''}prix demandé`}. Tous frais compris : ${eur(budget({...m,prix:o.prix}).t)}.${r&&o.prix<r.bas?' C’est plus bas que le repère du site, l’offre risque d’être refusée tout de suite.':''}`;
    if(!garde)$('of-t').value=texte();for(const b of d.querySelectorAll('[data-ol]'))b.setAttribute('aria-pressed',b.dataset.ol===o.l);
    $('of-no').href='mailto:?subject='+encodeURIComponent(`Offre d’achat à relire, ${m.adresse||m.ville}`)+'&body='+encodeURIComponent(`Bonjour,\n\nPouvez-vous relire cette offre avant que je l’envoie ?${m.agence||!m.perso?` Annonce : ${m.agence||'https://imino.be/fr/publication/'+m.id}`:''}\n\n${$('of-t').value}`)};
  $('of-p').onchange=e=>{const v=nombreU(e.target.value);if(v>=1000&&v<2e7){o.prix=v;e.target.value=nb(v)}else{e.target.value=nb(o.prix);mot('Écris un prix en euros')}maj()};$('of-p').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
  $('of-f').onchange=e=>{if(e.target.value>=plus(0))o.fin=e.target.value;else e.target.value=o.fin;maj()};$('of-n').oninput=e=>{o.nom=e.target.value.trim();maj()};$('of-c').onchange=e=>{cr=e.target.checked;maj()};$('of-s').onchange=e=>{o.sem=+e.target.value;maj()};
  for(const i of d.querySelectorAll('[data-oc]'))i.onchange=()=>{o.c=[...d.querySelectorAll('[data-oc]:checked')].map(z=>z.dataset.oc);maj()};for(const b of d.querySelectorAll('[data-ol]'))b.onclick=()=>{o.l=b.dataset.ol;maj()};
  $('of-t').oninput=()=>maj(true);$('of-co').onclick=async()=>{try{await navigator.clipboard.writeText($('of-t').value);$('of-co').textContent='Texte copié'}catch{$('of-t').select()}};
  const pdf=()=>PAPIER.fichier($('of-t').value,`${o.l==='nl'?'Aankoopbod':'Offre d’achat'}, ${m.adresse||m.ville}`,`${o.l==='nl'?'Aankoopbod':'Offre'}-${plat(m.ville).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').replace(/^./,c=>c.toUpperCase())}.pdf`),charge=f=>{const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;d.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4)};
  const trou=()=>/\[[^\]]*\]/.test($('of-t').value);
  $('of-pdf').onclick=()=>{if(trou()){$('of-n').focus();return mot('Ajoute d’abord le nom et l’adresse des acheteurs')}charge(pdf());mot('PDF téléchargé')};
  /* Sur téléphone, le PDF part en pièce jointe. Sur ordinateur, il est téléchargé et le mail s'ouvre à côté. */
  $('of-no').onclick=async e=>{if(trou()){e.preventDefault();$('of-n').focus();return mot('Ajoute d’abord le nom et l’adresse des acheteurs')}const f=pdf(),x={files:[f],title:'Offre d’achat à relire',text:'Bonjour, pouvez-vous relire cette offre avant que je l’envoie ? Elle est en pièce jointe.'};
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.(x)){e.preventDefault();try{await navigator.share(x)}catch(r){if(r.name!=='AbortError'){charge(f);mot('Partage impossible, le PDF est téléchargé')}}}else{charge(f);mot('PDF téléchargé : joins-le au mail')}};
  $('of-en').onclick=()=>{note(m.id,{st:'offre',v:{...moi(m.id).v,of:{p:o.prix,fin:o.fin,le:o.auj}}},m);change=true;ferme();setTimeout(()=>mot('Offre notée. Tu auras un rappel avant sa fin.'),90)};
  maj();
}

/* ---------- À faire : tout ce qui attend une action, le plus pressé d'abord */
function aFaire(){
  const l=[],now=Date.now(),H=36e5,p=(o,m,t,s,b)=>l.push({o,m,t,s,b}),jr=t=>Math.round((new Date(t).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/864e5),dans=t=>{const j=jr(t);return j===0?'aujourd’hui':j===1?'demain':'dans '+j+' jours'};
  for(const [id,s] of Object.entries(S)){const m=D.maisons.find(x=>x.id===id);if(!m||!actif(s)||s.st==='ecartee')continue;const v=esc(m.ville),r=R0[id],tv=s.st==='visite'&&s.visite?+new Date(s.visite):0,of=ofM(m),j=s.ct?Math.floor((now-new Date(s.ct))/864e5):0;
    if(r&&(m.prix!==r.p||(m.dispo||'AVAILABLE')!==r.d))p(2,m,m.prix!==r.p?`${v} : le prix ${m.prix<r.p?'baisse':'monte'}`:`${v} : ${esc(genre(m,DISPO[m.dispo]||'Disponible').toLowerCase())}`,m.prix!==r.p?`${eur(r.p)}, puis ${eur(m.prix)}`:'La disponibilité a changé',['vu','C’est vu']);
    if(!libre(m))continue;
    if(tv>now-H){const n=jr(tv);p(n<2?0:4,m,`Visite à ${v} ${dans(tv)}`,quand(s.visite),['visite','Mode visite'])}else if(tv)p(1,m,`Noter la visite de ${v}`,'Tant que c’est frais',['visite','Noter']);
    else if(s.st==='visite')p(5,m,`Fixer la date pour ${v}`,'Visite prévue, sans date',['ecrire','Écrire']);
    if(s.st==='offre'&&of){const n=jr(of.fin+'T18:00');p(n<2?0:4,m,n<0?`Offre expirée à ${v}`:`Offre à ${v} : réponse attendue`,`${eur(of.p)}, ${n<0?'sans réponse avant le':'valable jusqu’au'} ${jour(of.fin)}`,['ecrire','Écrire'])}
    if(j>=3&&(!s.st||s.st==='contacter'))p(3,m,`Relancer l’agence pour ${v}`,`Message préparé il y a ${j} jours`,['ecrire','Relancer']);else if(s.st==='contacter'&&!s.ct)p(6,m,`Écrire à l’agence pour ${v}`,'Le message est presque prêt',['ecrire','Écrire']);
    if((s.st==='visitee'||s.st==='offre')){const n=manqueD(m).length;if(n)p(5,m,`${n} document${n>1?'s':''} à recevoir pour ${v}`,'À demander avant de t’engager',['docs','Réclamer'])}
    if(s.st==='visitee'&&s.vis&&!of)p(7,m,`Décider pour ${v}`,bilan(m).split('. ')[0],['offre','Préparer une offre']);
  }
  return l.sort((a,b)=>a.o-b.o||(moi(a.m.id).visite||'9').localeCompare(moi(b.m.id).visite||'9'));
}
let toutF=false;
function blocFaire(){
  const l=aFaire(),v=toutF?l:l.slice(0,4);if(!Object.values(S).some(s=>actif(s)&&s.st!=='ecartee'))return '';
  return `<section class="faire"><h2>${l.length?'À faire':'Rien à faire pour l’instant'}</h2>${l.length?`<ul>${v.map(x=>`<li><a href="#${esc(x.m.id)}"><b>${x.t}</b><span>${esc(x.s)}</span></a><button type="button" class="b" data-af="${x.b[0]}" data-id="${esc(x.m.id)}">${x.b[1]}</button></li>`).join('')}</ul>${l.length>v.length?`<button type="button" class="lien" id="af-t">Voir les ${l.length-v.length} autres</button>`:''}`:'<p>Les visites, relances, offres et documents qui attendent viendront ici.</p>'}</section>`;
}

/* ---------- Tournée : plusieurs visites en un jour. Rien n'est enregistré avant « Confirmée ». */
const CRENEAU={};let TO=null,toN=0;
const candT=()=>D.maisons.filter(m=>m.lat&&libre(m)&&actif(moi(m.id))&&!['ecartee','offre'].includes(moi(m.id).st)),hhmm=t=>`${String(Math.floor(t/60)%24).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;
function tournee(){
  const z=$('p-tournee'),l=candT(),samedi=()=>{const d=new Date();do d.setDate(d.getDate()+1);while(d.getDay()!==6);return d.toLocaleDateString('sv')},fixe=m=>{const v=moi(m.id).visite;return moi(m.id).st==='visite'&&v?.slice(0,10)===TO.j?+v.slice(11,13)*60+ +v.slice(14,16):null};
  if(!TO){const p=l.map(m=>moi(m.id)).filter(s=>s.st==='visite'&&s.visite&&+new Date(s.visite)>Date.now()).map(s=>s.visite.slice(0,10)).sort()[0];TO={j:p||samedi(),h:'10:00',d:30,dep:W?'travail':'',ids:null}}
  TO.ids??=l.filter(m=>fixe(m)!=null||moi(m.id).st==='visite'&&!moi(m.id).visite).map(m=>m.id).slice(0,6);TO.ids=TO.ids.filter(id=>l.some(m=>m.id===id));
  const ordre=[...l].sort((a,b)=>TO.ids.includes(b.id)-TO.ids.includes(a.id)||(moi(b.id).st==='visite')-(moi(a.id).st==='visite')||b.score-a.score);
  z.innerHTML=`<p class="act" style="margin:0 0 8px"><a class="b" href="#suivi">${IC.gauche}Mon suivi</a></p><h1 class="titre">Tournée de visites</h1><p class="sous">Choisis les biens et le jour : le site propose l’ordre et les heures.</p>
  ${l.length<2?`<div class="rien"><b>Il faut au moins 2 biens suivis</b>${Object.values(S).some(actif)?'Avec un lieu connu, encore à vendre et sans offre en cours.':'Ajoute des favoris, puis reviens ici.'}<br><a class="b plein" href="#">Voir la liste</a></div>`:`<div class="to"><div>
  <div class="deux"><label class="ch">Jour<input type="date" id="to-j" min="${new Date().toLocaleDateString('sv')}" value="${TO.j}"></label><label class="ch">${TO.dep?'Départ':'Première visite'}, au plus tôt<input type="time" id="to-h" step="300" value="${TO.h}"></label></div>
  <p class="fg">Je pars de</p><div class="seg">${[['','Du premier bien'],...(W?[['travail','Mon travail']]:[]),['ici','Ma position']].map(([k,t])=>`<button type="button" class="puce" data-td="${k}" aria-pressed="${TO.dep===k}">${t}</button>`).join('')}</div>
  <p class="fg">Durée d’une visite</p><div class="seg">${[20,30,45].map(n=>`<button type="button" class="puce" data-tv="${n}" aria-pressed="${TO.d===n}">${n} min</button>`).join('')}</div>
  <p class="fg">Biens à visiter <span class="det" id="to-n"></span></p><ul class="to-l">${ordre.map(m=>`<li><label><input type="checkbox" data-tb="${esc(m.id)}"${TO.ids.includes(m.id)?' checked':''}>${photos(m)[0]?mini(photos(m)[0]):'<span class="vide"></span>'}<span><b>${esc(m.ville)}</b>, ${eur(m.prix)}<small>${esc(fixe(m)!=null?'Rendez-vous à '+hhmm(fixe(m)):moi(m.id).st?STATUT[moi(m.id).st]:'Favori')}</small></span></label></li>`).join('')}</ul></div><div id="to-r" aria-live="polite"></div></div>`}`;
  if(l.length<2)return;
  const n=()=>{$('to-n').textContent=`${TO.ids.length} sur 6 au plus`};n();
  $('to-j').onchange=e=>{if(!e.target.value)return;TO.j=e.target.value;tournee()};$('to-h').onchange=e=>{if(e.target.value){TO.h=e.target.value;calc()}};
  for(const b of z.querySelectorAll('[data-tv]'))b.onclick=()=>{TO.d=+b.dataset.tv;for(const o of z.querySelectorAll('[data-tv]'))o.setAttribute('aria-pressed',o===b);calc()};
  for(const b of z.querySelectorAll('[data-td]'))b.onclick=()=>{const k=b.dataset.td,ok=()=>{TO.dep=k;tournee()};if(k!=='ici')return ok();if(!navigator.geolocation)return mot('Ce navigateur ne donne pas ta position');navigator.geolocation.getCurrentPosition(p=>{TO.ici=[p.coords.latitude,p.coords.longitude];ok()},()=>mot('Position refusée ou introuvable'),{timeout:10000,maximumAge:6e5})};
  for(const i of z.querySelectorAll('[data-tb]'))i.onchange=()=>{const id=i.dataset.tb;if(i.checked&&TO.ids.length>5){i.checked=false;return mot('6 visites au plus en un jour')}TO.ids=i.checked?[...TO.ids,id]:TO.ids.filter(x=>x!==id);n();calc()};
  const calc=async()=>{
    const r=$('to-r'),k=++toN,L=TO.ids.map(id=>l.find(m=>m.id===id)),dep=TO.dep==='travail'?W:TO.dep==='ici'?TO.ici:null;if(L.length<2){r.innerHTML='<p class="det">Coche au moins 2 biens.</p>';return}
    const pts=[...(dep?[dep]:[]),...L.map(m=>[m.lat,m.lng])];r.setAttribute('aria-busy',true);let dur,approx=false;
    try{const u='https://router.project-osrm.org/table/v1/driving/'+pts.map(p=>p[1]+','+p[0]).join(';')+'?annotations=duration',q=await fetch(u,{...REF,signal:AbortSignal.timeout?.(9000)}),j=await q.json();if(j.code!=='Ok'||j.durations.some(a=>a.some(x=>x==null)))throw 0;dur=j.durations}
    catch{approx=true;const R=Math.PI/180;dur=pts.map(a=>pts.map(b=>a===b?0:(12742*Math.asin(Math.sqrt(Math.sin((a[0]-b[0])*R/2)**2+Math.cos(a[0]*R)*Math.cos(b[0]*R)*Math.sin((a[1]-b[1])*R/2)**2))*1.35/45*60+3)*60))}
    if(k!==toN||!r.isConnected)return;r.removeAttribute('aria-busy');
    const x=DEM.tournee(L.map(m=>({fixe:fixe(m)})),dur,{dep:!!dep,t0:+TO.h.slice(0,2)*60+ +TO.h.slice(3,5),d:TO.d}),o=x.ordre.map(s=>L[s.i]),lieu=m=>/\d/.test(m.adresse||'')?m.adresse:`${m.lat},${m.lng}`;
    const g='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,...(dep?{origin:dep.join()}:{origin:lieu(o[0])}),destination:lieu(o.at(-1)),waypoints:o.slice(dep?0:1,-1).map(lieu).join('|'),travelmode:'driving'});
    r.innerHTML=`<h2>${new Date(TO.j+'T12:00').toLocaleDateString('fr-BE',{weekday:'long',day:'numeric',month:'long'})}</h2><p class="det" style="margin:2px 0 6px">Fini vers ${hhmm(x.fin)}, dont ${duree(x.rou)} de route.</p><ol class="to-o">${x.ordre.map(s=>{const m=L[s.i],f=fixe(m)!=null;return `<li>${s.r?`<p class="rt">${s.r} min de route${s.att>9?`, puis ${duree(s.att)} d’attente`:''}</p>`:''}<div><b class="h">${hhmm(s.h)}</b><span><a href="#${esc(m.id)}"><b>${esc(m.ville)}</b></a><small>${esc(m.adresse||eur(m.prix))}</small>${s.rt?`<em>Tu arriverais ${duree(s.rt)} trop tard : déplace ce rendez-vous.</em>`:''}</span></div>${f?'<p class="et ok">Rendez-vous fixé</p>':`<p class="act"><button type="button" class="b" data-te="${esc(m.id)}" data-h="${hhmm(s.h)}">Proposer à l’agence</button><button type="button" class="b" data-tc="${esc(m.id)}" data-h="${hhmm(s.h)}">Confirmée</button></p>`}</li>`}).join('')}</ol>
    <p class="act" style="margin-top:14px"><a class="b plein" href="${esc(g)}" target="_blank" rel="noopener">Ouvrir le trajet dans Google Maps</a></p><p class="det">${approx?'Le calcul de trajet n’a pas répondu : durées estimées à vol d’oiseau. ':'Trajets sans trafic, avec 25 % et 3 minutes de marge. '}« Proposer » prépare le message avec cette heure. « Confirmée » note le rendez-vous dans ton suivi, une fois l’accord de l’agence reçu.</p>`;
    for(const b of r.querySelectorAll('[data-te]'))b.onclick=()=>{const m=l.find(q=>q.id===b.dataset.te);CRENEAU[m.id]=TO.j+'T'+b.dataset.h;message(m);ouvre($('d-agence'))};
    for(const b of r.querySelectorAll('[data-tc]'))b.onclick=()=>{const id=b.dataset.tc,m=l.find(q=>q.id===id),av=JSON.parse(JSON.stringify(S[id]));note(id,{st:'visite',visite:TO.j+'T'+b.dataset.h},m);tournee();mot(`Visite à ${m.ville} notée à ${b.dataset.h}`,'Annuler',()=>{S[id]=av;ecrit('suivi',S);nav();if(page==='tournee')tournee()})};
  };calc();
}
/* Itinéraire quand plusieurs visites tombent le même jour, dans l'ordre des heures */
function tournees(l){const j={};for(const m of l.sort((a,b)=>S[a.id].visite<S[b.id].visite?-1:1))(j[S[m.id].visite.slice(0,10)]??=[]).push(m);return Object.entries(j).filter(([,v])=>v.length>1).map(([d,v])=>{const a=v.map(m=>m.adresse||`${m.lat},${m.lng}`),u='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,destination:a.at(-1),waypoints:a.slice(0,-1).join('|'),travelmode:'driving'});return `<p class="act" style="margin-top:10px"><a class="b" href="${esc(u)}" target="_blank" rel="noopener">Itinéraire du ${new Date(d+'T12:00').toLocaleDateString('fr-BE',{weekday:'long',day:'numeric',month:'long'})}, ${v.length} visites</a></p>`}).join('')}
/* Mon suivi */
const quand=v=>new Date(v).toLocaleString('fr-BE',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
function suivi(){
  const par=id=>D.maisons.find(m=>m.id===id),ids=Object.keys(S).filter(id=>actif(S[id])),g={visite:[],offre:[],contacter:[],visitee:[],fav:[],ecartee:[]};
  for(const id of ids)(g[S[id].st]||g.fav).push(id);
  g.visite.sort((a,b)=>(S[a].visite||'9')<(S[b].visite||'9')?-1:1);
  const lg=id=>{const m=par(id),s=S[id];if(!m)return `<li class="lig"><div class="lg"><div><h3>${esc(s.v?.ville||'Un bien')}</h3><p>N’est plus dans le radar${s.v?.prix?', '+eur(s.v.prix):''}</p>${s.note?`<p class="no">${esc(s.note)}</p>`:''}</div></div><button type="button" class="rond" data-oubli="${esc(id)}" aria-label="Retirer du suivi">${IC.croix}</button></li>`;
    return `<li class="lig">${ligne(m,(s.st==='visite'?`<p><b style="color:var(--ink)">${s.visite?esc(quand(s.visite)):'Date à fixer'}</b></p>`:'')+(s.vis?`<p class="no">${esc(bilan(m))}</p>`:'')+((a=>a.mien||a.autres.length?`<p class="no">${[a.mien&&['Toi',a.mien],...a.autres].filter(Boolean).map(([n,v])=>`<b>${esc(n)}</b> ${esc(texteA(v))}`).join('<br>')}</p>`:'')(lesAvis(id)))+(s.note?`<p class="no">${esc(s.note)}</p>`:s.vis||s.st==='visite'?'':`<p>${esc(bref(m))}</p>`)+(etape(m)?`<p class="suite2">Prochaine étape : ${esc(etape(m)[0])}</p>`:''))}${bComp(m,'comp nu')}</li>`};
  const T1={visite:'Visites prévues',offre:'Offres faites',contacter:'À contacter',visitee:'Visitées',fav:'Favoris'};
  $('p-suivi').innerHTML=ids.length?`<h1 class="titre">${commun()?'Notre suivi':'Mon suivi'}</h1><p class="sous">${commun()?`Partagé avec ${esc(etL(autresM()))}.`:'Tes favoris, tes visites et tes notes.'}${C.ok&&commun()?'':` <button type="button" class="lien" data-compte>${C.ok?'Partager cette liste':'Synchroniser ou partager'}</button>`}</p><p class="act" style="margin-top:10px"><button type="button" class="b" data-ajout>${IC.plus}Ajouter un bien</button>${candT().length>1?`<a class="b" href="#tournee">${IC.cal}Tournée</a>`:''}${ids.some(id=>S[id].st!=='ecartee'&&par(id)&&!par(id).perso)?`<button type="button" class="b" id="su-part">${IC.part}Partager</button>`:''}</p>${blocFaire()}${aDiscuter(ids)}${tournees(ids.map(par).filter(m=>m&&S[m.id].st==='visite'&&S[m.id].visite&&+new Date(S[m.id].visite)>Date.now()-6*36e5))}${Object.entries(T1).map(([k,t])=>g[k].length?`<section class="gr"><h2>${t}</h2><ul>${g[k].map(lg).join('')}</ul></section>`:'').join('')}${g.ecartee.length?`<details class="gr"><summary>Écartées (${g.ecartee.length})</summary><ul>${g.ecartee.map(lg).join('')}</ul></details>`:''}`
  :`<h1 class="titre">Mon suivi</h1><div class="rien"><b>Rien à suivre pour l’instant</b>Touche le cœur sur une photo, ou choisis « À contacter » dans une fiche. Le bien viendra ici.<br><a class="b plein" href="#">Voir la liste</a> <button type="button" class="b" data-ajout>Ajouter un bien trouvé ailleurs</button>${C.ok?'':'<p style="margin-top:16px"><button type="button" class="lien" data-compte>J’ai déjà un compte</button></p>'}</div>`;
  if($('af-t'))$('af-t').onclick=()=>{toutF=true;suivi()};
  if($('su-part'))$('su-part').onclick=()=>partage(ids.filter(id=>S[id].st!=='ecartee'&&par(id)).slice(0,12),'Des biens à regarder');
  for(const b of $('p-suivi').querySelectorAll('[data-oubli]'))b.onclick=()=>{const id=b.dataset.oubli,a=S[id];delete S[id];ecrit('suivi',S);nav();suivi();mot('Retiré du suivi','Annuler',()=>{S[id]=a;ecrit('suivi',S);nav();rend()})};
}
const bRetire=m=>`<button type="button" class="rond" data-comp="${esc(m.id)}" data-retire aria-label="Retirer ${esc(m.ville)} du comparateur">${IC.croix}</button>`;
function comparer(){
  const l=choix.map(id=>D.maisons.find(m=>m.id===id)).filter(Boolean);
  if(l.length<2){
    const top=trie(D.maisons.filter(m=>libre(m)&&m.tier!=='N'&&moi(m.id).st!=='ecartee'&&(F.type?FIL.type.ok(m):!flat(m)))).sort((a,b)=>b.score-a.score).slice(0,3);
    $('p-comparer').innerHTML=`<h1 class="titre">Comparer</h1><p class="sous">Mets 2 ou 3 biens côte à côte : prix, mensualité, trajet, PEB, état.</p>${l.length?`<ul>${l.map(m=>`<li class="lig">${ligne(m)}${bRetire(m)}</li>`).join('')}</ul><p class="sous" style="margin-top:16px">Il en faut encore un. Touche « Comparer » sur une photo.</p>`:'<p class="sous" style="margin-top:16px">Touche « Comparer » sur une photo de la liste ou en bas d’une fiche.</p>'}<p class="act"><a class="b plein" href="#">Choisir dans la liste</a>${top.length>1?`<button type="button" class="b" id="c-top">Comparer les ${top.length} mieux notés</button>`:''}</p>`;
    if($('c-top'))$('c-top').onclick=()=>{choix=top.map(m=>m.id);ecrit('comparer',choix);rend()};
    return;
  }
  /* sens : -1 le plus petit gagne, 1 le plus grand */
  const R=[['Type',m=>flat(m)?'Appartement':'Maison'],['Prix',m=>eur(m.prix),m=>m.prix,-1],['Tous frais compris',m=>eur(budget(m).t),m=>budget(m).t,-1],['Travaux estimés, primes déduites',m=>{const x=travM(m);return x.l.length?entre(x.net[0],x.net[1]):'Rien de cité'},m=>netT(travM(m)),-1],['Prix, frais et travaux',m=>'≈ '+eur(totT(m)),totT,-1],['Mensualité du crédit',m=>eur(mens(m)),m=>mens(m),-1],['Coût par mois estimé',m=>'≈ '+eur(mois(m).t),m=>mois(m).t,-1],['Assurances par an, estimées',m=>fourch(assurM(m)),m=>assurM(m).an,-1],['Facilité à assurer',m=>ASSUR.NIV[nivA(m)][1],m=>nivA(m)==='inc'?null:['ok','op','ko'].indexOf(nivA(m)),-1],['Soleil au jardin, juin',m=>G[m.id]?.sol?.j?'≈ '+hs(G[m.id].sol.j[0][0]):'',m=>G[m.id]?.sol?.j?.[0][0]||null,1],['Précompte par an',m=>prec(m)?'≈ '+eur(prec(m)):'',m=>prec(m),-1],['Prix au m²',m=>m.surface?nb(m.prix/m.surface)+' €':'',m=>m.surface&&m.prix/m.surface,-1],['Note du radar',m=>m.perso?'Pas noté':m.score,m=>m.perso?null:m.score,1],...(P?[['Ma note',m=>maNote(m),m=>maNote(m),1]]:[]),['À surveiller',m=>surveiller(m).join(', ')||'Rien de signalé',m=>surveiller(m).length,-1],['Inondation',m=>inond(m)&&'Score '+inond(m),m=>inond(m)?'ABCD'.indexOf(inond(m)):null,-1],['Surface',m=>m.surface?m.surface+' m²':'',m=>m.surface,1],['Chambres',m=>m.chambres||'',m=>m.chambres,1],['PEB',m=>m.peb||'',m=>PEB.includes(m.peb)?PEB.indexOf(m.peb)+1:null,-1],
    ...(W?[['Voiture, heure de pointe',m=>enVoiture(m,POINTE),m=>auto(m)?.s,-1],['Transports en commun',m=>T[m.id]?(T[m.id].s?duree(mn(T[m.id].s)):'Aucun'):m.lat?'…':'',m=>T[m.id]?.s,-1]]:[]),
    ...(l.some(flat)?[['Étage',m=>flat(m)?(m.etage==null?'':m.etage?rang(m.etage)+(m.lift?', ascenseur':m.lift===false?', sans ascenseur':''):'Rez-de-chaussée'):'Sans objet'],['Immeuble',m=>flat(m)?imm(m,true):'Sans objet'],['Charges par mois',m=>flat(m)?(m.charges!=null?eur(m.charges):'≈ '+eur(Math.round(charges(m)/10)*10)):'Aucune',charges,-1],['Terrasse ou balcon',m=>m.terrasse?(m.terrasse.ok?'Oui':'Non confirmé'):'']]:[]),['Disponibilité',m=>genre(m,DISPO[m.dispo]||'Disponible')],['En vente depuis',m=>m.enligne?depuis(m):''],['Baisse de prix',m=>baisse(m)?eur(baisse(m)):'Aucune',m=>baisse(m),1],['Gare',m=>m.gare!=null?String(m.gare).replace('.',',')+' km':'',m=>m.gare,-1],...['BUS_STOP','SUPERMARKET','SCHOOL'].map(k=>[PRES.find(p=>p[0]===k)[1],m=>m.pres?.[k]!=null?loin(m.pres[k]):'',m=>m.pres?.[k],-1]),['Terrain',m=>m.terrain||'',m=>parseFloat(String(m.terrain||'').replace(/\s/g,''))||null,1],['Jardin',m=>m.jardin?(m.jardin.ok?'Oui':'Non confirmé'):''],['Parking',m=>m.parking?(m.parking.ok?'Oui':m.parking.eur?'+ '+eur(m.parking.eur):'Non confirmé'):''],['Électricité',m=>m.fiche?.['Électricité']],['Chauffage',m=>m.fiche?.Chauffage],...(l.some(m=>moi(m.id).avis)?[[commun()?'Nos avis':'Mon avis',m=>{const a=lesAvis(m.id);return[a.mien&&(commun()?'Toi : ':'')+texteA(a.mien),...a.autres.map(([n,v])=>n+' : '+texteA(v))].filter(Boolean).join('. ')||'Pas encore'}]]:[]),['Ma visite',m=>moi(m.id).vis?bilan(m):'Pas encore'],['Mes notes',m=>moi(m.id).note||'Aucune']];
  let tout=false;const pareil=a=>{const t=l.map(m=>String(a(m)||'Inconnu'));return t.every(x=>x===t[0])},np=R.filter(x=>pareil(x[1])).length;
  const dess=()=>{$('p-comparer').innerHTML=`<h1 class="titre">Comparer</h1><p class="sous">En vert, la meilleure valeur de chaque ligne.</p>${np?`<button type="button" class="lien" id="c-tout" aria-pressed="${tout}">${tout?'Montrer seulement les différences':`Montrer aussi les ${np} lignes identiques`}</button>`:''}<div class="tab"><table class="cmp"><thead><tr>${l.map(m=>`<th scope="col"><a href="#${esc(m.id)}">${photos(m)[0]?mini(photos(m)[0],'',false):''}${esc(m.ville)}</a>${bRetire(m)}</th>`).join('')}</tr><tr class="noms" aria-hidden="true">${l.map(m=>`<td>${esc(m.ville)}<small>${eur(m.prix)}</small></td>`).join('')}</tr></thead><tbody>${R.filter(x=>tout||!pareil(x[1])).map(([t,a,v,sens])=>{const n=v?l.map(v):[],w=n.filter(x=>x!=null&&x!==''&&!isNaN(x)),b=w.length>1&&Math.min(...w)!==Math.max(...w)?(sens<0?Math.min(...w):Math.max(...w)):null;return `<tr><th colspan="${l.length}" scope="rowgroup">${t}</th></tr><tr class="v">${l.map((m,i)=>`<td><span class="${b!=null&&n[i]===b?'top':''}">${esc(a(m)||'Inconnu')}</span></td>`).join('')}</tr>`}).join('')}</tbody></table></div><p class="act">${l.length<3?'<a class="b" href="#">Ajouter un bien</a>':''}<button type="button" class="b" id="c-part">${IC.part}Partager</button><button type="button" class="b" id="c-vide">Vider le comparateur</button></p>`;if($('c-tout'))$('c-tout').onclick=()=>{tout=!tout;dess()};$('c-part').onclick=()=>partage(l.map(m=>m.id),'Des biens à comparer');$('c-vide').onclick=()=>{choix=[];ecrit('comparer',choix);rend()}};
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
  $('d-regl').innerHTML=`<div class="fh"><h2>Plus</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${IC.croix}</button></div>
  <div class="tuiles"><button type="button" data-ajout id="l-ajout"><b>Ajouter un bien</b><span>Trouvé ailleurs, Immoweb ou autre</span></button><button type="button" data-page="tournee" id="l-tour"><b>Tournée</b><span>Plusieurs visites en un jour</span></button><button type="button" data-page="marche" id="l-marche"><b>Le marché</b><span>Prix par commune, délais, baisses</span></button><button type="button" data-page="assurances" id="l-assur"><b>Les assurances</b><span>Coût, obligations, devis</span></button><button type="button" data-page="tri" id="l-tri"><b>Tri rapide</b><span>Un bien à la fois</span></button><button type="button" data-alertes id="l-al"><b>Notifications</b><span>${AL?.on?'Activées ici':'Nouveautés et baisses'}</span></button></div>
  <div class="reg"><h3>Mon compte</h3><p>${C.ok?`Connecté : ${esc(C.nom)}. ${commun()?`Liste commune avec ${esc(etL(autresM()))}.`:'Ton suivi se retrouve sur tous tes appareils.'}`:'Pour retrouver ton suivi sur tous tes appareils et partager une liste à plusieurs.'}</p><button type="button" class="b${C.ok?'':' plein'}" data-compte>${C.ok?'Gérer mon compte':'Me connecter'}</button></div>
  <div class="reg"><h3>Mon profil</h3><p>${U?`${infos().length-manque().length} infos sur ${infos().length}. Il adapte les droits, le crédit, les assurances, les aides et les alertes de chaque fiche.`:'Premier achat, logement à vendre, revenus, besoins : les frais, le budget et les aides se calculent pour toi.'}</p><button type="button" class="b${U?'':' plein'}" data-profil>${U?'Modifier mon profil':'Remplir mon profil'}</button></div>
  <div class="reg"><h3>Mon lieu de travail</h3><p>${W?'Activé. Cherche une autre adresse pour en changer.':'Pour voir les temps de trajet en voiture et en transports en commun.'}</p>
  <form id="f-adr"><label class="ch"><span class="lu">Adresse du travail</span><input type="search" id="i-adr" autocomplete="street-address" enterkeyhint="search" placeholder="Rue, numéro, commune"></label><button class="b${W?'':' plein'}" id="b-adr">Chercher</button></form><ul class="adr" id="l-adr" aria-live="polite"></ul>
  <p class="pt">Ta recherche est envoyée à Nominatim, données © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a>. Le lieu choisi ${C.ok?'est gardé dans ton compte':'reste dans ce navigateur'} et sert seulement à calculer les trajets.</p>${W?'<button type="button" class="b" id="b-oubli">Oublier mon lieu de travail</button>':''}</div>
  <div class="reg"><h3>L’app sur l’écran d’accueil</h3>${app}</div>
  <div class="reg"><h3>Le widget avec la meilleure maison</h3>${IOS?ios:DROID?droid:droid+ios}</div>
  <div class="reg"><h3>Copier sans compte vers un autre appareil</h3><p>Crée un lien avec ton suivi, tes notes, ton crédit, ton profil avec tes revenus et ton lieu de travail. Garde-le pour toi : qui l’ouvre peut tout lire.</p><button type="button" class="b" id="b-copie">${IC.part}Créer le lien</button></div>`;
  $('f-adr').onsubmit=cherche;
  if(W)$('b-oubli').onclick=()=>{pose(null);delete F.route;ecrit('filtres',F);if(F.tri==='route')F.tri='score';change=true;reglages()};
  /* Le script est chargé d'avance : Safari refuse de copier après une attente. */
  if($('b-ios')){if(!scriptIos)fetch('widget-iphone.js').then(r=>r.ok?r.text():'').then(t=>scriptIos=t).catch(()=>{});$('b-ios').onclick=async()=>{const b=$('b-ios');try{if(!scriptIos)throw 0;await navigator.clipboard.writeText(scriptIos);b.textContent='Script copié'}catch{b.textContent='La copie a échoué, réessaie'}}}
  $('b-copie').onclick=async()=>{const u=location.origin+location.pathname+'#copie='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({s:S,k:K,w:W,p:P,e:E,a:A,u:U,n:lit('nom',''),m:cleMoi()})))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');try{if(navigator.share)await navigator.share({title:'Radar maison, mon suivi',url:u});else{await navigator.clipboard.writeText(u);$('b-copie').textContent='Lien copié'}}catch(e){if(e.name!=='AbortError')$('b-copie').textContent='Le partage a échoué, réessaie'}};
  if(inst)$('b-inst').onclick=()=>{inst.prompt();inst=null};
}
let inst=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();inst=e});
const point=w=>Array.isArray(w)&&w.length===2&&w.every(Number.isFinite)?w:null;
const visOk=x=>{if(!x||typeof x!=='object')return;const o={};if([1,2,3,4,5].includes(x.n))o.n=x.n;const c=Object.entries(x.c||{}).filter(([k,v])=>NOMV[k]&&[1,2,3].includes(v)),p=Object.entries(x.p||{}).filter(([k,v])=>PIECES.some(q=>q[0]===k)&&typeof v==='string');if(c.length)o.c=Object.fromEntries(c);if(p.length)o.p=Object.fromEntries(p);return Object.keys(o).length?o:undefined};
function recoit(t){
  try{const d=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)))),s={};
    for(const [id,x] of Object.entries(d.s||{}))if(/^[0-9a-f-]{36}$/.test(id)&&x&&typeof x==='object')s[id]={fav:!!x.fav,st:STATUT[x.st]?x.st:undefined,visite:typeof x.visite==='string'?x.visite:undefined,note:typeof x.note==='string'?x.note:undefined,q:Array.isArray(x.q)?x.q.map(String):undefined,vis:visOk(x.vis),ct:/^\d{4}-\d\d-\d\d$/.test(x.ct)?x.ct:undefined,tr:x.tr?trOk(x.tr):undefined,avis:avis1(x.avis?.[d.m])?{[cleMoi()]:avis1(x.avis[d.m])}:undefined,v:x.v&&{ville:String(x.v.ville),prix:+x.v.prix||0,b:AJOUT.ok(x.v.b),of:ofOk(x.v.of)}};
    if(!confirm(`Copier ici le suivi de ${Object.keys(s).length} bien(s) ? Pour un bien déjà suivi ici, la version du lien remplace la tienne.`))return;
    S={...S,...JSON.parse(JSON.stringify(s))};ecrit('suivi',S);mesBiens();{for(const [k,x] of Object.entries(d.a||{}))if(/^[\w.-]{3,60}$/.test(k)&&x&&typeof x==='object')A[k]={tel:String(x.tel||'').slice(0,30),mail:String(x.mail||'').slice(0,80)};ecrit('agences',A);if(typeof d.n==='string'&&d.n)ecrit('nom',d.n.slice(0,60));const e=rOk(d.e);if(e.length){E=e;ecrit('recherches',E)}}if(d.p&&CRIT.every(([k])=>Number.isFinite(d.p[k]))){P=Object.fromEntries(CRIT.map(([k])=>[k,d.p[k]]));ecrit('poids',P)}for(const k of['apport','duree','taux','gaz','elec'])if(Number.isFinite(d.k?.[k]))K[k]=d.k[k];if(d.k?.assur){K.assur=aOk(d.k.assur);versU()}ecrit('credit',K);{const u=uOk(d.u);if(u){U=u;ecrit('profil',U)}}if(point(d.w))pose(d.w);mot('Suivi copié sur cet appareil');
  }catch{mot('Ce lien est incomplet. Recrée-le depuis l’autre appareil.')}
}
function pose(w){W=w;V={};T={};ecrit('travail',W);ecrit('voiture',V);ecrit('transport',T)}

/* Navigation */
function nav(){
  const n=Object.values(S).filter(s=>actif(s)&&s.st!=='ecartee').length,nc=choix.filter(id=>D.maisons.some(m=>m.id===id)).length;
  $('nav').innerHTML=[['','liste','Liste',IC.maison],['carte','carte','Carte',IC.carte],['suivi','suivi','Mon suivi',IC.coeur],['comparer','comparer','Comparer',IC.comp]].map(([h,p,t,i])=>`<a href="#${h}"${page===p||p==='liste'&&page==='tri'||p==='suivi'&&page==='tournee'?' aria-current="page"':''}>${i}<span>${t}</span>${p==='suivi'&&n?`<i>${n}</i>`:p==='comparer'&&nc?`<i>${nc}</i>`:''}</a>`).join('')+`<button type="button" id="b-regl"${['marche','assurances'].includes(page)?' aria-current="page"':''}>${IC.plus4}<span>Plus</span></button>`;
}
function rend(){if(page==='liste')liste();if(page==='carte')pageCarte();if(page==='suivi')suivi();if(page==='comparer')comparer();if(page==='selection')selection();if(page==='marche')marche();if(page==='assurances')assurances();if(page==='tri')tri();if(page==='tournee')tournee();nav()}
function route(){
  const h=location.hash,w=/^#travail=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(h);let act=false;
  if(w||h==='#travail='){pose(w?[+w[1],+w[2]]:null);act=true;if(w)mot('Temps de trajet activés sur cet appareil')}
  const rj=/^#rejoindre=([a-z2-7]{20,40})$/.exec(h);if(rj){invite=rj[1];history.replaceState(null,'',location.pathname);setTimeout(()=>{if(!document.querySelector('dialog[open]'))ouvre($('d-compte'));compte()},50)}
  if(h.startsWith('#copie=')){recoit(h.slice(7));act=true}
  if(act){history.replaceState(null,'',location.pathname);voitures().then(rend).catch(()=>{})}
  let id=location.hash.slice(1);try{id=decodeURIComponent(id)}catch{}
  const m=id&&D.maisons.find(x=>x.id===id),avant=page;
  const md=/^dossier=/.test(id)&&D.maisons.find(x=>x.id===id.slice(8));page=m?'fiche':md?'dossier':['carte','suivi','comparer','marche','assurances','tri','tournee'].includes(id)?id:id.startsWith('selection=')?'selection':'liste';
  if(avant==='liste'&&page!=='liste')posListe=scrollY;
  document.body.classList.toggle('en-fiche',!!m);
  for(const p of['liste','carte','suivi','comparer','selection','marche','assurances','tri','tournee','dossier','fiche'])$('p-'+p).hidden=p!==page;
  document.title=m?m.ville+', Radar maison':'Radar maison';etalonne();if(m)fiche(m);if(md)dossier(md);
  if(m||page!==avant){rend();scrollTo(0,page==='liste'&&avant?posListe:0)}else nav();
  if(id&&page==='liste')mot('Cette annonce n’est plus dans la liste.');
}
document.addEventListener('click',e=>{
  const c=e.target.closest('[data-fav]');if(c){const m=D.maisons.find(x=>x.id===c.dataset.fav),v=!moi(m.id).fav;note(m.id,{fav:v},m);c.setAttribute('aria-pressed',v);mot(v?'Ajouté à ton suivi':'Retiré des favoris');return}
  const k=e.target.closest('[data-comp]');if(k){bascule(k.dataset.comp);if(page==='comparer')comparer();return}
  const g=e.target.closest('[data-gl]');if(g){const p=g.parentNode.querySelector('.defile'),n=p.children.length,i=Math.round(p.scrollLeft/p.clientWidth);p.scrollTo({left:(i+ +g.dataset.gl+n)%n*p.clientWidth,behavior:'smooth'});return}
  if(e.target.closest('[data-filtres]')){filtres();return ouvre($('d-filtres'))}
  if(e.target.closest('#b-regl,[data-regl]')){reglages();return ouvre($('d-regl'))}
  if(e.target.closest('[data-compte]')){const o=document.querySelector('dialog[open]'),d=$('d-compte');compte();if(!o)return ouvre(d);o.close();d.showModal();d.scrollTop=0;return}
  if(e.target.closest('[data-alertes]')){const o=document.querySelector('dialog[open]'),d=$('d-alertes');alertes();if(!nuage)chargeNuage().then(()=>{if(d.open)alertes()}).catch(()=>{});if(!o)return ouvre(d);o.close();d.showModal();d.scrollTop=0;return}
  if(e.target.closest('[data-ajout]')){const o=document.querySelector('dialog[open]'),d=$('d-ajout');ajoute();if(!o)return ouvre(d);o.close();d.showModal();d.scrollTop=0;return}
  const af=e.target.closest('[data-af]');if(af){const m=D.maisons.find(x=>x.id===af.dataset.id);if(!m)return;const k=af.dataset.af;if(k==='vu'){R0[m.id]=repere(m);ecrit('repere',R0);return suivi()}if(k==='visite'){visite(m);return ouvre($('d-visite'))}if(k==='offre'){offreF(m);return ouvre($('d-offre'))}message(m,k==='docs'?'docs':'');return ouvre($('d-agence'))}
  if(e.target.closest('[data-profil]')){const o=document.querySelector('dialog[open]'),d=$('d-profil');profil();if(!o)return ouvre(d);o.close();d.showModal();d.scrollTop=0;return}
  if(e.target.closest('[data-assur]')){profil();ouvre($('d-profil'));$('u-as').scrollIntoView();return}
  if(e.target.closest('[data-poids]')){const o=document.querySelector('dialog[open]'),d=$('d-note');poids();if(!o)return ouvre(d);o.close();d.showModal();d.scrollTop=0;return}
  const nt=e.target.closest('[data-note]');if(nt){const m=D.maisons.find(x=>x.id===location.hash.slice(1)),d=$('d-pourquoi');if(!m)return;expliqueNote(m,nt.dataset.note);if(d.open){d.scrollTop=0;return}return ouvre(d)}
  if(e.target.closest('[data-vu]')){for(const [id,s] of Object.entries(S)){const m=D.maisons.find(x=>x.id===id);if(actif(s))R0[id]=m?repere(m):{...R0[id],x:1}}ecrit('repere',R0);changements();return}
  const o=e.target.closest('[data-ote]');if(o){for(const c of o.dataset.ote.split(' '))for(const k of FIL[c].k)delete F[k];ecrit('filtres',F);liste();return}
  const y=e.target.closest('[data-rech]');if(y){const f=E[y.dataset.rech].f;F=memeF(F,f)?{tri:F.tri,type:F.type}:{...f};ecrit('filtres',F);liste();return}
  const p=e.target.closest('[data-f]');if(p){F[p.dataset.f]=!F[p.dataset.f];ecrit('filtres',F);liste();return}
  if(e.target.closest('#l-plus')){const n=montre;montre+=24;liste();$('grille').children[n]?.querySelector('a')?.focus({preventScroll:true});return}
  const dv=e.target.closest('[data-dense]');if(dv){DENSE=!!dv.dataset.dense;ecrit('dense',DENSE);montre=Math.max(montre,24);const h=$('res').getBoundingClientRect().top<0;liste();if(h)$('res').scrollIntoView();return}
  const va=e.target.closest('[data-va]');if(va){$(va.dataset.va)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});return}
  const al=e.target.closest('[data-page]');if(al){ferme();setTimeout(()=>{location.hash=al.dataset.page},80);return}
  if(e.target.closest('[data-sansg]')){F.imm=F.imm==='sansg'?undefined:'sansg';ecrit('filtres',F);liste();return}
  const ty=e.target.closest('#types [data-type]');if(ty){F.type=ty.dataset.type||undefined;ecrit('filtres',F);liste();return}
  if(e.target.closest('[data-raz]')){F={tri:F.tri,type:F.type};Q='';$('q').value='';ecrit('filtres',F);if($('d-filtres').open)filtres();else liste()}
});
$('q').oninput=e=>{Q=plat(e.target.value).trim();liste()};
document.addEventListener('change',e=>{if(e.target.id==='tri'){F.tri=e.target.value;ecrit('filtres',F);liste();if(F.tri==='moi'&&!P){poids();ouvre($('d-note'))}}});
document.addEventListener('scroll',e=>{const d=e.target;if(d.classList?.contains('defile')){const p=d.parentNode.querySelector('.points');if(p){const i=Math.round(d.scrollLeft/d.clientWidth);[...p.children].forEach((x,k)=>x.classList.toggle('ici',k===i))}}},true);
document.addEventListener('error',e=>{const i=e.target;if(i.tagName==='IMG'&&!i.closest('#carte')){if(i.dataset.s){const s=i.dataset.s;delete i.dataset.s;i.src=s;return}const s=document.createElement('span');s.className='vide';s.textContent='Photo indisponible';i.replaceWith(s)}},true);
document.addEventListener('keydown',e=>{if(page!=='tri'||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;const d={ArrowRight:'garder',ArrowLeft:'ecarter',ArrowDown:'tard'}[e.key];if(d&&$('tr-c')){e.preventDefault();decide(d)}});
addEventListener('hashchange',()=>{pas++;route()});
/* Une page gardée ouverte reprend la dernière version du site quand on y revient, sauf si on est en train d'écrire. */
let vuV=Date.now(),parti=0;const maV=document.querySelector('script[src^="app.js"]')?.src.split('?v=')[1];
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden)parti=Date.now();else if(parti&&Date.now()-parti>6e5&&page==='liste'&&D&&!Q&&!document.querySelector('dialog[open]')&&surTout()){liste();scrollTo(0,0)}
  if(document.hidden||!maV||Date.now()-vuV<6e5)return;vuV=Date.now();
  try{const v=(await (await fetch('index.html',{cache:'no-store'})).text()).match(/app\.js\?v=(\d+)/)?.[1];let neuf=+v>+maV;if(!neuf&&D)neuf=(await (await fetch('maisons.json',{cache:'no-cache'})).json()).maj!==D.maj;if(!neuf)return;
    if(document.querySelector('dialog[open]')||/TEXTAREA|INPUT/.test(document.activeElement?.tagName)){vuV=0;return}
    await Promise.race([nuage?.pousse(),new Promise(r=>setTimeout(r,3000))]);if(page==='liste')scrollTo(0,0);location.reload()}catch{}
});
pas=1;nav();
try{if(!sessionStorage.ouvert){sessionStorage.ouvert=1;surTout()}}catch{surTout()}
fetch('maisons.json?t='+Math.floor(Date.now()/6e5)).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{D=d;D.radar=d.maisons;mesBiens();d=D;choix=choix.filter(id=>d.maisons.some(m=>m.id===id));if(F.tri==='route'&&!W)F.tri='score';
  const n=d.radar.filter(m=>libre(m)&&neuve(m)).length,nl=d.radar.filter(libre),na=nl.filter(flat).length;$('etat').textContent=`${nl.length-na} maisons${na?` et ${na} appartements`:''} disponibles${n?`, dont ${n} nouveauté${n>1?'s':''}`:''}.  Mis à jour le ${new Date(d.maj).toLocaleString('fr-BE',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}.`;
  route();recu2();fond();if(lit('nuage',null)||C.ok)chargeNuage().catch(()=>{});voitures().then(()=>{if(page==='liste'&&W)liste()}).catch(()=>{});
}).catch(()=>{$('etat').textContent='Les annonces n’ont pas pu être chargées. Recharge la page.'});
}
