'use strict';
/* Assurances : tarifs, risques, couvertures, étapes et courrier au courtier. Aucun accès à la page ni aux données personnelles : app.js passe tout en paramètre.
   Règles et prix vérifiés le 24 décembre 2026, sources dans S. À revoir chaque année en janvier. */
const ASSUR=(()=>{
const LE='24 décembre 2026';
const S={
  couvre:['Wikifin, ce que couvre l’assurance habitation','https://www.wikifin.be/fr/budget-payer-emprunter-et-assurer/sassurer/habiter/quels-sont-les-risques-couverts-par-une'],
  sous:['Wikifin, sous-assurance et grille d’évaluation','https://www.wikifin.be/fr/budget-payer-emprunter-et-assurer/sassurer/habiter/comment-savoir-si-votre-contrat-dassurance'],
  achat:['Notaire.be, les assurances quand on achète','https://www.notaire.be/actualites/vous-allez-acheter-un-bien-immobilier-pensez-aux-assurances'],
  banque:['Notaire.be, compromis signé et banque','https://www.notaire.be/actualites/mon-compromis-de-vente-signe-dois-je-encore-contacter-ma-banque'],
  deces:['Notaire.be, assurance décès accidentel','https://www.notaire.be/nouveautes/detail/pourquoi-signer-votre-compromis-de-vente-chez-un-notaire-1'],
  vgw:['Notaire.be, Verzekering Gewaarborgd Wonen','https://www.notaire.be/node/19613'],
  vgw2:['Vlaanderen.be, Verzekering gewaarborgd wonen','https://www.vlaanderen.be/verzekering-gewaarborgd-wonen'],
  eau:['Test-Aankoop, inondation et zone à risque','https://www.test-aankoop.be/geld/verzekeringen/nieuws/verzekerd-voor-woning-bij-overstroming'],
  tarif:['Test-Aankoop, catastrophes naturelles et Bureau de tarification','https://www.test-aankoop.be/geld/autoverzekeringen/dossier/handleiding-na-een-natuurramp'],
  srd:['Test-Achats, assurance solde restant dû','https://www.test-achats.be/argent/prets-hypothecaires/dossier/assurance-solde-restant-du'],
  oubli:['P&V, droit à l’oubli et Bureau du suivi','https://www.pv.be/documents/d/pv/droit-a-l-oubli-assurances-deces-p-v'],
  resil:['Test-Achats, résilier une assurance','https://www.test-achats.be/argent/assurance/dossier/resilier-une-assurance'],
  dix:['UCM, assurance décennale obligatoire','https://www.ucm.be/actualites/assurance-obligatoire-de-la-responsabilite-civile-decennale'],
  abex:['The Brussels Times, hausse de l’indice ABEX','https://www.brusselstimes.com/2426175/belgian-households-will-face-higher-home-insurance-bills-in-2027'],
  prix1:['Housing Service, prix de l’assurance incendie 2026','https://www.housing-service.be/assurance-incendie-belgique-2026/'],
  prix2:['AssureHomeProtect, valeur de reconstruction 2026','https://assurehomeprotect.be/articles/valeur-reconstruction-abex-calcul'],
  prix3:['Life Guard, prix du solde restant dû 2026','https://life-guard.be/faq/assurance-solde-restant-du-questions'],
  prix4:['DirectFin, solde restant dû, banque ou courtier','https://www.directfin.be/assurance-solde-restant-du/'],
  prix5:['Mon assurance familiale, prix relevés en janvier 2026','https://www.mon-assurance-familiale.be/prix.html'],
  pj:['Droits quotidiens, avantage fiscal supprimé','https://www.droitsquotidiens.be/fr/question/quel-avantage-fiscal-pour-mon-assurance-protection-juridique'],
  bloc:['Dewaele, assurances en copropriété','https://www.dewaele.com/fr/conseils/assurances-copropriete-appartement-quelles-options'],
  solaire:['Callmepower, panneaux solaires et assurance','https://callmepower.be/fr/assurance/habitation/panneaux-solaires']
};

/* Hypothèses de prix, par an. Fourchettes larges : seul un devis compte.
   m2 : coût de reconstruction au m² selon les façades (les guides de 2026 vont de 1 200 à 2 500 €).
   bat : prime pour 1 000 € de bâtiment, calée sur 300 à 650 € pour une maison occupée (prix1) ; bail : propriétaire qui loue, 120 à 250 €.
   cont, contApp : prime pour 1 000 € de contenu, dans une maison ou dans un appartement où l'immeuble est déjà assuré.
   eau : le haut de la fourchette grimpe avec le score d'inondation. C'est un choix du site, aucun barème n'est public.
   srd : prime pour 1 000 € empruntés à 30 ans, non-fumeur, sur 25 ans (prix3). +5,8 % par année d'âge, × 1,47 pour un fumeur. */
const T={m2:{2:1650,3:1850,4:2050},bat:[1.2,2.2],bail:[.6,1.05],cont:[1.5,3],contApp:[3,6],eau:{C:1.2,D:1.5},srd:[.8,1.28],age:1.058,fume:1.47,rc:{1:[52,95],2:[62,112]},pj:[23,36]};
const DEF={age:35,cont:30000};
const rond=(v,p=10)=>Math.round(v/p)*p;

/* o : {age, age2, nb, fum et fum2 (1 : fume), q (part de chacun, à deux : 50 ou 100), cont, rc, pj, duree} ; l : montant emprunté ; dv : devis retenus {inc, srd} par an */
function cout(x,o,l,dv={}){
  const val=x.app||!x.m2?null:rond(x.m2*(T.m2[x.fac]||T.m2[2])*(x.prot?1.25:1),1000),cont=o.cont??DEF.cont,L=[],bail=x.but==='louer';
  let b,h;
  if(x.app){[b,h]=bail?[0,0]:[Math.max(cont?90:0,cont*T.contApp[0]/1000),Math.max(cont?180:0,cont*T.contApp[1]/1000)]}
  else{const r=bail?T.bail:T.bat,v=val||240000,e=T.eau[x.ino]||1;[b,h]=[v*r[0]/1000,v*r[1]/1000*e];if(!bail){b+=cont*T.cont[0]/1000;h+=cont*T.cont[1]/1000}}
  L.push(['inc',x.app?bail?'Ta part, en plus de la police de l’immeuble':'Contenu, en plus de la police de l’immeuble':bail?'Incendie, propriétaire bailleur':'Incendie, eau, tempête, catastrophes',rond(b),rond(h)]);
  if(l>0){
    const p=(a,f)=>l/1000*T.age**(Math.min(65,Math.max(20,a))-30)*(o.duree||25)/25*(f?T.fume:1),deux=o.nb===2,q=deux?(o.q||50)/100:1,k=(p(o.age||DEF.age,o.fum)+(deux?p(o.age2||o.age||DEF.age,o.fum2):0))*q;
    L.push(['srd',`Solde restant dû${deux?`, ${o.q||50} % chacun`:''}`,rond(k*T.srd[0]),rond(k*T.srd[1])]);
  }
  if(o.rc)L.push(['rc','RC familiale',...T.rc[o.nb===2||o.dep?2:1]]);
  if(o.pj)L.push(['pj','Protection juridique',...T.pj]);
  const lignes=L.map(([k,n,b,h])=>dv[k]!=null?{k,n,b:dv[k],h:dv[k],m:dv[k],dv:true}:{k,n,b,h,m:(b+h)/2});
  const s=c=>lignes.reduce((a,z)=>a+z[c],0);
  return{val,lignes,b:s('b'),h:s('h'),an:s('m')};
}

/* Ce qui peut compliquer ou renchérir l'assurance de ce bien. États du contrôle rapide : ok, voir, non, inc, info. */
function risques(x){
  const r=[],p=(e,k,t)=>r.push([e,k,t]),an=new Date().getFullYear(),recent=x.annee>=2008||x.renove>=2008,A=x.app,qui=A?'l’immeuble':'la maison';
  p(x.ino==='D'?'non':x.ino==='C'?'voir':x.ino?'ok':'inc','Inondation',x.ino==='D'||x.ino==='C'?`Score ${x.ino}. L’assurance habitation doit couvrir l’inondation, mais l’assureur peut limiter à la formule légale minimale du Bureau de tarification, souvent plus chère et toujours plus étroite.${recent?` ${x.annee>=2008?'Construction':'Rénovation'} récente : en zone à risque officielle, un bâtiment construit ou agrandi plus de 18 mois après le classement peut ne pas être couvert. Demande la date.`:''} Obtiens un accord écrit avant de signer.`:x.ino?`Score ${x.ino}, pas de surprime attendue pour l’eau`:x.reg==='F'?'Score inconnu. Demande les scores P et G : l’assureur regarde la zone':'Pas de score en '+(x.reg==='B'?'Région bruxelloise':'Wallonie')+' sur ce site. Regarde la carte officielle des aléas d’inondation, l’assureur la regardera aussi');
  p(x.elec==='non'?'voir':x.elec==='ok'?'ok':'inc','Électricité',x.elec==='non'?'Non conforme. Dis-le à l’assureur, et règle-le vite : 18 mois après l’acte au plus. Après un incendie électrique, un défaut connu peut compliquer l’indemnisation':x.elec==='ok'?'Conforme selon l’annonce. Garde le rapport de contrôle pour l’assureur':'Demande le rapport de contrôle, l’assureur peut le vouloir après un sinistre');
  if(x.chauf==='mazout')p('voir','Citerne à mazout','Une fuite pollue le sol et coûte très cher. Demande l’attestation de la citerne, et si le contrat couvre la dépollution');
  if(x.poele)p('voir','Poêle ou feu ouvert','Demande la dernière attestation de ramonage. Les assureurs regardent l’entretien du conduit après un feu de cheminée');
  if(x.chauf==='gaz')p('ok','Chaudière au gaz','Garde les attestations d’entretien');else if(!x.chauf&&!x.poele)p('inc','Chauffage','Type inconnu. Mazout, poêle ou insert changent le risque');
  if(!A)p(x.toit==='neuf'?'ok':x.annee&&x.annee>an-25?'ok':'inc','Toit',x.toit==='neuf'?'Rénové selon l’annonce':x.annee&&x.annee>an-25?`Maison de ${x.annee}, toit récent`:'Âge inconnu. Après une tempête, un toit vétuste est moins bien indemnisé');
  if(x.etat==='renover')p('voir','Travaux à prévoir','Préviens l’assureur avant le chantier : maison vide, toit ouvert ou murs porteurs demandent un accord ou une assurance de chantier. Exige l’attestation décennale de l’entrepreneur');
  const dix=[x.annee,x.renove].filter(y=>y>=an-10&&y<=an).sort((a,b)=>b-a)[0];
  if(dix)p('info','Garantie de 10 ans',`${x.annee===dix?'Construit':'Rénové'} en ${dix}. La garantie sur la solidité court jusqu’en ${dix+10} si un permis avec architecte était requis. Demande les attestations et la date de réception des travaux`);
  else if(x.etat==='renovee')p('inc','Garantie de 10 ans','Rénovation sans date. Demande l’année, les factures et les attestations décennales : elles peuvent encore te protéger');
  if(x.loue)p('voir','Bien loué','Tant que le locataire est là, tu es propriétaire bailleur : dis-le à l’assureur, et demande la preuve d’assurance du locataire');
  if(x.but==='seconde')p('voir','Seconde résidence','Logement souvent vide : déclare-le, le vol et les dégâts des eaux ont des conditions plus strictes');
  if(x.prot)p('voir','Bâtiment protégé','Reconstruire à l’identique coûte plus cher. Il faut une valeur assurée fixée par un expert');
  if(A){
    p(x.cop||x.grand?'voir':'inc','Police de l’immeuble',(x.grand?'Grand immeuble : regarde le nombre de sinistres, il fait monter la prime commune et la franchise. ':'')+'Demande au syndic le contrat, la franchise et qui la paie quand la fuite vient de chez toi'+(x.grand?'':'. Dans un très petit immeuble, vérifie d’abord qu’une police commune existe')+(x.cop?'. L’annonce cite des travaux communs':''));
    if(x.etage===0)p('info','Rez-de-chaussée','Pour le vol, l’assureur peut demander des serrures ou des volets précis');
  }
  const dec=[x.ver&&'véranda',x.sol&&'panneaux solaires',x.pac&&'pompe à chaleur',x.borne&&'borne de recharge',!A&&x.cave&&'cave'].filter(Boolean);
  if(dec.length)p('info','À déclarer',`${dec.join(', ').replace(/^./,c=>c.toUpperCase())}. Dis-le à l’assureur, pour que la valeur de ${qui} soit juste`);
  if(x.alarme)p('ok','Alarme','Un point en ta faveur pour l’assurance vol, si elle est agréée');
  return r;
}
/* Niveau global : un point bloquant, sinon un point à régler, sinon trop d'inconnues, sinon simple. L'âge du toit ou la police d'immeuble inconnus ne suffisent pas. */
const NIV={ko:['ko','Peut coincer'],op:['op','À préparer'],inc:['','Infos manquantes'],ok:['ok','Simple']};
function niveau(x,r=risques(x)){
  if(r.some(z=>z[0]==='non'))return'ko';if(r.some(z=>z[0]==='voir'))return'op';
  return r.filter(z=>z[0]==='inc'&&/Inond|Élec|Chauf/.test(z[1])).length>1?'inc':'ok';
}

/* Les assurances utiles, avec leur statut. x peut être vide pour le guide général. */
function couvertures(x={},o={}){
  const g=x.reg,A=x.app,bail=x.but==='louer',chez=!x.but||x.but==='habiter',l=[],p=(e,t,k,txt,...src)=>l.push([e,t,k,txt,src]),tout=!g;
  p('op','Exigée par la banque','Incendie, l’assurance habitation',(A?'La police de l’immeuble couvre le bâtiment, payée par les charges. Donne-la à ta banque. Il te reste ton contenu et tes aménagements. ':'La loi ne l’impose pas à un propriétaire occupant, la banque oui, dès le jour de l’acte. ')+'Elle comprend d’office incendie, tempête, grêle, neige, attentats et catastrophes naturelles. Dégâts des eaux et bris de vitre sont presque toujours dedans, à vérifier.','couvre','achat',...(A||tout?['bloc']:[]));
  p('ok','Incluse d’office','Catastrophes naturelles','Inondation, débordement d’égout, tremblement de terre, glissement de terrain. Regarde la franchise, les limites pour la cave, le jardin et les abris.','couvre','eau');
  p('op','Exigée en pratique','Solde restant dû','Rembourse le crédit si tu décèdes. Pas obligatoire par la loi, presque toujours demandée par la banque. Tu peux la prendre ailleurs qu’à la banque : compare, l’écart est souvent grand. À deux, 50 % chacun est le minimum, 100 % chacun libère totalement celui qui reste.','srd','achat');
  p('ok','Gratuite','Décès accidentel avant l’acte','Entre le compromis et l’acte, si le compromis est fait chez un notaire et que l’acompte passe par lui. Plafond de 250 000 € par acte.','deces');
  if(chez&&(g==='F'||tout))p('ok','Gratuite','Perte de revenu, Flandre','Verzekering Gewaarborgd Wonen. 10 ans de protection après un licenciement ou une incapacité de travail : 70 % de la mensualité la première année, puis 56 %, puis 42 %, avec 500 € par mois au plus en général. À demander dans l’année du crédit. Conditions sur le prix et le travail.','vgw','vgw2');
  if(chez&&(g==='W'||tout))p('ok','Gratuite','Perte de revenu, Wallonie','Jusqu’à 9 000 € par an pendant 3 ans si tu perds ton travail ou ta capacité de travailler dans les 8 premières années du crédit. À demander dans les 12 mois de l’acte. Vérifie d’abord auprès du Logement de Wallonie que le régime est toujours ouvert.','achat');
  if(g==='B')p('','À savoir','Perte de revenu, Bruxelles','Pas d’assurance gratuite de la Région trouvée. Une assurance revenu garanti privée existe, ton employeur en a peut-être déjà une pour toi.');
  p('','Conseillée','Contenu et vol','Le contenu couvre tes meubles contre le feu et l’eau. Le vol est une option, avec des conditions sur les serrures et l’absence.','couvre');
  p('','Conseillée','RC familiale','Paie les dommages que toi, tes enfants ou ton chien causez aux autres. De 52 à 112 € par an. Tu en as peut-être déjà une, vérifie avant.','prix5');
  p('','Facultative','Protection juridique','Avocat et expert en cas de litige, par exemple pour un vice caché. Les litiges nés avant la signature sont exclus. La réduction d’impôt n’existe plus depuis les revenus de 2025, même si des sites en parlent encore.','pj');
  if(tout||x.etat==='renover')p(tout?'':'op','Si tu fais des travaux','Chantier et garantie décennale','Pour le gros œuvre avec permis et architecte, l’entrepreneur doit être assuré 10 ans et te remettre son attestation avant de commencer. Une assurance tous risques chantier couvre les dégâts pendant les travaux.','dix');
  if(bail||x.loue||tout)p('',tout?'Si tu loues':'Bien loué','Propriétaire bailleur','Contrat pour non-occupant, et preuve d’assurance du locataire chaque année. Demande une clause d’abandon de recours si tu assures aussi son risque.','couvre');
  return l;
}

/* Étapes à cocher : [moment, [[clé, texte]]]. Les clés commencent par « as- » et vont dans le suivi du bien. */
function etapes(x={}){
  const g=x.reg,A=x.app,f=l=>l.filter(Boolean);
  return[
    ['Avant l’offre ou le compromis',f([['as-sin','Demander à l’agence les sinistres des dernières années'],A?['as-bloc','Recevoir la police de l’immeuble et sa franchise']:['as-doc','Réunir : rapport électrique, surface, année, toit, chauffage'],/[CD]/.test(x.ino||'')?['as-eau','Avoir l’accord écrit d’un assureur pour l’inondation']:null,['as-dev','Demander au moins 3 devis habitation'],['as-srd','Demander un devis de solde restant dû, à la banque et ailleurs']])],
    ['Au compromis',f([['as-ris','Faire écrire que le vendeur garde le risque et son assurance jusqu’à l’acte'],['as-not','Signer chez le notaire et lui verser l’acompte, pour l’assurance décès gratuite'],['as-cle','Pas de clés ni de travaux avant l’acte sans assurance à ton nom'],['as-med','Remplir tôt le questionnaire médical du solde restant dû']])],
    ['Avant l’acte',f([['as-gri',A?'Compter la valeur de ton contenu':'Remplir la grille d’évaluation de l’assureur, sans rien oublier'],['as-dat','Faire démarrer l’assurance habitation le jour de l’acte'],['as-att',A?'Envoyer à la banque la police de l’immeuble':'Envoyer à la banque l’attestation incendie'],['as-sig','Solde restant dû accepté et signé']])],
    ['Après l’acte',f([(!x.but||x.but==='habiter')&&g!=='B'?['as-gra',`Demander l’assurance perte de revenu gratuite, dans les 12 mois${g?'':' (Flandre, Wallonie)'}`]:null,['as-fum','Vérifier les détecteurs de fumée, obligatoires'],['as-pho','Photographier tes pièces et tes objets de valeur, garder les factures'],['as-dit','Prévenir l’assureur après des travaux, des panneaux ou une borne'],['as-rev','Comparer à nouveau après un an']])]
  ];
}
const PIEGES=[
  ['Assurer le prix d’achat','Ce qui compte est le coût pour reconstruire, pas le prix payé avec le terrain. Remplis la grille d’évaluation de l’assureur : si elle est juste, il ne peut pas réduire l’indemnité pour sous-assurance.','sous'],
  ['Prendre tout à la banque sans comparer','La banque ne peut pas t’obliger à prendre l’assurance chez elle. Elle peut lier une réduction de taux à ses assurances : compare la réduction avec le surcoût, sur toute la durée.','srd'],
  ['Croire que c’est pour toujours','Pour un crédit fait depuis le 1er juin 2024, tu peux changer de solde restant dû après un tiers de la durée sans perdre ta réduction de taux.','srd'],
  ['Payer le solde restant dû en une fois avec le crédit','Une prime unique ajoutée à l’emprunt te coûte des intérêts pendant des années. Compare avec une prime annuelle.','prix3'],
  ['Cacher un problème de santé','Une fausse réponse peut faire tomber la couverture. Un cancer guéri est oublié 5 ans après la fin du traitement, parfois plus tôt. En cas de refus, ou de surprime de plus de 75 %, le Bureau du suivi de la tarification peut revoir la décision.','oubli'],
  ['Compter sur l’assurance du vendeur','En principe elle continue 3 mois après l’acte, mais il peut l’arrêter, et ses montants ne sont pas les tiens. Assure-toi dès le jour de l’acte.','achat'],
  ['Rester par habitude','Après un an de contrat, tu peux partir quand tu veux avec 2 mois de préavis.','resil'],
  ['Oublier la hausse annuelle','La prime suit l’indice ABEX des prix de la construction, en hausse de 5,02 % sur un an fin 2026.','abex']
];

/* Demande de devis à un courtier. quoi : hab, srd ou tout. Rien n'est envoyé par le site. */
function lettre(x,o,c,l,fr,quoi,nom){
  const L=[],add=(f,n)=>L.push(fr?f:n),eu=v=>v.toLocaleString(fr?'fr-BE':'nl-BE').replace(/[\u202f.]/g,' ')+' €',A=x.app,li=(f,n,v)=>v&&(!Array.isArray(v)||v[0])&&add(`- ${f} : ${Array.isArray(v)?v[0]:v}`,`- ${n}: ${Array.isArray(v)?v[1]:v}`);
  add('Bonjour,','Goedendag,');L.push('');
  add(`Je compte acheter ${A?'un appartement':'une maison'} et je cherche ${quoi==='srd'?'une assurance solde restant dû':quoi==='hab'?'une assurance habitation':'une assurance habitation et une assurance solde restant dû'}. Pouvez-vous me faire une offre ?`,`Ik wil ${A?'een appartement':'een woning'} kopen en zoek ${quoi==='srd'?'een schuldsaldoverzekering':quoi==='hab'?'een woningverzekering':'een woningverzekering en een schuldsaldoverzekering'}. Kunt u mij een offerte bezorgen?`);
  if(quoi!=='srd'){
    L.push('');add('Le bien','Het pand');
    li('Adresse','Adres',x.adr);li('Surface habitable','Bewoonbare oppervlakte',x.m2&&x.m2+' m²');li('Année de construction','Bouwjaar',x.annee);li('Dernière rénovation','Laatste renovatie',x.renove);
    if(!A)li('Façades','Aantal gevels',x.fac);else li('Étage','Verdieping',x.etage===0?['rez-de-chaussée','gelijkvloers']:x.etage);
    li('Usage','Gebruik',x.but==='louer'?['mise en location','verhuur']:x.but==='seconde'?['seconde résidence','tweede verblijf']:['j’y habiterai','eigen bewoning']);
    li('Chauffage','Verwarming',{gaz:['gaz','gas'],mazout:['mazout','stookolie'],elec:['électrique','elektrisch'],pac:['pompe à chaleur','warmtepomp']}[x.chauf]);if(x.poele)li('Poêle ou feu ouvert','Kachel of open haard',['oui','ja']);
    li('Électricité','Elektriciteit',{ok:['conforme selon l’annonce','conform volgens de advertentie'],non:['non conforme, à remettre en ordre','niet conform, wordt in orde gebracht']}[x.elec]);
    li('Score d’inondation (le moins bon de P et G)','Overstromingsscore (slechtste van P en G)',x.ino);
    const plus=[[x.ver,'véranda','veranda'],[x.sol,'panneaux solaires','zonnepanelen'],[x.pac,'pompe à chaleur','warmtepomp'],[x.borne,'borne de recharge','laadpaal'],[x.cave,'cave','kelder'],[x.prot,'bâtiment protégé','beschermd gebouw'],[x.alarme,'alarme','alarm']].filter(z=>z[0]);if(plus.length)li('Aussi','Ook',[plus.map(z=>z[1]).join(', '),plus.map(z=>z[2]).join(', ')]);
    if(c.val)li('Valeur de reconstruction, à confirmer avec votre grille','Heropbouwwaarde, te bevestigen met uw evaluatierooster','≈ '+eu(c.val));
    if(x.but!=='louer')li('Contenu à assurer','Te verzekeren inboedel',eu(o.cont??DEF.cont));
    L.push('');add('Mes questions','Mijn vragen');const q=(f,n)=>add('- '+f,'- '+n);
    if(A)q('Que faut-il assurer en plus de la police de l’immeuble ?','Wat moet ik nog verzekeren naast de blokpolis?');
    q('Quelle est la franchise, et quelle prime par an, taxes comprises ?','Wat is de vrijstelling, en de jaarpremie inclusief taksen?');
    q('L’inondation est-elle couverte à vos conditions normales, ou à celles du Bureau de tarification ?','Is overstroming verzekerd aan uw gewone voorwaarden of aan die van het Tariferingsbureau?');
    q('Que couvre le contrat pour la cave, le jardin et les annexes ?','Wat dekt de polis voor kelder, tuin en bijgebouwen?');
    if(o.vol)q('Quel est le prix avec le vol, et quelles sont les conditions ?','Wat is de prijs met diefstal, en wat zijn de voorwaarden?');
    if(x.chauf==='mazout')q('La pollution du sol par la citerne est-elle couverte ?','Is bodemvervuiling door de stookolietank gedekt?');
    if(x.etat==='renover')q('Suis-je couvert pendant des travaux, et si la maison est vide ?','Ben ik verzekerd tijdens werken, en als de woning leegstaat?');
    if(o.rc||o.pj)q(`Quel est le prix avec ${[o.rc&&'la RC familiale',o.pj&&'la protection juridique'].filter(Boolean).join(' et ')} ?`,`Wat is de prijs met ${[o.rc&&'de familiale verzekering',o.pj&&'rechtsbijstand'].filter(Boolean).join(' en ')}?`);
  }
  if(quoi!=='hab'){
    const deux=o.nb===2,fu=n=>n==null?['','']:[n?'fumeur':'non-fumeur',n?'roker':'niet-roker'];
    L.push('');add('Le crédit','Het krediet');
    li('Montant','Bedrag',l>0?'≈ '+eu(rond(l,1000)):['à confirmer','te bevestigen']);li('Durée','Looptijd',[`${o.duree} ans`,`${o.duree} jaar`]);li('Taux fixe','Vaste rentevoet',o.taux&&o.taux.toFixed(2).replace('.',',')+' %');
    const pers=(a,f)=>[[a&&a+' ans',fu(f)[0]].filter(Boolean).join(', '),[a&&a+' jaar',fu(f)[1]].filter(Boolean).join(', ')];
    if(deux){li('Personne 1','Persoon 1',pers(o.age,o.fum));li('Personne 2','Persoon 2',pers(o.age2,o.fum2));li('Part assurée','Verzekerd deel',[`${o.q||50} % chacun`,`elk ${o.q||50} %`])}else{li('Emprunteur','Ontlener',pers(o.age,o.fum));li('Part assurée','Verzekerd deel','100 %')}
    add('- Merci de donner la prime annuelle et la prime unique','- Graag de jaarpremie en de eenmalige premie');
  }
  L.push('');add('Merci d’avance.','Alvast bedankt.');L.push('');add('Cordialement,','Met vriendelijke groeten,');if(nom)L.push(nom);
  return L.join('\n').replace(/\n{3,}/g,'\n\n');
}
return{LE,S,T,DEF,cout,risques,niveau,NIV,couvertures,etapes,PIEGES,lettre};
})();
