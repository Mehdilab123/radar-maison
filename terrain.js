/* Le terrain, d'après les données ouvertes de la Flandre : adresse et cadastre (Digitaal Vlaanderen), zones inondables 2023 (VMM), bruit 2021 (Departement Omgeving).
   Tout est demandé par le navigateur, une fois par maison. Coordonnées en Web Mercator (EPSG:3857). */
const TERRAIN=(()=>{
  const GEO='https://geo.api.vlaanderen.be/',EAU='https://inspirepub.waterinfo.be/arcgis/rest/services/informatieplicht/overstromingsgevoelige_gebieden_',BRUIT='https://www.mercator.vlaanderen.be/raadpleegdienstenmercatorpubliek/wms';
  const R=20037508.342789244,merc=(la,lo)=>[lo/180*R,Math.log(Math.tan(Math.PI/4+la*Math.PI/360))/Math.PI*R],ll=([x,y])=>[+(360/Math.PI*Math.atan(Math.exp(y/R*Math.PI))-90).toFixed(6),+(x/R*180).toFixed(6)];
  const json=async(u,o)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(u,{...o,signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}};
  const pique=(url,calque,[x,y],d,q)=>json(url+'?'+new URLSearchParams({service:'WMS',version:'1.3.0',request:'GetFeatureInfo',layers:calque,query_layers:calque,crs:'EPSG:3857',bbox:[x-d,y-d,x+d,y+d].join(),width:101,height:101,i:50,j:50,info_format:'application/json',feature_count:5,...q})).then(j=>j.features||[]);
  const anneau=f=>{const g=f?.geometry;return !g?null:g.type==='MultiPolygon'?g.coordinates.map(p=>p[0]).sort((a,b)=>Math.abs(aire(b))-Math.abs(aire(a)))[0]:g.coordinates[0]};
  const aire=r=>{let s=0;for(let i=0;i<r.length-1;i++)s+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return s/2};
  const centre=r=>{let x=0,y=0,s=0;const [ox,oy]=r[0];for(let i=0;i<r.length-1;i++){const [a,b]=[r[i][0]-ox,r[i][1]-oy],[c,d]=[r[i+1][0]-ox,r[i+1][1]-oy],k=a*d-c*b;x+=(a+c)*k;y+=(b+d)*k;s+=k}return[ox+x/(3*s),oy+y/(3*s)]};
  /* Classe d'inondation la plus haute qui touche le contour : 0 à 3, soit A à D */
  const eau=async r=>{let m=0;for(const t of['pluviaal','fluviaal']){const j=await json(EAU+t+'/MapServer/0/query',{method:'POST',body:new URLSearchParams({f:'json',geometry:JSON.stringify({rings:[r],spatialReference:{wkid:3857}}),geometryType:'esriGeometryPolygon',inSR:3857,spatialRel:'esriSpatialRelIntersects',outFields:'gridcode',returnGeometry:'false'})});if(j.error)throw Error(j.error.message);for(const f of j.features||[])m=Math.max(m,f.attributes.gridcode)}return 'ABCD'[m]};
  const bruit=async p=>{const o={};for(const [k,l] of[['route','hh_weg_lden_2021_c'],['rail','hh_spoor_lden_2021_c'],['avion','hh_lucht_lden_2021_c']]){const f=await pique(BRUIT,'hh:'+l,p,20);if(f.length)o[k]=f[0].properties}return o};
  /* L'adresse est parfois posée sur la limite : la bonne parcelle est celle qui contient le point */
  const dedans=(f,[x,y])=>{const r=anneau(f);let c=false;if(r)for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[e,g]=r[j];if(b>y!==g>y&&x<(e-a)*(y-b)/(g-b)+a)c=!c}return c},choisit=(l,p)=>l.find(f=>dedans(f,p))||l[0];
  const VENTS=['nord','nord-est','est','sud-est','sud','sud-ouest','ouest','nord-ouest'];
  async function releve(m,court){
    if(!m.lat||m.ins==='25105'||m.ins==='21001')return null;
    let p=merc(m.lat,m.lng),exact=false,l72;const a=(m.adresse||'').replace(/,? *Belgi.*$/,'').replace(/^([^,]+),\s*(\d+\w*),/,'$1 $2,');
    /* L'adresse officielle compte si sa commune ou son code postal est bien celui de l'annonce. */
    if(/\d/.test(a))for(const x of new Set([a,a.replace(/(\d+)\s?[A-Za-z]\b/,'$1')])){const l=(await json(GEO+'geolocation/v4/Location?'+new URLSearchParams({q:x,c:1}))).LocationResult?.[0],h=l?.Housenumber&&l.Location;
      if(h&&(a.includes(l.Zipcode)||a.toLowerCase().includes(l.Municipality.toLowerCase()))){p=merc(h.Lat_WGS84,h.Lon_WGS84);exact=true;if(h.X_Lambert72)l72=[h.X_Lambert72,h.Y_Lambert72];break}}
    const o={v:2,exact,pt:ll(p),...(l72&&{l72})};
    if(exact){
      const [par,bat]=await Promise.all([pique(GEO+'GRB/wms','GRB_ADP',p,30),pique(GEO+'GRB/wms','GRB_GBG',p,30)]),rp=anneau(choisit(par,p)),dansP=rp&&bat.filter(f=>{const r=anneau(f);return r&&dedans(choisit(par,p),centre(r))}),rb=anneau(bat.length>1&&!bat.some(f=>dedans(f,p))&&dansP?.length?dansP[0]:choisit(bat,p)),k=Math.cos(o.pt[0]*Math.PI/180)**2;
      if(rp){o.poly=rp.map(ll);o.aire=Math.round(Math.abs(aire(rp))*k);o.p=await eau(rp)}
      if(rb){o.bati=Math.round(Math.abs(aire(rb))*k);o.g=await eau(rb);
        if(rp&&o.aire-o.bati>25){const A=Math.abs(aire(rp)),B=Math.abs(aire(rb)),cp=centre(rp),cb=centre(rb),v=[(cp[0]*A-cb[0]*B)/(A-B)-cb[0],(cp[1]*A-cb[1]*B)/(A-B)-cb[1]];if(Math.hypot(...v)>4)o.vers=VENTS[Math.round(Math.atan2(v[0],v[1])/Math.PI*4+8)%8]}}
    }
    if(!court)o.bruit=await bruit(p);
    return o;
  }
  const carreaux={photo:GEO+'OMWRGBMRVL/wmts?layer=omwrgbmrvl&style=&tilematrixset=GoogleMapsVL&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/png&TileMatrix={z}&TileCol={x}&TileRow={y}',cadastre:GEO+'GRB/wmts?layer=grb_bsk&style=&tilematrixset=GoogleMapsVL&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/png&TileMatrix={z}&TileCol={x}&TileRow={y}',eau:['pluviaal','fluviaal'].map(t=>EAU+t+'/MapServer/tile/{z}/{y}/{x}'),bruit:BRUIT};
  return{releve,carreaux};
})();
