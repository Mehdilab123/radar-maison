/* La maison en 3D et le soleil, d'après le relevé laser de la Flandre (Digitaal Hoogtemodel Vlaanderen II, 1 m, vols de 2013 à 2015) et la photo aérienne officielle.
   Repère : mètres autour de l'adresse, x vers l'est, y vers le nord, grille Lambert 72. Aucune bibliothèque : WebGL 2 seul. */
const RELIEF=(()=>{
  const W='https://geo.api.vlaanderen.be/',N=160,D=N/2,RAD=Math.PI/180;
  /* TIFF en flottants 32 bits, tuiles non compressées, comme le service le donne */
  const tiff=b=>{
    let i=0;while(i<b.length-8&&!(b[i]===73&&b[i+1]===73&&b[i+2]===42&&b[i+3]===0))i++;if(i>b.length-200)throw Error('pas de relevé');
    const v=new DataView(b.buffer,i),p=v.getUint32(4,true),T={};
    for(let k=0,n=v.getUint16(p,true);k<n;k++){const q=p+2+k*12,ty=v.getUint16(q+2,true),c=v.getUint32(q+4,true);if(ty!==3&&ty!==4)continue;const s=ty===3?2:4,o=c*s>4?v.getUint32(q+8,true):q+8;T[v.getUint16(q,true)]=Array.from({length:c},(_,j)=>ty===3?v.getUint16(o+j*2,true):v.getUint32(o+j*4,true))}
    const [w,h,tw,th]=[256,257,322,323].map(k=>T[k]?.[0]);if(w!==N||h!==N||!tw||T[259][0]!==1||T[258][0]!==32)throw Error('format inattendu');
    const r=new Float32Array(N*N),na=Math.ceil(w/tw);for(let y=0;y<N;y++)for(let x=0;x<N;x++)r[y*N+x]=v.getFloat32(T[324][(y/th|0)*na+(x/tw|0)]+((y%th)*tw+x%tw)*4,true);return r;
  };
  const glisse=(a,r,f)=>{for(const axe of[1,N]){const b=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=axe===1?x:y;let m=a[y*N+x];for(let d=-r;d<=r;d++)if(k+d>=0&&k+d<N)m=f(m,a[y*N+x+d*axe]);b[y*N+x]=m}a=b}return a};
  const dans=(r,x,y)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[e,f]=r[j];if(b>y!==f>y&&x<(e-a)*(y-b)/(f-b)+a)c=!c}return c};
  const gamma=lon=>.7716422868*(lon-4.367486667)*RAD;
  const cache={};
  /* g : le relevé de terrain.js, avec l'adresse exacte, sa position Lambert et la parcelle */
  const donnees=g=>cache[g.l72]??=(async()=>{
    const [X,Y]=g.l72,u=W+`DHMV/wcs?service=WCS&version=2.0.1&request=GetCoverage&coverageId=DHMVII_DSM_1m&format=image/tiff&subset=x(${X-D},${X+D})&subset=y(${Y-D},${Y+D})`;let h;
    for(let e=0;!h;e++)try{const r=await fetch(u,{signal:AbortSignal.timeout(12000)});h=tiff(new Uint8Array(await r.arrayBuffer()))}catch(x){if(e)throw x}
    let bas=1e9;for(const z of h)if(z>-100&&z<bas)bas=z;for(let i=0;i<h.length;i++)h[i]=h[i]>-100?Math.min(h[i]-bas,80):0;
    /* Le sol : on retire tout ce qui est plus étroit que 21 m, puis on lisse */
    let sol=glisse(glisse(h,10,Math.min),10,Math.max);for(let k=0;k<2;k++){const b=glisse(sol,3,(a,c)=>a+c);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=(Math.min(N-1,x+3)-Math.max(0,x-3)+2)*(Math.min(N-1,y+3)-Math.max(0,y-3)+2);b[y*N+x]=b[y*N+x]/n}sol=k?b.map((v,i)=>Math.min(v,sol[i]+.5)):b}
    const [la,lo]=g.pt,t=gamma(lo),poly=g.poly?.map(([a,o])=>{const x=(o-lo)*RAD*6378137*Math.cos(la*RAD),y=(a-la)*RAD*6371000;return[x*Math.cos(t)-y*Math.sin(t),y*Math.cos(t)+x*Math.sin(t)]});
    const jardin=[];let toit=0,max=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,z=h[k]-sol[k];max=Math.max(max,h[k]);if(poly&&dans(poly,i-D+.5,D-j-.5)){if(z<1.6)jardin.push(k);else if(z<25)toit=Math.max(toit,z)}}
    return{h,sol,poly,jardin,toit,max,la,lo,l72:g.l72};
  })().catch(e=>{delete cache[g.l72];throw e});
  /* Position du soleil : [est, nord, haut] dans la grille. min : minutes, heure de Bruxelles */
  const ete=(a,m,j)=>{const t=Date.UTC(a,m,j),dim=x=>{const d=new Date(Date.UTC(a,x,31));return Date.UTC(a,x,31-d.getUTCDay())};return t>=dim(2)&&t<dim(9)};
  function soleil([a,m,j],min,la,lo){
    const d=(Date.UTC(a,m,j)+(min-(ete(a,m,j)?120:60))*6e4)/864e5-10957.5,M=(357.5291+.98560028*d)*RAD,L=M+(1.9148*Math.sin(M)+.02*Math.sin(2*M)+102.9372+180)*RAD,e=23.4397*RAD,
      de=Math.asin(Math.sin(e)*Math.sin(L)),ra=Math.atan2(Math.sin(L)*Math.cos(e),Math.cos(L)),H=(280.16+360.9856235*d+lo)*RAD-ra,f=la*RAD,alt=Math.asin(Math.sin(f)*Math.sin(de)+Math.cos(f)*Math.cos(de)*Math.cos(H)),az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(f)-Math.tan(de)*Math.cos(f))+Math.PI-gamma(lo);
    return[Math.sin(az)*Math.cos(alt),Math.cos(az)*Math.cos(alt),Math.sin(alt)];
  }
  const ombre=({h,max},k,s)=>{const c=Math.hypot(s[0],s[1]),dx=s[0]/c,dy=-s[1]/c,p=s[2]/c,z0=h[k]+.4;let x=k%N,y=k/N|0,z=z0;for(;;){x+=dx;y+=dy;z+=p;if(z>max)return false;const i=Math.round(x),j=Math.round(y);if(i<0||j<0||i>=N||j>=N)return false;if(h[j*N+i]>z)return true}};
  const part=(d,s)=>{const n=d.jardin.length,pas=Math.max(1,n/350);let v=0,t=0;for(let i=0;i<n;i+=pas){t++;if(!ombre(d,d.jardin[i|0],s))v++}return v/t};
  /* Heures de soleil direct au jardin, en moyenne sur sa surface, et le moment où plus de la moitié est au soleil */
  const JOURS=[[5,21],[2,21],[11,21]];
  const bilan=d=>d.jardin.length<12?{m2:d.jardin.length}:{m2:d.jardin.length,toit:Math.round(d.toit),j:JOURS.map(([m,j])=>{let h=0,a=0,b=0;for(let t=240;t<=1320;t+=15){const s=soleil([2026,m,j],t,d.la,d.lo);if(s[2]<.035)continue;const p=part(d,s);h+=p/4;if(p>=.5){a||=t;b=t}}return[Math.round(h*2)/2,a,b]})};

  const VS=`#version 300 es
  in vec3 p;uniform mat4 m;out vec3 v;void main(){v=p;gl_Position=m*vec4(p,1.);}`;
  const FS=`#version 300 es
  precision highp float;in vec3 v;out vec4 o;uniform sampler2D H,C;uniform vec3 s,fond;uniform float mx;
  float h(vec2 q){return texture(H,vec2(q.x+${D}.,${D}.-q.y)/${N}.).r;}
  float lum(vec3 q){float c=length(s.xy);vec2 d=s.xy/c;float p=s.z/c,l=1.;for(int i=1;i<150;i++){float t=.55*float(i)+.0016*float(i*i);float z=q.z+t*p;if(z>mx)break;vec2 e=q.xy+d*t;if(max(abs(e.x),abs(e.y))>${D}.)break;l=min(l,.5+(z-h(e))/(.12+.035*t));if(l<=0.)return 0.;}return clamp(l,0.,1.);}
  void main(){
    vec3 n=normalize(cross(dFdx(v),dFdy(v)));if(n.z<0.)n=-n;
    float r=length(v.xy),e=.7,mur=smoothstep(.6,.34,n.z);
    vec2 k=vec2(h(v.xy-vec2(1.3,0))-h(v.xy+vec2(1.3,0)),h(v.xy-vec2(0,1.3))-h(v.xy+vec2(0,1.3)));
    vec3 g=normalize(vec3(h(v.xy-vec2(e,0))-h(v.xy+vec2(e,0)),h(v.xy-vec2(0,e))-h(v.xy+vec2(0,e)),2.*e));
    vec4 t=texture(C,vec2(v.x+${D}.,${D}.-v.y)/${N}.);vec3 a=pow(t.rgb,vec3(2.2));
    vec3 haut=pow(textureLod(C,vec2(v.x+${D}.,${D}.-v.y)/${N}.-vec2(k.x,-k.y)/max(length(k),.01)*1.6/${N}.,3.).rgb,vec3(2.2));
    a=mix(a,mix(vec3(.55,.49,.43),haut,.5),mur);if(length(k)>.5)n=normalize(mix(n,vec3(normalize(k),.12),mur*.85));
    float dedans=t.a;a=mix(mix(vec3(dot(a,vec3(.3,.6,.1))),a,.55)*.92,a*1.08,dedans);
    float jour=smoothstep(-.02,.12,s.z);float d=max(dot(normalize(mix(n,g,.4*(1.-mur))),s),0.);if(s.z>0.&&d>0.)d*=lum(v+n*.25+vec3(0,0,.12));else d=0.;
    vec3 so=mix(vec3(1.,.55,.3),vec3(1.,.95,.86),smoothstep(.02,.45,s.z))*2.5;
    vec3 ci=mix(vec3(.13,.16,.27),vec3(.42,.5,.66),jour)*(.72+.28*n.z);
    vec3 c=a*(so*d*jour+ci);c=c/(1.+c*.28);c=pow(c,vec3(1./2.2));
    o=vec4(mix(c,fond,smoothstep(58.,78.,r)),1.);}`;
  /* La photo sans ses ombres d'origine : on ramène la lumière de chaque zone à une valeur moyenne, puis on dessine la parcelle */
  function peau(d,im){
    const T=1280,c=document.createElement('canvas');c.width=c.height=T;const x=c.getContext('2d',{willReadFrequently:true});
    const masque=document.createElement('canvas');masque.width=masque.height=T;const y=masque.getContext('2d',{willReadFrequently:true}),k=T/N,trace=q=>{q.beginPath();d.poly.forEach(([a,b],i)=>q[i?'lineTo':'moveTo']((a+D)*k,(D-b)*k));q.closePath()};
    if(d.poly){y.fillStyle='#fff';trace(y);y.fill()}const M=y.getImageData(0,0,T,T).data;
    if(im){x.drawImage(im,0,0,T,T);const f=document.createElement('canvas');f.width=f.height=T/8;const z=f.getContext('2d',{willReadFrequently:true});z.imageSmoothingQuality='high';z.drawImage(im,0,0,T/8,T/8);
      const w=T/8,s=z.getImageData(0,0,w,w).data;let l=new Float32Array(w*w);for(let i=0;i<w*w;i++)l[i]=.3*s[i*4]+.6*s[i*4+1]+.1*s[i*4+2];
      for(let r=0;r<2;r++)for(const ax of[1,w]){const b=new Float32Array(w*w);for(let j=0;j<w;j++)for(let i=0;i<w;i++){let t=0,n=0;const q=ax===1?i:j;for(let e=-2;e<=2;e++)if(q+e>=0&&q+e<w){t+=l[j*w+i+e*ax];n++}b[j*w+i]=t/n}l=b}
      const I=x.getImageData(0,0,T,T),P=I.data;for(let j=0;j<T;j++)for(let i=0;i<T;i++){const a=Math.min(w-1.001,Math.max(0,i/8-.5)),b=Math.min(w-1.001,Math.max(0,j/8-.5)),i0=a|0,j0=b|0,u=a-i0,t=b-j0,q=j0*w+i0,m=(l[q]*(1-u)+l[q+1]*u)*(1-t)+(l[q+w]*(1-u)+l[q+w+1]*u)*t,g=Math.min(3.2,Math.pow(132/Math.max(m,14),.78)),o=(j*T+i)*4;const y=(.3*P[o]+.6*P[o+1]+.1*P[o+2])*g;for(let e=0;e<3;e++)P[o+e]=Math.max(0,Math.min(238,y+(P[o+e]*g-y)*1.45))}
      x.putImageData(I,0,0)}else{x.fillStyle='#a9a294';x.fillRect(0,0,T,T)}
    if(d.poly){x.strokeStyle='#ffd83a';x.lineWidth=.42*k;x.lineJoin='round';trace(x);x.stroke()}
    const I=x.getImageData(0,0,T,T);for(let i=3;i<I.data.length;i+=4)I.data[i]=M[i];return I;
  }
  /* Trois points par mètre. Là où la hauteur saute, le bord suit la courbe lissée au lieu de l'escalier des pixels */
  const S=3,NF=N*S;
  function affine(h){
    const lo=new Float32Array(N*N),hi=new Float32Array(N*N),sa=new Float32Array(N*N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=[];let a=1e9,b=-1e9,m=0;for(let j=Math.max(0,y-1);j<=Math.min(N-1,y+1);j++)for(let i=Math.max(0,x-1);i<=Math.min(N-1,x+1);i++){const z=h[j*N+i];v.push(z);a=Math.min(a,z);b=Math.max(b,z);if(i<Math.min(N-1,x+1))m=Math.max(m,Math.abs(z-h[j*N+i+1]));if(j<Math.min(N-1,y+1))m=Math.max(m,Math.abs(z-h[j*N+N+i]))}
      const c=(a+b)/2,moy=l=>l.reduce((p,q)=>p+q,0)/l.length,k=y*N+x;if(b-a<.1)lo[k]=hi[k]=h[k];else{lo[k]=moy(v.filter(z=>z<c));hi[k]=moy(v.filter(z=>z>=c))}sa[k]=m}
    const K=[.06,.24,.4,.24,.06];let b=h;for(const ax of[1,N]){const c=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const q=ax===1?x:y;let t=0;for(let e=-2;e<=2;e++)t+=K[e+2]*b[y*N+x+(Math.max(0,Math.min(N-1,q+e))-q)*ax];c[y*N+x]=t}b=c}
    const o=new Float32Array(NF*NF);for(let j=0;j<NF;j++)for(let i=0;i<NF;i++){const x=Math.max(0,Math.min(N-1.001,(i+.5)/S-.5)),y=Math.max(0,Math.min(N-1.001,(j+.5)/S-.5)),a=x|0,c=y|0,u=x-a,v=y-c,k=c*N+a,L=q=>(q[k]*(1-u)+q[k+1]*u)*(1-v)+(q[k+N]*(1-u)+q[k+N+1]*u)*v,l=L(lo),g=L(hi),s=g-l,n=L(h),w=Math.max(0,Math.min(1,(L(sa)-1.7)/.8));
      if(!w||s<.3){o[j*NF+i]=n;continue}const t=Math.max(0,Math.min(1,((L(b)-l)/s-.5)*3.2+.5));o[j*NF+i]=n*(1-w)+(l+s*t)*w}
    /* Médiane sur 3 × 3 : retire les pointes isolées sans arrondir les murs */
    const f=o.slice(),q=new Float32Array(9);for(let j=1;j<NF-1;j++)for(let i=1;i<NF-1;i++){let n=0;for(let y=-1;y<2;y++)for(let x=-1;x<2;x++){const z=o[(j+y)*NF+i+x];let k=n++;while(k&&q[k-1]>z){q[k]=q[k-1];k--}q[k]=z}f[j*NF+i]=q[4]}
    return f;
  }
  const mul=(a,b)=>{const r=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)r[j*4+i]+=a[k*4+i]*b[j*4+k];return r};
  /* Dessine dans le canvas, rend de quoi changer le soleil et tout arrêter */
  async function ouvre(cv,d,fond){
    const gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});if(!gl)throw Error('webgl');
    const im=new Image;im.crossOrigin='anonymous';const [X,Y]=d.l72;im.src=W+`OMWRGBMRVL/wms?service=WMS&version=1.3.0&request=GetMap&layers=Ortho&styles=&crs=EPSG:31370&bbox=${X-D},${Y-D},${X+D},${Y+D}&width=1280&height=1280&format=image/jpeg`;
    const photo=await Promise.race([im.decode().then(()=>im),new Promise(r=>setTimeout(r,12000))]).catch(()=>null);
    const pr=gl.createProgram();for(const [t,s] of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o)||'shader');gl.attachShader(pr,o)}gl.linkProgram(pr);gl.useProgram(pr);const U=n=>gl.getUniformLocation(pr,n);
    const {h}=d,hf=affine(h),Q=NF,V=new Float32Array(Q*Q*3);for(let j=0;j<Q;j++)for(let i=0;i<Q;i++){const o=(j*Q+i)*3;V[o]=-D+(i+.5)/S;V[o+1]=D-(j+.5)/S;V[o+2]=hf[j*Q+i]}
    /* Rien au-delà du cercle visible */
    const F=new Uint32Array((Q-1)*(Q-1)*6);let n=0;for(let j=0;j<Q-1;j++)for(let i=0;i<Q-1;i++){const a=j*Q+i,b=a+1,c=a+Q,e=c+1;if(Math.hypot(V[a*3],V[a*3+1])>79)continue;Math.abs(V[a*3+2]-V[e*3+2])<Math.abs(V[b*3+2]-V[c*3+2])?F.set([a,c,e,a,e,b],n):F.set([a,c,b,b,c,e],n);n+=6}
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW);const l=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,F,gl.STATIC_DRAW);
    const tex=(u,f)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());f();for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)};
    tex(0,()=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,NF,NF,0,gl.RED,gl.FLOAT,hf);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)});
    tex(1,()=>{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,peau(d,photo));gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)});
    gl.uniform1i(U('H'),0);gl.uniform1i(U('C'),1);gl.uniform1f(U('mx'),d.max+.2);gl.enable(gl.DEPTH_TEST);
    /* Caméra : vise le milieu de la parcelle, arrive du côté du jardin */
    let cx=0,cy=0;if(d.poly){const [a,b]=[0,1].map(k=>d.poly.map(p=>p[k]));cx=(Math.min(...a)+Math.max(...a))/2;cy=(Math.min(...b)+Math.max(...b))/2}
    cx=Math.max(-25,Math.min(25,cx));cy=Math.max(-25,Math.min(25,cy));const base=[cx,cy,h[Math.round(D-cy)*N+Math.round(cx+D)]*.4+d.sol[Math.round(D-cy)*N+Math.round(cx+D)]*.6];
    let jx=0,jy=0;for(const k of d.jardin){jx+=k%N-D+.5;jy+=D-(k/N|0)-.5}if(d.jardin.length){jx/=d.jardin.length;jy/=d.jardin.length}
    let cible=[...base],az=d.jardin.length>12&&Math.hypot(jx-cx,jy-cy)>1.5?Math.atan2(jx-cx,jy-cy):Math.PI,el=.78,dist=62,s=[0,0,1],vu=false,fin=false;const depart=[az,el,dist];
    const mat=()=>{const f=1/Math.tan(.36),A=cv.width/cv.height,n=1,z=400,q=A<1?f*Math.max(A,.62):f,P=new Float32Array([q/A,0,0,0,0,q,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0]),
      o=[Math.sin(az)*Math.cos(el),Math.cos(az)*Math.cos(el),Math.sin(el)],r=[-Math.cos(az),Math.sin(az),0],u=[o[1]*r[2]-o[2]*r[1],o[2]*r[0]-o[0]*r[2],o[0]*r[1]-o[1]*r[0]],e=cible.map((v,i)=>v+o[i]*dist),t=w=>-(w[0]*e[0]+w[1]*e[1]+w[2]*e[2]);
      return mul(P,new Float32Array([r[0],u[0],o[0],0,r[1],u[1],o[1],0,r[2],u[2],o[2],0,t(r),t(u),t(o),1]))};
    let sur=()=>{},vite=false,net=0;
    const peint=()=>{vu=false;if(fin)return;const k=Math.min(devicePixelRatio||1,vite?1.2:2),w=Math.round(cv.clientWidth*k),q=Math.round(cv.clientHeight*k);if(!w)return;if(cv.width!==w||cv.height!==q){cv.width=w;cv.height=q}gl.viewport(0,0,w,q);const c=fond(s);gl.clearColor(...c,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform3f(U('fond'),...c);gl.uniform3f(U('s'),...s);gl.uniformMatrix4fv(U('m'),false,mat());gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,0);sur(az)};
    /* Moins de points pendant le mouvement, l'image nette juste après */
    const demande=()=>{vite=true;clearTimeout(net);net=setTimeout(()=>{vite=false;if(!vu&&!fin){vu=true;requestAnimationFrame(peint)}},160);if(!vu&&!fin){vu=true;requestAnimationFrame(peint)}};
    /* Un doigt tourne, deux doigts zooment et déplacent */
    const doigts=new Map;let ec=0,mi;const milieu=()=>{const [a,b]=[...doigts.values()];return[(a[0]+b[0])/2,(a[1]+b[1])/2]},zoom=f=>{dist=Math.max(14,Math.min(130,dist*f))},glisse2=(dx,dy)=>{const k=dist*.72/cv.clientHeight,r=[-Math.cos(az),Math.sin(az)],a=[Math.sin(az),Math.cos(az)];cible=[Math.max(-45,Math.min(45,cible[0]-r[0]*dx*k-a[0]*dy*k)),Math.max(-45,Math.min(45,cible[1]-r[1]*dx*k-a[1]*dy*k)),cible[2]]};
    cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);doigts.set(e.pointerId,[e.clientX,e.clientY]);if(doigts.size===2){const [a,b]=[...doigts.values()];ec=Math.hypot(a[0]-b[0],a[1]-b[1]);mi=milieu()}};
    cv.onpointermove=e=>{const p=doigts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];doigts.set(e.pointerId,[e.clientX,e.clientY]);if(doigts.size===1){if(e.shiftKey)glisse2(dx,dy);else{az+=dx*.008;el=Math.max(.12,Math.min(1.55,el+dy*.006))}}else if(doigts.size===2){const [a,b]=[...doigts.values()],n=Math.hypot(a[0]-b[0],a[1]-b[1]),q=milieu();if(ec)zoom(ec/n);ec=n;glisse2(q[0]-mi[0],q[1]-mi[1]);mi=q}demande()};
    cv.onpointerup=cv.onpointercancel=e=>{doigts.delete(e.pointerId);ec=0};cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001));demande()};
    cv.onkeydown=e=>{const k={ArrowLeft:()=>az+=.12,ArrowRight:()=>az-=.12,ArrowUp:()=>el=Math.min(1.55,el+.08),ArrowDown:()=>el=Math.max(.12,el-.08),'+':()=>zoom(.88),'-':()=>zoom(1.14)}[e.key];if(k){e.preventDefault();k();demande()}};
    const ro=new ResizeObserver(demande);ro.observe(cv);
    return{photo:!!photo,soleil(v){s=v;demande()},nord(){az=Math.PI;demande()},face(){[az,el,dist]=depart;cible=[...base];demande()},dessus(){el=1.55;demande()},zoom(f){zoom(f);demande()},boussole(f){sur=f;f(az)},ferme(){fin=true;clearTimeout(net);ro.disconnect();gl.getExtension('WEBGL_lose_context')?.loseContext()}};
  }
  return{donnees,soleil,part,bilan,ouvre};
})();
