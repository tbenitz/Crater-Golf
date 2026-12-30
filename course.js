// The metre grid is shared by the renderer, physics and course editor.
// Grid +X points right, rows increase downrange (-Z). Heights interpolate
// on the same diagonal as the two triangles emitted for each cell.
import * as T from './vendor/three.js';
import { RGBELoader } from './vendor/RGBELoader.js';

export const themes = ['Rocky Mountain Golf','Forest Championship','Desert Classic','Ocean Links','Tropical Paradise','Alpine Invitational','Frozen Fairways','Volcanic Classic','Highland Links','Canyon Golf','Skyline Golf','Lunar Championship'];
const {abs,sin,cos,max,min,floor,round,sqrt,PI}=Math;
const clamp=(a,b=0,c=1)=>max(b,min(a,c)), mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function random(seed){
  let s=1759;
  for(let c of String(seed))s=Math.imul(16777619,s^c.charCodeAt(0));
  return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
const names=['rough','fairway','green','sand','water','ice','mud','snow','rock','concrete','spring','bridge','soil','clay','gravel'];
const [ROUGH,FAIR,GREEN,SAND,WATER,ICE,MUD,SNOW,ROCK,CART,SPRING,BRIDGE,SOIL,CLAY,GRAVEL]=names.map((_,i)=>i);
const CHUNK=64;
const palette=[
  [0x426130,0x658f3f,0x88b85a,0x465b43], [0x28582c,0x579547,0x91ba5b,0x3b6235],
  [0xb58c53,0x7ba249,0x98c35e,0xb46d46], [0x65773a,0x76a449,0xa2be61,0x777346],
  [0x346328,0x57953d,0x8dbf4c,0x416b37], [0x396641,0x6b9c49,0x95bc60,0x446359],
  [0xd9e5e7,0x7aa298,0x93bf9e,0x9eb3c2], [0x483f38,0x68853f,0x96b857,0x3f3734],
  [0x8b803c,0x849e48,0xb3be6a,0x786336], [0xc48648,0x718f3e,0x9cac58,0xa35331],
  [0x336038,0x558a3e,0x8cb449,0x384d42], [0x979593,0x6f8283,0x86ada0,0x6c6766]
].map(row=>row.map(v=>new T.Color(v)));

export function createCourse(scene,{seed='Aspen',theme=0,mode='classic',quality=1,weather='Sunny'}={}){
  const rand=random(seed+'~'+theme), mini=mode==='mini',trick=mode==='trick',showcase=String(seed).endsWith('-4');
  const ocean=[3,4,7].includes(theme),frozen=theme===6,lunar=theme===11,arid=[2,9].includes(theme),steep=[0,5,9].includes(theme);
  const par=mini?3:trick?3:showcase?4:[3,4,4,4,5][floor(rand()*5)];
  const length=round(mini?29+25*rand():trick?75+60*rand():showcase?290+60*rand():par===3?133+66*rand():par===4?274+117*rand():410+90*rand());
  const dir=rand()<.5?1:-1,side=theme===4?1:rand()<.5?1:-1, phase=rand()*6.28;
  const dog=dir*(mini?2+rand()*4:trick?5:par===3?7+rand()*6:rand()<.22?4:14+rand()*(showcase?11:19)), stagger=rand()-.5;
  const baseWidth=mini?3.5:trick?8:theme===1?11+rand()*3:14+rand()*8;
  function center(z){
    let p=clamp(-z/length),s=sin(PI*p);
    return dog*s*s*(1+stagger*sin(2*PI*p))+.14*dog*sin(4*PI*p)*s;
  }
  function width(z){
    let p=clamp(-z/length);
    return baseWidth*(1+.18*sin(z*(mini?.29:.057)+phase)+.09*cos(z*.12))*(mini?1:mix(.39,1,smooth(6,42,-z))*mix(1,.65,smooth(.77,1,p)));
  }
  function path(z){
    let x=center(z)-side*(mini?10:33+4*sin(z*.044+phase)+3*sin(z*.089));
    if(crossings.length)x=mix(x,spanX,smooth(48,9,abs(z-streamZ)));
    return x;
  }
  function inside(x,z){return abs(x)<(mini?31:94)&&z<(mini?18:36)&&z> -length-(mini?18:43)}
  const x0=-128,z0=76,nx=257,nz=1+CHUNK*Math.ceil((length+150)/CHUNK),size=nx*nz;
  const heights=new Float32Array(size),surfaces=new Uint8Array(size),depth=new Float32Array(size),tint=new Float32Array(size);
  const contours=new Float32Array(size*5);
  const index=(x,z)=>(z0-z)*nx+x-x0;
  function height(x,z){
    const u=clamp(x-x0,0,nx-1.00001),v=clamp(z0-z,0,nz-1.00001);
    const a=u|0,b=v|0,i=b*nx+a,f=u-a,g=v-b;
    return f+g<=1?heights[i]*(1-f-g)+heights[i+1]*f+heights[i+nx]*g:
      heights[i+nx+1]*(f+g-1)+heights[i+1]*(1-g)+heights[i+nx]*(1-f);
  }
  function surface(x,z){return names[surfaces[index(clamp(round(x),x0,-x0),clamp(round(z),z0+1-nz,z0))]]}
  const teeY=mini?1.8:showcase?10+rand()*3:trick?12+rand()*4:steep?8+rand()*9:4+rand()*5;
  const greenY=mini?1.6:3+rand()*(theme===5||theme===9?13:5),greenRadius=mini?5:trick?8:12+rand()*4;
  const island=!mini&&!showcase&&(theme===4||theme===3||rand()<.13),river=!mini&&par!==3&&(theme===4||theme===8||rand()<.58);
  const gap=!mini&&(theme===9||trick), gapD=round(length*(trick?.43:.47));
  const lakes=[],bunkers=[],crossings=[];
  const lakeZ=-round(mini?length*.52:min(length*.35,68+rand()*22));
  const lakeX=center(lakeZ)+side*(mini?10:32+rand()*6);
  if(!lunar){
    lakes.push({x:lakeX,z:lakeZ,w:mini?7:showcase?27:22+rand()*6,h:mini?8:min(63,length*.285)});
    if(!mini&&!island)lakes.push({x:center(21-length)-side*(28+rand()*8),z:24-length,w:22,h:22+rand()*10});
    if(par===5)lakes.push({x:center(-length*.63)+side*41,z:-length*.63,w:28,h:40});
  }
  const streamZ=-round(length*.54);
  const spanX=round(center(streamZ)-side*15);
  if(river&&!lunar&&!gap)crossings.push({x:spanX,z:streamZ,y:.92,length:18,heading:0});
  function addBunker(x,z,w,h){
    let angle=rand()*PI;
    bunkers.push({x,z,w,h,co:cos(angle),si:sin(angle)});
  }
  if(!mini){
    for(let i=0;i<3;i++){
      let ang=(i+.35+rand()*.25)*PI*2/3;
      addBunker(sin(ang)*(greenRadius+6),-length+cos(ang)*(greenRadius+6),4+rand()*4,6+rand()*5);
    }
    for(let j=0;j<(par-2)*2;j++){
      let z=-length*(.22+rand()*.56),sign=j%2===0?-1:1;
      addBunker(center(z)+sign*(width(z)-3+rand()*7),z,4+rand()*5,7+rand()*7);
    }
    if(showcase)addBunker(center(-56)-side*(width(-56)-2),-56,6,11);
  }else addBunker(center(-length*.34)-side*4,-length*.34,2,3);
  const basin=(x,z)=>.48*sin(.12*x+.026*z+phase)+.26*sin(.19*z-.066*x)+.26*cos(.27*x+.21*z);
  const greenSlopeX=.009*cos(phase),greenSlopeZ=.008*sin(phase);
  const variation=mini?.18:steep?1.3:.72;
  const flume=theme===4&&!mini?{x:round(lakeX+18),z:lakeZ}:null;
  for(let row=0;row<nz;row++){
    const z=z0-row,cz=center(z),widthZ=width(z),cartPath=path(z),dist=-z;
    // Only test hazards which can possibly touch this row.
    const holes=lakes.filter(p=>abs(z-p.z)<p.h*1.65),traps=bunkers.filter(p=>abs(z-p.z)<p.w+p.h+3);
    for(let col=0;col<nx;col++){
      const x=x0+col,i=row*nx+col;
      const v=basin(x,z),large=sin(.051*x+phase)*cos(.049*z)+sin(.034*z+.029*x),wobble=sin(.93*x-.72*z)*cos(.63*x+.53*z);
      const d=abs(x-cz),tee=Math.hypot(x,z*.72),cup=Math.hypot(x,z+length);
      const fairEdge=max(d-widthZ-v*(mini?.25:1.9),z-3,-z-length);
      const edge=max(0,d-widthZ,abs(z+length*.5)-length*.5-9);
      const offcourse=smooth(0,70,edge),ridge=smooth(40,112,edge);
      let y=mini?1.7:3;
      y+=variation*(.74*large+.41*sin(.08*z+phase)+.08*v)+smooth(0,18,edge)*(.85*v+1.4*large);
      y+=offcourse*(4+3*large+2*v)+ridge*((steep?18:9)+5*large+2*v+.52*wobble);
      if(theme===10)y-=ridge*20;
      let mat=fairEdge<0?FAIR:frozen?SNOW:lunar?ROCK:ROUGH;
      if((arid||theme===7||lunar)&&edge>5+v*4)mat=ROCK;
      let wet=0,shoal=100,sandEdge=100;
      for(let p of holes){
        let dx=(x-p.x)/p.w,dz=(z-p.z)/p.h;
        let bank=(sqrt(dx*dx+dz*dz)-1)*p.w+v*(mini?.5:2.4)+.22*wobble;
        if(!mini&&p.z===lakeZ)bank=max(bank,5-d);
        shoal=min(shoal,bank);
      }
      if(ocean&&!mini)shoal=min(shoal,46+6*large-side*(x-cz)+v*2);
      if(crossings.length){
        let s=streamZ+4*sin((x-spanX)*.09)+1.5*sin((x-spanX)*.14);
        shoal=min(shoal,abs(z-s)-(4.5+v));
      }
      if(island&&!lunar){
        const r=cup+v*.85;
        shoal=min(shoal,abs(r-greenRadius-12)-6.5);
      }
      shoal=max(shoal,greenRadius+(mini?3:9.5)-cup+.39*v);
      if(shoal<10){
        if(shoal<=0){wet=clamp(.08-shoal*.16);mat=frozen?ICE:WATER;y=0}
        else{
          const scale=mini?3:9;
          y=mix(.08+shoal*.23,y,smooth(0,scale,shoal));
          if(shoal<1.6)mat=frozen?SNOW:theme===4||theme===3?SAND:MUD;
          if(theme===4||theme===3)sandEdge=shoal-1.6;
        }
      }
      if(flume){
        // The spring emerges from an island headland beside the lake.
        const dx=x-flume.x,dz=z-flume.z;
        let q=Math.hypot((dx-18)*.74,dz)-14+1.4*v;
        if(q<9){
          let shelf=smooth(9,-1,q)*smooth(-11,-1,dx);
          y=mix(y,9.5+2.8*large+1.2*v+.36*wobble,shelf);
          y=mix(y,10.12+abs(v)+.22*wobble,smooth(10,5,abs(dz))*smooth(-1.6,.6,dx)*smooth(11,3,dx));
          y*=mix(1,smooth(-2,.1,dx),smooth(8,4.2,abs(dz)));
          if(y>.14){mat=shelf>.93&&dx>4?ROUGH:ROCK;wet=0}
          else if(dx<0){mat=WATER;wet=.7}
        }
      }
      if(gap&&abs(dist-gapD)<(trick?13:23)){
        const q=abs(dist-gapD+2*v+sin(x*.22)*1.2);
        const f=smooth(trick?12:20,trick?5:9,q)*smooth(4,10,abs(x-cartPath));
        y-=f*(trick?9:18+2*v);
        if(f>.05){mat=ROCK;wet=0}
      }
      if(mat!==WATER&&mat!==ICE&&y>.5){
        for(let p of traps){
          let dx=x-p.x,dz=z-p.z;
          let a=(dx*p.co-dz*p.si)/p.w,b=(dx*p.si+dz*p.co)/p.h;
          let t=sqrt(a*a+b*b)+.15*v+.08*sin(a*4+b*2);
          sandEdge=min(sandEdge,(t-1)*min(p.w,p.h));
          if(t<1.3){
            y+=(.24*smooth(1.3,1.05,t)-1.08*smooth(1.04,.55,t))*(mini?.32:1);
            if(t<1)mat=SAND;
          }
        }
        if(!mini&&abs(x-cartPath)<1.7&&abs(z+length*.5)<length*.5+25)mat=CART;
      }
      const teePlateau=max(abs(x)-4.8,abs(z)-5.2,tee-6);
      if(teePlateau<(mini?4:31)){
        const k=smooth(mini?4:31,mini?-1.8:0,teePlateau);
        y=mix(y,teeY,k);
        if(k>.06&&[WATER,ICE,MUD].includes(mat)){mat=ROUGH;wet=0}
        if(teePlateau<(mini?-1.8:0)){mat=FAIR;wet=0}
      }
      const fringe=cup-greenRadius-v*(mini?.32:1.6);
      if(fringe<(mini?3:island?5:13)){
        const gy=greenY+greenSlopeX*x+greenSlopeZ*(z+length)+.044*sin(x*.26)*sin((z+length)*.22);
        y=mix(y,gy,smooth(mini?3.5:island?6.5:13,1.52,fringe)*smooth(.05,mini?2.1:6.8,shoal));
        if(fringe<.8){mat=fringe<0?GREEN:FAIR;wet=0}
      }
      // Natural bridge across the chasm, and a level pad for the clubhouse.
      if(!mini){
        let pad=max(abs(x+32)-13,abs(z+length+21)-8);
        if(pad<8){
          y=mix(y,greenY+1.2,smooth(8,0,pad));
          if(pad<7){mat=ROUGH;wet=0}
        }
      }
      if(crossings.length){
        let dx=abs(x-spanX),dz=abs(z-streamZ);
        if(dx<7&&dz<18&&dz>=7){
          let k=smooth(7,2,dx)*smooth(18,9,dz);
          y=mix(y,.92,k);
          if(k>.12){mat=CART;wet=0}
        }
      }
      // Signed-distance masks keep narrow sand lips and mown boundaries
      // smooth even when a metre grid only spans a handful of vertices.
      if(mat===WATER||mat===ICE)y=0;
      const fairDist=min(fairEdge,teePlateau+(mini?1.8:0),fringe-.8);
      const roadDist=mini?20:max(abs(x-cartPath)-1.7,abs(z+length*.5)-length*.5-25);
      contours[5*i]=clamp(.5-max(fairDist,1.6-shoal)*.24);
      contours[5*i+1]=clamp(.5-fringe*.24);
      contours[5*i+2]=clamp(.5-sandEdge*.26);
      contours[5*i+3]=clamp(.5-shoal*.24);
      contours[5*i+4]=clamp(.5-roadDist*.29);
      heights[i]=y;surfaces[i]=mat;depth[i]=wet;tint[i]=1+.108*large+.127*v+.021*wobble;
    }
  }

  const undamaged=heights.slice(),original=surfaces.slice(),originalDepth=depth.slice();
  const root=new T.Group(),chunks=[],patches=[];
  root.name='Golf grounds'; scene.add(root);
  let edits=[],turn=0,grassDirty=true,dead=false,clock=0,reflectionDirty=true,rubbleDirty=true;
  // Edits are replayable local stamps. Rebuilding a bounding box instead of a
  // mesh per stamp also allows an ice patch to expire above an older crater.
  const timed=['ice','water','sand','mud','spring','bridge'];
  const mats={ice:ICE,water:WATER,sand:SAND,mud:MUD,spring:SPRING,bridge:BRIDGE};
  function refresh(x1,z1,x2,z2,measure=null){
    let footprint=0;
    x1=max(x0,floor(x1)); x2=min(-x0,Math.ceil(x2)); z1=max(z0-nz+1,floor(z1));z2=min(z0,Math.ceil(z2));
    for(let z=z1;z<=z2;z++){
      let i=index(x1,z),j=index(x2,z)+1;
      heights.set(undamaged.subarray(i,j),i);surfaces.set(original.subarray(i,j),i);depth.set(originalDepth.subarray(i,j),i);
    }
    for(const e of edits){
      if(e.x+e.bound<x1||e.x-e.bound>x2||e.z+e.bound<z1||e.z-e.bound>z2)continue;
      const {x:ox,z:oz,r,type,heading,strength}=e;
      const xa=max(x1,floor(ox-e.bound)),xb=min(x2,Math.ceil(ox+e.bound)),za=max(z1,floor(oz-e.bound)),zb=min(z2,Math.ceil(oz+e.bound));
      let fwd=sin(heading),negZ=cos(heading);
      for(let z=za;z<=zb;z++)for(let x=xa;x<=xb;x++){
        const dx=x-ox,dz=z-oz,i=index(x,z);
        const across=(dx*negZ+dz*fwd),along=dx*fwd-dz*negZ;
        let radius=sqrt(dx*dx+dz*dz)/r;
        if(type==='bridge')radius=max(abs(across)/2.5,abs(along)/r);
        if(type==='ramp')radius=max(abs(across)/(r*.6),abs(along)/r);
        const ragged=sin(x*2.34+z*1.7)*cos(z*1.85-x*.73);
        if(type==='crater'||type==='drill')radius*=1+ragged*.085;
        if(radius>1||(abs(x)<=1&&abs(z+length)<=1))continue;
        if(e===measure)footprint++;
        let mat=surfaces[i],h=heights[i],value=h;
        const edge=smooth(1,.7,radius),a=1-radius*radius;
        switch(type){
          case 'crater':case 'drill':{
            const depthCut=(type==='drill'?.65:.36)*r*strength;
            const excavation=depthCut*(a*a-.14*smooth(.6,.86,radius)*edge);
            value-=excavation*(1+.075*ragged);
            if(radius<.95)mat=excavation>3.6?ROCK:excavation>1.9?CLAY:radius>.79?GRAVEL:SOIL;
            break;
          }
          case 'mountain':
            value+=.48*r*strength*a*a;
            if(radius<.91)mat=radius<.48?FAIR:ROUGH;
            break;
          case 'ramp':{
            const u=(along/r+1)*.5;
            const profile=(u*u*1.8+.16*u)*smooth(1,.78,u)*smooth(.6,.35,abs(across/r));
            value=mix(h,e.level,edge)+profile*r*.34*strength;
            if(radius<.93)mat=FAIR;
            break;
          }
          case 'earth':
            value+=.85*strength*a*a*along;
            if(radius<.91)mat=along<0?SOIL:FAIR;
            break;
          case 'flatten':value=mix(h,e.level,edge);if(radius<.86)mat=original[i]===GREEN?GREEN:FAIR;break;
          case 'repair':value=mix(h,undamaged[i],edge);mat=original[i];depth[i]=originalDepth[i];break;
          case 'bridge':
            value=e.end?mix(e.level,h,smooth(.72,1,abs(along/r))):e.level;
            depth[i]=along;
            mat=BRIDGE;break;
          case 'water':case 'mud':case 'ice':case 'spring':case 'sand':
            if(type==='water')depth[i]=.12+.4*a;
            if(type==='sand')value-=.28*edge;
            mat=mats[type];break;
        }
        heights[i]=value;surfaces[i]=mat;
      }
    }
    for(const t of chunks)if(t.x<=x2+1&&t.x+CHUNK>=x1-1&&t.z>=z1-1&&t.z-CHUNK<=z2+1)t.write();
    grassDirty=reflectionDirty=rubbleDirty=true;
    return footprint;
  }
  function refreshEdit(e){return refresh(e.x-e.bound,e.z-e.bound,e.x+e.bound,e.z+e.bound,e)}
  function deform(type,x,z,heading=0,radius=8,intensity=1){
    if(type==='unbridge'){
      const b=edits.find(e=>e.type==='bridge'&&Math.hypot(x-e.x,z-e.z)<1.5);
      if(b){edits.splice(edits.indexOf(b),1);refreshEdit(b)}
      return b?b.r*10:0;
    }
    if(!Number.isFinite(x+z+heading+radius+intensity))return 0;
    const r=clamp(radius,1,60);
    const e={type,x,z,heading,r,strength:clamp(intensity,0,3),level:height(x,z),bound:Math.ceil(1.23*r+3)};
    if(type==='flatten'){
      let sum=0;
      for(let a=0;a<16;a++)sum+=height(x+.83*r*cos(a*PI/8),z+.83*r*sin(a*PI/8));
      e.level=sum/16;
    }
    if(type==='bridge')e.level=max(.25,e.level+.1);
    if(timed.includes(type))e.end=turn+4;
    edits.push(e);return refreshEdit(e);
  }
  for(const p of crossings)edits.push({type:'bridge',x:p.x,z:p.z,r:p.length/2,bound:p.length/2+4,heading:0,level:p.y,strength:1});
  for(const e of edits)refreshEdit(e);
  function nextTurn(){
    turn++;
    const expired=edits.filter(e=>e.end&&e.end<=turn);
    if(expired.length){edits=edits.filter(e=>!e.end||e.end>turn);for(const e of expired)refreshEdit(e)}
  }
  function snapshot(){return {edits:edits.map(e=>({...e})),turn}}
  function restore(state){
    if(!state||!Array.isArray(state.edits))return;
    const old=edits;
    edits=state.edits.map(e=>({...e}));turn=state.turn||0;
    const prev=new Set(old.map(e=>JSON.stringify(e))),next=new Set(edits.map(e=>JSON.stringify(e)));
    const changes=old.filter(e=>!next.has(JSON.stringify(e))).concat(edits.filter(e=>!prev.has(JSON.stringify(e))));
    if(changes.length>8)refresh(x0,z0-nz+1,-x0,z0);else for(const e of changes)refreshEdit(e);
  }

  // Surface packs contain outdoor scan detail, independent of the heightfield.
  // Their mipmaps stay resident across club and camera changes.
  const assets=[],base=new URL('./assets/terrain-',import.meta.url).href,loader=new T.TextureLoader();
  function map(name,wrap=T.RepeatWrapping){
    const t=typeof document==='undefined'?new T.Texture():loader.load(base+name+'.jpg');t.wrapS=wrap;t.wrapT=(name==='range'||name==='sky')?T.ClampToEdgeWrapping:wrap;
    t.anisotropy=quality>1?4:2;assets.push(t);return t;
  }
  const grain=map('grain'),normals=map('normal'),arm=map('arm'),peaks=map('range',T.MirroredRepeatWrapping);
  const clouds=map('sky');clouds.colorSpace=peaks.colorSpace=T.SRGBColorSpace;
  const light=typeof document==='undefined'?new T.Texture():new RGBELoader().load(base+'light.hdr',t=>{
    if(dead){t.dispose();return}
    t.mapping=T.EquirectangularReflectionMapping;scene.environment=t;skyU.skyLoaded.value=1;
  });
  assets.push(light);
  const colors=palette[theme],sandy=new T.Color(arid?0xe2bc80:0xe8ce96);
  const earthColors=[colors[0],colors[0],colors[0],colors[0],new T.Color(0x316c78),new T.Color(0x87c8d4),
    new T.Color(0x635c3e),new T.Color(0xe3eded),new T.Color(arid||theme===7||lunar?colors[3]:0x675e50),colors[0],new T.Color(0x4be19e),
    new T.Color(0xa57b55),new T.Color(0x815332),new T.Color(0xaa633e),new T.Color(0x71665a)];
  const skyU={
    mountain:{value:peaks},skySheet:{value:clouds},skyLight:{value:light},skyLoaded:{value:0},night:{value:0},cloud:{value:0},
    sunHue:{value:new T.Color()},haze:{value:0},horizon:{value:new T.Color()},dusk:{value:0},
    moon:{value:lunar?1:0},relief:{value:[1,.58,.04,0,.16,1.2,1,.24,.12,.03,.08,0][theme]},
    spinSky:{value:.5+(rand()-.5)*.24}
  };
  // Rough reflections of hills and vegetation use an auxiliary height map.
  // The ray is traced in world coordinates and falls back to the sky for
  // silhouettes, distant scenery and the low graphics preset.
  const heightsRGBA=new Uint8Array(size*4);
  const reflectionMap=new T.DataTexture(heightsRGBA,nx,nz,T.RGBAFormat);
  reflectionMap.magFilter=reflectionMap.minFilter=T.LinearFilter;
  assets.push(reflectionMap);
  let lastChecked=-1,obstacleKey=-1;
  function recordHorizon(objects=[]){
    if(quality<1||lunar)return;
    if(!reflectionDirty&&clock-lastChecked<.64)return;
    lastChecked=clock;
    let stamp=0;
    for(const o of objects)if(o.active&&o.fall==null)stamp+=o.id+1;
    if(stamp===obstacleKey&&!reflectionDirty)return;
    obstacleKey=stamp;reflectionDirty=false;
    for(let i=0;i<size;i++){
      let val=clamp(round(3*(heights[i]+20)),0,255);
      heightsRGBA[4*i]=heightsRGBA[4*i+1]=val;
      heightsRGBA[4*i+2]=0;
      heightsRGBA[4*i+3]=(surfaces[i]===WATER||surfaces[i]===ICE)?0:255;
    }
    for(const o of objects){
      if(!o.active||o.fall!=null||o.h<2||o.type==='tower')continue;
      const tree=o.type==='tree'||o.type==='bush';
      let radius=max(1,min(tree?o.crown:o.r,8));
      for(let j=-Math.ceil(radius);j<=radius;j++)for(let i=-Math.ceil(radius);i<=radius;i++){
        let x=round(o.x)+i,z=round(o.z)+j,dist=sqrt(i*i+j*j)/radius;
        if(dist>1||abs(x)>=128||z>=z0||z<=z0-nz+1)continue;
        let k=index(x,z)*4,y=clamp(round(3*(20+o.y+o.h*(1-dist*(tree?.68:.2)))),0,255);
        if(y>heightsRGBA[k+1]){
          heightsRGBA[k+1]=y;heightsRGBA[k+2]=tree?255:110;
        }
      }
    }
    reflectionMap.needsUpdate=true;
  }
  const shared={...skyU,reliefMap:{value:reflectionMap},gridSize:{value:new T.Vector2(nx,nz)},useRelief:{value:quality>0&&!lunar?1:0},grassTex:{value:grain},grassNormal:{value:normals},grassArm:{value:arm},elapsed:{value:0},
    rain:{value:0},snow:{value:0},turf:{value:colors[1]},putting:{value:colors[2]},bunker:{value:sandy},
    cascadeAt:{value:new T.Vector2(flume?flume.x-3:9999,flume?flume.z:9999)},splashAt:{value:new T.Vector3(0,0,-90)},streamAt:{value:crossings.length?streamZ:9999},mow:{value:phase*.17+.27},
    waterColor:{value:new T.Color(theme===4?0x208c85:theme===7?0x233541:0x236c72)}};
  const skyCode=`
    uniform sampler2D mountain,skySheet,skyLight;
    uniform float night,cloud,dusk,haze,moon,relief,spinSky,skyLoaded;
    uniform vec3 horizon,sunHue;
    vec3 air(vec3 ray){
      float a=atan(ray.x,-ray.z),h=ray.y;
      vec2 uv=vec2(a*0.95492966+spinSky,clamp(.14+h*2.17,.006,.99));
      vec3 ridge=texture2D(mountain,uv).rgb;
      if(moon>.5){
        float star=step(.9981,fract(sin(dot(floor(ray*490.),vec3(32.33,57.28,18.114)))*873.91));
        float planet=length(ray-normalize(vec3(.28,.235,-1.)));
        float glow=exp(-abs(planet-.086)*77.);
        return vec3(.004,.006,.012)+star*.56+vec3(.08,.15,.23)*glow
          +step(planet,.086)*mix(vec3(.05,.27,.55),vec3(.65,.8,.94),ridge.g)*smoothstep(.18,.37,ray.x);
      }
      vec3 high=mix(vec3(.06,.29,.53),vec3(.035,.14,.36),max(h,0.));
      vec3 daylight=mix(vec3(.68,.82,.92),high,smoothstep(.0,.68,h));
      vec3 sky=texture2D(skyLight,vec2(a*.15915494+.21,asin(clamp(h,-1.,1.))*.31830989+.5)).rgb;
      sky=mix(daylight,sky/(sky+vec3(.55)),.55*skyLoaded);
      if(relief>.38){
        float py=.14+h*2.17/max(relief,.5);
        vec3 peaks=texture2D(mountain,vec2(uv.x,clamp(py,.006,.99))).rgb;
        peaks=mix(vec3(.13,.21,.22),peaks,smoothstep(-.083,.03,h));
        sky=mix(sky,peaks,1.-smoothstep(.8,1.1,py));
      }
      else{
        // The cloud deck above the range is common to the coastal and
        // highland skies. No flattened mountains at the ocean horizon.
        vec3 skyBand=texture2D(skySheet,vec2(a*.15915494+.66,asin(clamp(h,0.,1.))*.63661977)).rgb;
        vec3 skyBase=mix(horizon,skyBand,smoothstep(-.025,.101,h));
        sky=mix(sky,skyBase,.88);
      }
      float gray=dot(sky,vec3(.26,.59,.15));
      sky=mix(sky,vec3(.48,.53,.59)*(.33+gray*.91),cloud);
      vec3 sun=normalize(vec3(-.49,.34-.22*dusk,-1.));
      float radius=length(sun-ray);
      sky*=sunHue;
      sky+=vec3(1.,.52,.21)*dusk*exp(-3.*max(0.,h))*(.15+.9*exp(-radius*3.));
      sky+=mix(vec3(1.,.93,.72),vec3(1.,.49,.13),dusk)*(.11*exp(-7.*radius)+2.*exp(-radius*102.))*(1.-cloud);
      sky=mix(sky,vec3(.012,.022,.065)+sky*vec3(.025,.072,.18),night);
      vec3 lowLight=relief>.38?vec3(.11,.19,.2)*sunHue*(1.-.75*night):horizon;
      return mix(mix(sky,lowLight,(1.-smoothstep(-.19,.02,h))*.76),horizon,haze);
    }`;
  const sky=new T.Mesh(new T.SphereGeometry(1300,32,16),new T.ShaderMaterial({
    uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,toneMapped:false,
    vertexShader:`varying vec3 look;void main(){look=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 look;\n`+skyCode+`
      void main(){
        vec3 ray=normalize(look);
        vec3 rgb=air(ray);
        if(night>.5){
          float stars=step(.998,fract(sin(dot(floor(ray*470.),vec3(43.59,26.313,41.59)))*1811.));
          rgb+=stars*.38*smoothstep(.23,.52,ray.y);
          float d=length(ray-normalize(vec3(-.27,.37,-1.)));
          rgb+=vec3(.53,.71,1.)*(.22*exp(-d*16.)+1.-smoothstep(.025,.026,d));
        }
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-1000;sky.frustumCulled=false;root.add(sky);

  const terrainMaterial=new T.MeshStandardMaterial({roughness:.93,metalness:0,vertexColors:true});
  terrainMaterial.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader=`
      attribute vec4 cut,water;
      varying vec4 vCut,vWater; varying vec3 worldGround;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vCut=cut; vWater=water;worldGround=position;
    `);
    shader.fragmentShader=skyCode+`
      varying vec4 vCut,vWater; varying vec3 worldGround;
      uniform sampler2D grassTex,grassNormal,grassArm,reliefMap;
      uniform vec2 gridSize,cascadeAt; uniform float useRelief;
      uniform float elapsed,mow,streamAt,rain,snow;
      uniform vec3 turf,putting,bunker,waterColor,splashAt;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 xz=worldGround.xz;
      float eyeDist=length(cameraPosition-worldGround);
      vec2 tc=xz*.43;
      vec3 coarse=texture2D(grassTex,xz*.071).rgb;
      float variation=coarse.r-.38;
      vec4 layer=smoothstep(vec4(.39),vec4(.61),vCut+vec4(variation*.2));
      float dirt=layer.w;
      vec2 coord=mix(tc,tc*.63,dirt);
      vec3 detail=texture2D(grassTex,coord).rgb;
      vec3 am=texture2D(grassArm,coord).rgb;
      vec2 bump=texture2D(grassNormal,coord).xy-.5;
      float fair=layer.x;
      float green=layer.y;
      float sand=layer.z;
      float wet=smoothstep(.414,.552,vWater.x+variation*.22);
      float ice=smoothstep(.4,.6,vWater.z);
      float bridge=smoothstep(.31,.72,vWater.w);
      float cartPath=smoothstep(.41,.59,-vWater.w);
      float distFade=1.-smoothstep(40.,170.,eyeDist);
      // Subtle alternating passes of the mowing reel on both fairway and green.
      vec2 rotated=mat2(cos(mow),sin(mow),-sin(mow),cos(mow))*xz;
      vec2 stripe=sin(rotated*(.63+green*.47));
      stripe=smoothstep(vec2(-.18),vec2(.18),stripe)-.5;
      float cutLight=1.+.195*stripe.x+.128*stripe.y;
      vec3 pitch=mix(vColor,turf*cutLight,fair);
      pitch=mix(pitch,putting*(.5+.5*cutLight),green);
      pitch=mix(pitch,bunker,sand);
      pitch=mix(pitch,vec3(.32,.30,.244),cartPath);
      vec3 macro=texture2D(grassTex,xz*.016).rgb;
      float textureLight=1.+(detail.r-.38)*2.45+variation*.75+(macro.r-.38)*.82;
      float mottled=(macro.b-.28)*1.25+variation*.92;
      pitch*=mix(vec3(1.+mottled,1.+mottled*.62,1.+mottled*.33),vec3(1.),(.61*fair+.74*green+.8*sand));
      textureLight=mix(textureLight,1.+(detail.g-.58)*1.52,sand);
      textureLight=mix(textureLight,1.+(detail.b-.28)*2.13+(coarse.b-.28)*.69,dirt);
      float grain=fract(dot(fract(worldGround.xz*vec2(354.193,638.931)),vec2(26.45,43.833)));
      pitch*=max(.32,textureLight+(.18*grain-.09)*(1.-smoothstep(.35,3.5,eyeDist)));
      pitch*=.96+.19*(am.r-.60);
      pitch*=1.-.17*rain;
      pitch*=1.-.26*(1.-abs(.5-vCut.z)*2.);
      pitch=mix(pitch,vec3(.78,.84,.87)*textureLight,snow*clamp(.9-fair*.55-green*.67-sand*.36,0.,.94));
      if(bridge>.0){
        float plank=abs(fract(vWater.y*3.6)-.5);
        float grainWood=sin(worldGround.z*105.+coarse.b*7.);
        pitch*=1.+bridge*((smoothstep(.0,.04,plank)-1.)*.54+.08*grainWood);
      }
      diffuseColor.rgb=pitch;
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(clamp(.76+.2*am.g-.22*rain,.5,1.),.19,max(wet,ice));
    `).replace('#include <normal_fragment_maps>',`
      vec2 perturbation=bump*distFade*(.39-green*.14+dirt*.19-sand*.28);
      normal=normalize(normal+mat3(viewMatrix)*vec3(perturbation.x,0.,perturbation.y));
    `).replace('#include <opaque_fragment>',`
      if(wet>.001||ice>.001){
        vec3 eye=normalize(cameraPosition-worldGround);
        float current=1.-smoothstep(6.,12.,abs(xz.y-streamAt));
        vec2 uv=xz*vec2(.073,.14);
        float waveClock=elapsed*(1.-ice);
        vec2 rollA=texture2D(grassNormal,uv+vec2(.027+.071*current,.025)*waveClock).rg-.5;
        vec2 rollB=texture2D(grassNormal,uv*.47+vec2(-.034,.021)*waveClock).rg-.5;
        float swell=sin(xz.x*.35+xz.y*.72+waveClock*.9+1.8*sin(xz.x*.21+xz.y*.14));
        vec2 lake=(rollA+rollB)*.096+vec2(
          .011*sin(xz.x*.79+xz.y*2.43+waveClock*2.2+swell),
          .014*sin(xz.y*4.2+xz.x*.27-waveClock*2.8+.62*sin(xz.x*1.8)+swell)
          +.007*sin(xz.y*6.41+xz.x*.77+waveClock*2.4));
        float radius=length(xz-splashAt.xy),age=elapsed-splashAt.z;
        if(age<3.){
          float ripple=sin(13.*(radius-age*3.))*exp(-1.7*abs(radius-3.*age))*(1.-age/3.);
          lake+=normalize(xz-splashAt.xy+vec2(.001))*ripple*.14;
        }
        lake*=1.-ice*.79;
        vec3 waterNormal=normalize(vec3(lake.x,1.,lake.y));
        vec3 reflectDir=reflect(-eye,waterNormal);
        vec3 reflection=air(reflectDir);
        if(useRelief>.5&&eyeDist<230.&&reflectDir.y>.012&&reflectDir.y<.82){
          float d=1.7;
          for(int i=0;i<18;i++){
            vec3 rayPoint=worldGround+reflectDir*d;
            vec2 cell=vec2(rayPoint.x+128.5,76.5-rayPoint.z)/gridSize;
            if(any(lessThan(cell,vec2(0.)))||any(greaterThan(cell,vec2(1.))))break;
            vec4 profile=texture2D(reliefMap,cell);
            if(profile.g*85.-20.>rayPoint.y+.1&&profile.a>.31){
              vec3 hitColor=profile.b>.52?vec3(.033,.089,.058):profile.b>.1?vec3(.15,.116,.071):vec3(.084,.148,.052);
              float strength=.74*(1.-smoothstep(65.,128.,d))*(1.-haze);
              reflection=mix(reflection,hitColor*sunHue*(1.-.7*night),strength);
              break;
            }
            d=d*1.145+1.81;
          }
        }
        vec3 refracted=refract(-eye,waterNormal,.75);
        float bed=texture2D(grassTex,xz*.24+refracted.xz*vWater.y*.43).g;
        vec3 bottom=mix(vec3(.19,.26,.15),waterColor,smoothstep(.0,.6,vWater.y))*(.39+bed);
        float fresnel=.12+.72*pow(1.-max(0.,dot(waterNormal,eye)),3.8);
        vec3 waterTint=mix(bottom*sunHue*(1.-.73*night),reflection,fresnel);
        waterTint+=.009*vec3(.33,.76,1.)*swell*(1.-ice)*(1.-night);
        float glint=pow(max(0.,dot(reflectDir,normalize(vec3(-.42,.31,-1.)))),540.);
        float waveGlow=clamp(1.-vWater.y*7.3,0.,1.)*smoothstep(.52,.78,bed);
        waterTint+=vec3(1.,.95,.79)*(1.25*glint+.1*waveGlow)*(1.-cloud)*(1.-night);
        float fallsDist=length((xz-cascadeAt)*vec2(.78,.27));
        if(fallsDist<2.7){
          float foam=texture2D(grassTex,vec2(xz.x*.28+elapsed*.37,xz.y*.29)).b;
          waterTint=mix(waterTint,vec3(.85,.95,.97)*sunHue*(1.-.74*night),clamp(1.37-fallsDist*.72+foam*.83,0.,.9));
        }
        vec3 frozenTint=vec3(.39,.69,.77)*(bed*.52+.43)*sunHue+reflection*.25;
        outgoingLight=mix(outgoingLight,mix(waterTint,frozenTint,ice),max(wet,ice)*.95);
      }
      #include <opaque_fragment>
    `);
  };

  // All levels retain a full-resolution perimeter, so neighboring patches
  // of different detail always meet without cracks or overlapping skirts.
  function gridIndices(step){
    const faces=[],n=CHUNK+1;
    for(let j=0;j<CHUNK;j+=step)for(let i=0;i<CHUNK;i+=step){
      const a=i+j*n,b=a+step,c=b+step*n,d=c-step;
      if(step===1||i*j>0&&i+step<CHUNK&&j+step<CHUNK)faces.push(a,b,d,b,c,d);
      else{
        const ctr=a+step/2*(1+n);
        const edge=(start,end,delta,split)=>{
          if(!split){faces.push(start,end,ctr);return}
          for(let x=start;x!==end;x+=delta)faces.push(x,x+delta,ctr);
        };
        edge(a,b,1,!j);
        edge(b,c,n,i+step===CHUNK);
        edge(c,d,-1,j+step===CHUNK);
        edge(d,a,-n,!i);
      }
    }
    return new T.BufferAttribute(new Uint16Array(faces),1);
  }
  const grids=[1,2,4].map(gridIndices);
  function chunk(x,z){
    const n=CHUNK+1,N=n*n,geo=new T.BufferGeometry();
    const attrs={};
    for(let [key,stride] of [['position',3],['normal',3],['color',3],['cut',4],['water',4]]){
      const array=new Float32Array(N*stride);
      geo.setAttribute(key,new T.BufferAttribute(array,stride).setUsage(T.DynamicDrawUsage));
      attrs[key]=array;
    }
    const {position:p,normal:q,color:clr,cut:m,water:w}=attrs;
    geo.setIndex(grids[0]);
    function write(){
      let lo=Infinity,hi=-Infinity;
      for(let j=0,a=0;j<n;j++)for(let i=0;i<n;i++,a++){
        const xx=x+i,zz=z-j,b=index(xx,zz),kind=surfaces[b],y=heights[b];
        let sx=(xx===x0||xx===-x0)?0:heights[b-1]-heights[b+1],sz=(zz===z0||zz===z0+1-nz)?0:heights[b+nx]-heights[b-nx];
        const inv=1/sqrt(sx*sx+4+sz*sz);
        lo=min(lo,y);hi=max(hi,y);
        p[a*3]=xx;p[a*3+1]=y;p[a*3+2]=zz;
        q[a*3]=sx*inv;q[a*3+1]=2*inv;q[a*3+2]=sz*inv;
        const col=earthColors[kind],ao=clamp(1-.18*((heights[b-1]||y)+(heights[b+1]||y)-2*y),.62,1.07);
        const value=tint[b]*ao;
        clr[a*3]=col.r*value;clr[a*3+1]=col.g*value;clr[a*3+2]=col.b*value;
        const natural=kind===original[b]&&depth[b]>=0,meadow=kind<=SAND||kind===CART||kind===SNOW||kind===MUD;
        m[a*4]=natural&&meadow?contours[5*b]:+(kind===FAIR);
        m[a*4+1]=natural&&meadow?contours[5*b+1]:+(kind===GREEN);
        m[a*4+2]=natural&&meadow?contours[5*b+2]:+(kind===SAND);
        m[a*4+3]=+(kind===MUD||kind===ROCK||kind>=SOIL);
        const coast=natural&&(kind===MUD||kind===WATER||kind===ICE||kind===SAND||kind===SNOW);
        w[a*4]=coast&&!frozen?contours[5*b+3]:+(kind===WATER);
        w[a*4+1]=kind===BRIDGE?depth[b]:max(0,depth[b]);w[a*4+2]=coast&&frozen?contours[5*b+3]:+(kind===ICE);
        w[a*4+3]=natural&&meadow?-contours[5*b+4]:kind===BRIDGE?1:kind===CART?-1:0;
      }
      for(let v of Object.values(geo.attributes))v.needsUpdate=true;
      geo.boundingSphere=new T.Sphere(new T.Vector3(x+CHUNK/2,(lo+hi)*.5,z-CHUNK/2),sqrt(CHUNK*CHUNK*.5+(hi-lo)**2*.25)+.1);
    }
    write();
    let mesh=new T.Mesh(geo,terrainMaterial);mesh.receiveShadow=true;mesh.name='Ground patch';
    root.add(mesh);chunks.push({x,z,write,geo});
  }
  for(let row=0;row<nz-1;row+=CHUNK)for(let col=0;col<nx-1;col+=CHUNK)chunk(x0+col,z0-row);

  // Fill the horizon beyond the playable high resolution tiles, matching their
  // outside vertices exactly. Ocean courses carry the sea out to the skyline.
  function horizonMesh(){
    const ring=[];
    for(let x=x0;x<-x0;x++)ring.push([x,z0]);
    for(let z=z0;z>z0-nz+1;z--)ring.push([-x0,z]);
    for(let x=-x0;x>x0;x--)ring.push([x,z0-nz+1]);
    for(let z=z0-nz+1;z<z0;z++)ring.push([x0,z]);
    const pos=[],colors=[],waters=[],faces=[],layers=[0,13,37,80,142,250,430,660],n=ring.length;
    const hillColors=layers.map(r=>palette[theme][0].clone().lerp(palette[theme][3],smooth(0,142,r)));
    for(let j=0;j<layers.length;j++)for(let i=0;i<n;i++){
      const [x,z]=ring[i],r=layers[j],k=index(x,z),b=i+j*n,a=(i+1)%n+j*n;
      const xx=x*(1+r/128),zz=(z+length*.5)*(1+r/(length*.5+85))-length*.5;
      const sea=ocean&&surfaces[k]===WATER;
      let hill=2+sin(xx*.051+phase)*2+sin(zz*.031+phase)*2+cos(.072*xx+.029*zz);
      let y=heights[k]+(j?hill:0);
      if(theme===10)y=mix(heights[k],-20,smooth(0,80,r));
      else if(sea)y=0;
      else if(j>1)y=mix(y,8+hill*2,smooth(20,140,r))+sin(zz*.013)*7;
      const color=sea?shared.waterColor.value:hillColors[j];
      const tint=clamp(.73+hill*.082,.41,1.24);
      pos.push(xx,y,zz);colors.push(color.r*tint,color.g*tint,color.b*tint);waters.push(+sea,1,0,0);
      if(j&&i%4===0){
        const next=j*n+(i+4)%n;
        if(j===1){
          for(let d=0;d<4;d++)faces.push((i+d)%n,b,(i+d+1)%n);
          faces.push(b,next,next-n);
        }else faces.push(b-n,b,next,next,next-n,b-n);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(faces);g.computeVertexNormals();
    g.setAttribute('water',new T.Float32BufferAttribute(waters,4));
    g.setAttribute('cut',new T.BufferAttribute(new Float32Array(waters.length),4));
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,shared);
      s.vertexShader='attribute vec4 water; varying float vSea; varying vec3 vHill;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vSea=water.x; vHill=position;');
      s.fragmentShader=skyCode+'\n uniform vec3 waterColor; varying float vSea; varying vec3 vHill;\n'+s.fragmentShader
        .replace('#include <opaque_fragment>',`
          vec3 viewDirection=normalize(vHill-cameraPosition);
          if(vSea>.01){
            float fresnel=.12+.72*pow(1.-abs(viewDirection.y),3.8);
            vec3 refl=air(reflect(viewDirection,vec3(0.,1.,0.)));
            outgoingLight=mix(outgoingLight,mix(waterColor*sunHue*(1.-.73*night),refl,fresnel),vSea);
          }
          #include <opaque_fragment>`)
        .replace('#include <fog_fragment>',`
          #include <fog_fragment>
          float horizonFade=smoothstep(245.,680.,distance(cameraPosition,vHill));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(air(viewDirection),1.)).rgb,horizonFade);
        `);
    };
    const mesh=new T.Mesh(g,material);
    mesh.name='Distant hills';root.add(mesh);
  }
  horizonMesh();

  const blades=[3400,5300,8300,11500,15400][quality]||5300;
  const grassGeo=new T.InstancedBufferGeometry(),stalk=[],normal=[];
  const clump=[4,7,8,10,12][quality]||7;
  for(let j=0;j<clump;j++){
    let a=j*2.39996,b=.36*sin(a),c=.36*cos(a),w=.041+.011*cos(a*2);
    const dx=cos(a)*w,dz=sin(a)*w,h=.6+.52*abs(cos(a*1.9));
    stalk.push(b-dx,-.04,c-dz,b+dx,-.04,c+dz,b*1.74,h,c*1.74);
    normal.push(0,1,0,.1,1,.07,b,1,c);
  }
  grassGeo.setAttribute('position',new T.Float32BufferAttribute(stalk,3));
  grassGeo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  const bases=new T.InstancedBufferAttribute(new Float32Array(blades*4),4).setUsage(T.DynamicDrawUsage);
  const tints=new T.InstancedBufferAttribute(new Float32Array(blades*4),4).setUsage(T.DynamicDrawUsage);
  grassGeo.setAttribute('baseBlade',bases);grassGeo.setAttribute('tintBlade',tints);grassGeo.instanceCount=0;
  const bladesMat=new T.MeshLambertMaterial({side:T.DoubleSide,forceSinglePass:true});
  bladesMat.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=shared.elapsed;
    shader.vertexShader=`
      attribute vec4 baseBlade,tintBlade;
      uniform float elapsed;varying vec3 vTint;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position*baseBlade.w;
      float a=tintBlade.a;
      transformed.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*transformed.xz;
      transformed.x+=sin(baseBlade.x*1.18+baseBlade.z*.73+elapsed*2.)*position.y*baseBlade.w*.17;
      transformed+=baseBlade.xyz;
      vTint=tintBlade.rgb*(.71+position.y*.79);
    `);
    shader.fragmentShader='varying vec3 vTint;\n'+shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=vTint;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;');
  };
  const grass=new T.Mesh(grassGeo,bladesMat);grass.frustumCulled=false;grass.receiveShadow=true;root.add(grass);
  grass.name='Wind-blown turf';
  let grassX=999,grassZ=999;
  function plant(x,z){
    grassDirty=false;grassX=x;grassZ=z;
    let n=0;
    // Stable jittered cells prevent the blades from moving with the player.
    const R=[5,6.5,8.5,9,9][quality]||6.5,subdiv=[6,6,6,6,7][quality]||6;
    const maxRadius=round(R*subdiv);
    for(let j=-maxRadius;j<=maxRadius&&n<blades;j++)for(let i=-maxRadius;i<=maxRadius&&n<blades;i++){
      let d2=i*i+j*j;
      if(d2>maxRadius*maxRadius)continue;
      let u=i+x*subdiv,v=j+z*subdiv;
      let h=Math.imul(u,88757)^Math.imul(v,12582917);
      h=Math.imul(h^(h>>>16),0x45d9f3b);h=(h^(h>>>16))>>>0;
      const bx=(u+(h&255)/256)/subdiv,bz=(v+((h>>>8)&255)/256)/subdiv;
      if(abs(bx)>126||bz>=z0-1||bz<=z0-nz+2)continue;
      let k=index(round(bx),round(bz)),kind=surfaces[k];
      if(kind!==ROUGH&&kind!==FAIR&&kind!==GREEN)continue;
      const rough=kind===ROUGH,green=kind===GREEN,fade=1.-smooth(.74,1,d2/(maxRadius*maxRadius));
      if((lunar||arid||frozen)&&rough)continue;
      const color=rough?colors[0]:green?colors[2]:colors[1];
      const s=((h>>>16)&255)/256;
      const l=(rough?.13:green?.009:.028)*(.46+s*.89)*fade;
      const a=height(bx,bz),t=.68+s*.69;
      bases.setXYZW(n,bx,a-.001,bz,l);
      tints.setXYZW(n,color.r*t,color.g*t,color.b*t,(h>>>24)*.02454);
      n++;
    }
    grassGeo.instanceCount=n;bases.needsUpdate=tints.needsUpdate=true;
  }

  // Settled gravel on the lip complements airborne clods emitted on impact.
  // Re-seeding from the edit location keeps the same chips in instant replay.
  const limit=[155,340,525,730,850][quality]||340;
  const pebble=new T.IcosahedronGeometry(1,0),pebblePos=pebble.attributes.position;
  for(let i=0;i<pebblePos.count;i++){
    const x=pebblePos.getX(i),y=pebblePos.getY(i),z=pebblePos.getZ(i);
    const size=.91+.25*sin(4.6*x+1.7*y+7.1*z);
    pebblePos.setXYZ(i,x*size,y*size,z*size);
  }
  pebble.computeVertexNormals();
  const rubble=new T.InstancedMesh(pebble,new T.MeshLambertMaterial(),limit);
  rubble.name='Settled gravel';rubble.frustumCulled=false;rubble.receiveShadow=true;rubble.count=0;root.add(rubble);
  function scatter(){
    rubbleDirty=false;rubble.count=0;
    const p=new T.Object3D(),tint=new T.Color();
    for(let i=edits.length-1;i>=0&&rubble.count<limit;i--){
      let e=edits[i];if(e.type!=='drill'&&e.type!=='crater'&&e.type!=='earth')continue;
      const next=random(e.x+','+e.z);
      for(let j=0;j<e.r*14&&rubble.count<limit;j++){
        const a=next()*2*PI,d=e.r*(.58+next()*.39),x=e.x+d*cos(a),z=e.z+d*sin(a);
        const ground=surface(x,z);
        if(!['soil','clay','gravel'].includes(ground)||!inside(x,z))continue;
        const r=.018+next()**3*.13;
        p.position.set(x,height(x,z)-.02*r,z);
        p.scale.set(r*1.18,r*.57,r*.83);p.rotation.set(.4*next(),5*next(),.28*next());
        p.updateMatrix();rubble.setMatrixAt(rubble.count,p.matrix);
        tint.set(ground==='clay'?0x7d5038:ground==='soil'?0x72563c:0x685d50).multiplyScalar(.52+next()*.97);
        rubble.setColorAt(rubble.count++,tint);
      }
    }
    rubble.instanceMatrix.needsUpdate=true;
    if(rubble.instanceColor)rubble.instanceColor.needsUpdate=true;
    rubble.visible=!!rubble.count;
  }

  if(flume){
    const falls=new T.PlaneGeometry(7.6,10.4,20,20);
    const mat=new T.ShaderMaterial({uniforms:shared,transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`varying vec2 fuv;uniform float elapsed;void main(){
        fuv=uv;vec3 p=position;p.z=1.35*(1.-uv.y*uv.y)+.18*sin(uv.x*32.+elapsed*3.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`varying vec2 fuv;uniform sampler2D grassTex;uniform float elapsed;uniform vec3 sunHue;
        void main(){float streak=texture2D(grassTex,vec2(fuv.x*1.3,fuv.y*.21+elapsed*.21)).b;
          float edge=smoothstep(.0,.18,min(fuv.x,1.-fuv.x));
          gl_FragColor=vec4(mix(vec3(.26,.62,.69),vec3(.88,.95,1.),clamp(streak*2.7,0.,1.))*sunHue,edge*clamp(.24+streak*1.8,0.,1.));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const waterfall=new T.Mesh(falls,mat);waterfall.position.set(flume.x-1.3,4.98,flume.z);waterfall.rotation.y=-PI/2;
    waterfall.name='Cascade';root.add(waterfall);
  }

  function setWeather(name){
    weather=name;
    let raining=['Rain','Heavy rain','Thunderstorm'].includes(name),storm=name==='Thunderstorm',night=name==='Moonlight',dusk=name==='Sunrise'||name==='Sunset';
    const mist=name==='Fog',blizzard=name==='Blizzard',snowing=blizzard||name==='Snow',cloudy=name==='Overcast'||raining||mist||snowing;
    const haze=mist?.89:blizzard?.94:raining?.38:cloudy?.27:.04;
    const density=mist?.011:blizzard?.016:storm?.007:raining?.0046:snowing?.004:night?.0028:lunar?.00046:.00178;
    scene.fog=new T.FogExp2(lunar?0x313346:night?0x29395a:dusk?0xf5b899:storm?0x8897a3:cloudy?0xbccdda:0xbcd7ec,density);
    scene.environmentIntensity=lunar?.035:night?.06:storm?.16:.26;
    skyU.horizon.value.copy(scene.fog.color);
    skyU.haze.value=haze;skyU.night.value=+night;skyU.cloud.value=cloudy?.89:0;skyU.dusk.value=+dusk;
    skyU.sunHue.value.set(name==='Sunrise'?0xffceb3:dusk?0xffab7b:storm?0xb0bbc8:cloudy?0xe1e6f1:0xffffff);
    shared.rain.value=raining?.92:0;shared.snow.value=snowing?.95:0;
    const old=patches.splice(0);
    if(raining&&!lunar&&!mini){
      const rain=random(String(seed)+'rain');
      for(let i=0;i<(name==='Rain'?4:12);i++){
        const z=-round(length*(.19+.64*rain())),x=round(center(z)+(rain()<.5?1:-1)*(width(z)+2+rain()*8));
        if(original[index(x,z)]===ROUGH)patches.push({x,z,r:1+2*rain(),bound:4});
      }
    }
    for(const p of old){
      for(let z=p.z-4;z<=p.z+4;z++)for(let x=p.x-4;x<=p.x+4;x++){
        const i=index(x,z);if(originalDepth[i]<0){original[i]=ROUGH;originalDepth[i]=0}
      }
      refreshEdit(p);
    }
    for(const p of patches){
      for(let z=p.z-4;z<=p.z+4;z++)for(let x=p.x-4;x<=p.x+4;x++){
        const i=index(x,z);if(original[i]===ROUGH&&(x-p.x)**2+(z-p.z)**2<p.r**2){original[i]=WATER;originalDepth[i]=-.1}
      }
      refreshEdit(p);
    }
  }
  setWeather(weather);
  function tick(dt,camera,ballPosition,objects){
    recordHorizon(objects);
    if(rubbleDirty)scatter();
    clock+=dt;shared.elapsed.value=clock;
    sky.position.copy(camera.position);
    const focus=ballPosition||camera.position;
    const nearRadius=[22,42,80,145,2000][quality]||42;
    for(const t of chunks){
      const dx=max(0,abs(camera.position.x-t.x-32)-32),dz=max(0,abs(camera.position.z-t.z+32)-32);
      const d2=dx*dx+dz*dz;
      const nearBall=abs(focus.x-t.x-32)<38&&abs(focus.z-t.z+32)<38;
      const detail=nearBall||d2<nearRadius*nearRadius?0:d2<(nearRadius*3.8)**2||t.x>=-64&&t.x<=0?1:2;
      if(t.geo.index!==grids[detail])t.geo.setIndex(grids[detail]);
    }
    const near=abs(camera.position.y-height(camera.position.x,camera.position.z))<13;
    grass.visible=near;
    if(!near)return;
    const useBall=Math.hypot(camera.position.x-focus.x,camera.position.z-focus.z)<9;
    const x=round(useBall?focus.x:camera.position.x),z=round(useBall?focus.z:camera.position.z);
    if(grassDirty||abs(x-grassX)>1||abs(z-grassZ)>1)plant(x,z);
  }
  function splash(x,z){shared.splashAt.value.set(x,z,clock)}
  function dispose(){
    dead=true;root.removeFromParent();rubble.dispose();
    const garbage=new Set(assets);
    root.traverse(node=>{if(node.geometry)garbage.add(node.geometry);if(node.material)garbage.add(node.material)});
    for(const item of garbage)item.dispose();
    if(scene.environment===light)scene.environment=null;
  }
  return {length,par,theme,seed,greenRadius,crossings,height,surface,center,width,path,inside,deform,tick,setWeather,dispose,snapshot,restore,nextTurn,splash};
}
