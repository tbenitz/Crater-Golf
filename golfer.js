// Original character meshes. Coordinates are in metres, with local −Z towards the hole.
import * as T from './vendor/three.js';

const roster = [
 // name, polo, slacks, cap, skin, hair, height, build, cut, hand, swing, power, control
 ['Miles Reed', '1768ce','223348','fcfcf6','bf8057','302522',1.84,1.03,0,'R','Balanced',1,1],
 ['Lena Kim', 'f26553','f5f3e8','112138','d69f79','201820',1.68,.91,1,'R','Tempo',.97,1.07],
 ['Andre Cole', '143a56','e8ddc2','143a56','744332','181515',1.92,1.1,0,'R','Power',1.06,.94],
 ['Hana Ortiz', 'edd6ad','23364c','213448','ac6744','4d332c',1.76,.97,1,'L','Sweep',1.01,.99],
 ['Theo Brooks','ee6044','efe5d5','1c3041','d69a74','72412b',1.81,1.1,0,'L','Draw',1.04,.96],
 ['Dara Bell','618dcc','1c2943','f8f9ee','754531','211617',1.79,.99,1,'R','Balanced',1,1.01],
 ['Harper Vale','98588b','faf8e9','faf8e9','e5ae8c','bd7a47',1.7,.95,1,'R','Tempo',.96,1.09],
 ['Gus Hale', '506546','d0c2ab','ebe0cc','c5825c','bcb5a7',1.76,1.16,0,'R','Chip',.98,1.06],
 ['Ravi Ray','ffc04e','222c42','192738','934d32','251818',1.82,.96,0,'R','Sweep',1.02,.98],
 ['Jade Ellis','f3f6ed','0b6760','0b6760','c88760','33231f',1.73,1.05,1,'L','Tempo',.98,1.06],
 ['Felix Ward','8d3551','b5bdca','f5ede5','dd9972','aa522b',1.88,1.06,0,'R','Draw',1.03,.97],
 ['Emi Park','23a89e','f1eedc','f1eedc','d39b79','252128',1.63,.9,1,'R','Chip',.95,1.1],
 ['Levi Frost','5a86b2','eee8d6','243654','986245','2e2623',1.85,1.15,0,'L','Power',1.07,.92],
 ['Isla Lark','cab6de','28314a','2a3754','ebbb99','d5a15b',1.78,.96,1,'R','Sweep',1.02,1],
 ['Jules King','f6f1df','1d3140','1d3140','754332','1c1615',1.86,1.04,0,'R','Balanced',1.01,1],
 ['Nora Voss','d14743','ece7d6','f3f1ed','b97650','412920',1.73,1.03,1,'R','Draw',1.04,.96]
];
export const golfers = roster.map(([name,shirt,,,,,height,,,,style,power,control],i)=>({
 name, color:'#'+shirt, hand:roster[i][9], height, style, power, control
}));
const {PI, sin, cos, sqrt, max, min, abs}=Math, TAU=PI*2;
const clamp=(v,a=0,b=1)=>min(b,max(a,v));
const lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(v,a=0,b=1)=>{v=clamp((v-a)/(b-a)); return v*v*(3-2*v)};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const C=hex=>new T.Color('#'+hex);
const X=V(1,0,0), Y=V(0,1,0), Z=V(0,0,1);
const rot=(yaw=0,pitch=0,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YZX'));
const rotate=(q,x,y,z)=>V(x,y,z).applyQuaternion(q);
function frame(up,front){
 const right=front.clone().cross(up).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(up.clone().cross(right),up,right));
}

// Each rig is batched into a single smooth-skinned mesh, including accessories.
// Local coordinates for the two sides are independent. Joints blend in bind space.
function tailor(){
 const pos=[],col=[],idx=[],ids=[],weights=[],bones=[],uv=[];
 function bone(name,x=0,y=0,z=0){
   const b=new T.Bone(); b.name=name; b.position.set(x,y,z); b.slot=bones.length; bones.push(b); return b;
 }
 function vert(p,c,k,b){
   pos.push(...p.toArray()); col.push(c.r*k,c.g*k,c.b*k);
   if(b) uv.push((p.x*.81+p.z)*4,p.y*4);
   if(typeof b==='function') b=b(p);
   if(Array.isArray(b)){ const [a,d,t]=b; ids.push(a.slot,d.slot,0,0); weights.push(1-t,t,0,0) }
   else if(b){ids.push(b.slot,0,0,0); weights.push(1,0,0,0)}
 }
 function patch(b,c,m,n,fn,wrap=false,flip=false){
   const offset=pos.length/3, width=wrap?n:n+1;
   for(let i=0;i<=m;i++){
     for(let j=0;j<width;j++){
       const [p,k=1]=fn(i/m,j/n,i,j); vert(p,c,k,b);
       if(i&&j<n){
         const a=offset+(i-1)*width+j,d=offset+(i-1)*width+(j+1)%width;
         if(flip) idx.push(a,d,a+width,d,d+width,a+width);
         else idx.push(a,a+width,d,d,a+width,d+width);
       }
     }
   }
 }
 // [height, front radius, lateral radius, front offset, lateral offset, diffuse]
 function loft(b,c,rings,n=16,deform=null){
   if(rings[0][0]>rings.at(-1)[0]) rings=rings.slice().reverse();
   patch(b,c,rings.length-1,n,(t,a,i)=>{
     const [y,rx,rz=rx,x=0,z=0,k=1]=rings[i]; const A=a*TAU;
     const p=V(x+rx*cos(A),y,z+rz*sin(A));
     const f=deform?deform(p,A,i,t):1; return [p,k*(f??1)];
   },true);
 }
 function oval(b,c,x,y,z,rx,ry,rz,segments=10,rows=6,roll=0,pitch=0,yaw=0) {
   const q=rot(yaw,pitch,roll), o=V(x,y,z);
   patch(b,c,rows,segments,(t,a)=>{
     const r=max(.001,sin(t*PI)),A=a*TAU;
     return [V(rx*r*cos(A),-ry*cos(t*PI),rz*r*sin(A)).applyQuaternion(q).add(o),.82+.18*t]
   },true)
 }
 function thread(b,c,points,r=.002,n=5){
   let side;
   const bases=points.map((p,i)=>{
     const d=points[min(i+1,points.length-1)].clone().sub(points[max(0,i-1)]).normalize();
     const v=(side || (abs(d.y)>.85?X:Y)).clone().cross(d).normalize();
     side=d.clone().cross(v); return [p,side,v];
   });
   patch(b,c,bases.length-1,n,(t,a,i)=>{
     const [p,u,v]=bases[i],k=typeof r==='number'?r:r[i];
     return [p.clone().addScaledVector(u,k*cos(a*TAU)).addScaledVector(v,k*sin(a*TAU))];
   },true)
 }
 function finish(material){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
   geo.setIndex(idx); geo.computeVertexNormals();
   if(!bones.length) return new T.Mesh(geo,material);
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
   geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
   const mesh=new T.SkinnedMesh(geo,material);
   mesh.add(...bones); mesh.updateMatrixWorld(true);
   mesh.bind(new T.Skeleton(bones)); mesh.frustumCulled=false;
   return mesh;
 }
 return {bone,loft,oval,thread,patch,finish};
}
const graphite=C('162134'), steel=C('c6d0da'), white=C('fffcf6'), rubber=C('1d2128'), gold=C('dfab59');
const tint=(c,v)=>c.clone().multiplyScalar(v);
const arc=(n,f)=>Array.from({length:n+1},(_,j)=>f(j/n));
const thigh=.452, shin=.442, humerus=.315, forearm=.288, ankle=.088;
function athlete(index,kit){
 const [,shirtHex,pantsHex,capHex,skinHex,hairHex,,build,cut]=roster[index];
 const shirt=C(kit?.[0]||shirtHex),pants=C(kit?.[1]||pantsHex),skin=C(skinHex),hair=C(hairHex),cap=C(kit?.[2]||capHex);
 const trim=shirt.g>.69?graphite:white, accent=cap.g>.67?shirt:white, seam=tint(shirt,.64);
 const {bone,loft,oval,thread,patch,finish}=tailor();
 const hips=bone('Pelvis'),chest=bone('Thorax',0,.205),head=bone('Head'),neck=bone('Neck');
 const waist=p=>[hips,chest,smooth(p.y,.055,.33)];
 const wide=build*(cut ? .935:1), trimWaist=wide*(cut ? .89:1), hip=build*(cut?1.08:1);
 const shorts=[1,3,5,8,11,12,15].includes(index);
 const trousers=tint(pants,.82);
 const line=(b,c,list,r,n)=>thread(b,c,list.map(a=>V(...a)),r,n);
 // Tailored seat, canvas waistband, woven polo, ribbing and rolling cloth creases.
 const folds=(p,a,i,t)=>{
   const f=max(0,1-abs(t-.3)*2.8),u=sin(a*5+t*15)*sin(a*2-t*6),k=f*u;
   p.x+=.008*k;p.y+=.009*f*sin(a*3+t*12); p.z+=.004*f*sin(a*6);
   return 1+.085*k;
 };
 loft(waist,shirt,[
  [.085,.098,.13], [.137,.115,.148*trimWaist,0,0,.7],[.15,.133,.162*trimWaist,-.006,0,.9],
  [.167,.138,.172*trimWaist,-.008],[.19,.13,.167*trimWaist,-.003,0,.87],
  [.214,.129,.165*trimWaist],[.233,.119,.158*trimWaist,0,0,.9],
  [.255,.124,.164*trimWaist],[.29,.125,.176*wide],[.34,.135,.19*wide,.009],
  [.383,cut ? .146:.133,.196*wide,cut ? .024:.012],[.42,.128,.203*wide,.009],
  [.457,.11,.211*wide,.003],[.492,.089,.181*wide,-.002],
  [.515,.079,.145*wide,-.005],[.534,.064,.08,0,0,.68],[.538,.026,.035]
 ],28,folds);
 const belt=pants.g<.28?rubber:C('543829');
 loft(hips,belt,[[.085,.09,.126*hip],[.089,.127,.173*hip],[.129,.12,.159*trimWaist],[.133,.104,.142*trimWaist]],22);
 for(const a of [.5,1.23,2.23,3.14,4.05,5.05,5.78]){
   thread(hips,pants,[V(.124*cos(a),.082,.171*hip*sin(a)),V(.122*cos(a),.106,.165*hip*sin(a)),V(.119*cos(a),.135,.156*trimWaist*sin(a))],.009,6)
 }
 oval(hips,steel,.119,.11,0,.009,.019,.031,10,6);
 oval(hips,graphite,.127,.11,0,.003,.012,.021,8,4);
 // Collar, placket, buttons, bird emblem on left chest.
 loft(chest,seam,[[.493,.079,.098],[.519,.089,.097],[.548,.078,.083],[.551,.069,.072]],20,(p,a)=>{p.y-=max(0,cos(a))**6*.044});
 loft(chest,shirt,[[.506,.111,.109],[.514,.11,.104],[.545,.084,.085],[.55,.081,.083]],22,(p,a)=>{
   p.y-=.055*max(0,cos(a))**5; p.x+=.013*max(0,cos(a))**4;
   return .8+.2*sin(a*4);
 });
 for (const s of [-1,1]){
   patch(chest,shirt,4,5,(t,a)=>[V(.064+.049*t+.021*a*(1-t),.532-.082*t-.024*a*(1-t),s*(.082-.058*a*(1-t)-.032*t)),.84+.16*a]);
 }
 const chestX=cut ? .168:.145;
 line(chest,seam,[[chestX-.004,.38,0],[.135,.421,0],[.11,.458,0],[.09,.485,0]],.009,6);
 for(let j=0;j<3;j++) oval(chest,white,[chestX+.005,.144,.119][j],.387+.032*j,0,.002,.004,.004,7,4);
 line(chest,trim,[[.116,.436,-.076],[.111,.445,-.091],[.11,.434,-.102],[.103,.447,-.114]],.0028,5);
 // Anatomical head. Facial planes, orbital ridges, ears, beard and a structured six-panel cap.
 loft(neck,skin,[[-.024,.064,.067],[.025,.067,.072],[.095,.063,.06,.009,0,.87],[.144,.058,.055,.023,0,.67],[.187,.04,.043,.033,0,.56],[.195,.001,.001,.035]],16);
 const jaw=(cut ? .87:1)*(1+((index%3)-1)*.085), profile=1+((index%4)-1)*.031;
 const visor=[1,6,9,13].includes(index), noCap=[5,8,10,12,14].includes(index);
 const smile=[.003,.004,.002,.004,.004,.003,.005,.002,.003,.004,.004,.003,.003,.005,.002,.004][index];
 const shade=tint(skin,.72), lips=skin.clone().lerp(C(cut?'a53539':'703730'),cut ? .47:.27);
 const faceRings=[
  [-.002,.03,.025,.049,0,.74],[.006,.049,.04*jaw,.036,0,.9],[.018,.064,.055*jaw,.024],
  [.04,.08,.07*jaw,.009],[.061,.093,.076,.001,0,.9],[.079,.099,.081,-.004],
  [.098,.102,.082,-.008],[.113,.099,.081,-.011,0,.8],[.125,.101,.082,-.009,0,.9],
  [.142,.103,.085,-.009,0,.9],[.171,.099,.085,-.014,0,.78],[.197,.086,.075,-.018],
  [.22,.056,.051,-.016],[.23,.006,.006,-.016]
 ];
 loft(head,skin,faceRings,28,(p,a,i)=>{
   const eyes=max(0,1-abs(abs(p.z)-.034)/.034)*smooth(cos(a),.5,.9);
   if(i===7||i===6){p.x-=eyes*.007;return (1-.35*eyes)*(i===7 ? .79:.95)}
   if(i>=8&&i<=10&&!noCap)return .78-.1*max(0,cos(a));
   if(i===4&&p.x>0)p.x-=.003;
 });
 const noseWidth=cut ? .87:1;
 loft(head,skin,[[.063,.007,.004,.089,0,.46],[.068,.013,.016*noseWidth,.096,0,.72],
  [.076,.017,.013*noseWidth,.094*profile],[.09,.012,.01,.093],[.115,.011,.009,.085,0,.76],[.125,.009,.006,.082,0,.68]],14);
 const lipsCurve=(a,h)=>V(.094-.01*a*a,.04+h+smile*a*a,.024*jaw*a);
 thread(head,lips,arc(10,t=>lipsCurve(2*t-1,-.001)),arc(10,t=>.001+.004*sin(t*PI)),7);
 thread(head,tint(lips,.78),arc(10,t=>lipsCurve(2*t-1,.003)),arc(10,t=>.0005+.003*sin(t*PI)),7);
 thread(head,tint(lips,.32),arc(10,t=>lipsCurve(2*t-1,.0016).addScaledVector(X,.0034)),.0012,5);
 const iris=C(['362720','442828','382b26','493c2e','365852','433636','35505d','465341'][index%8]);
 for (const s of [-1,1]){
   oval(head,skin,-.021,.092,.079*s,.019,.034,.012,9,6,-.16);
   oval(head,shade,-.018,.091,.089*s,.012,.021,.004,8,5,-.17);
   if(cut)oval(head,gold,-.011,.067,.086*s,.005,.005,.005,7,4);
   const eyelid=(a,h)=>V(.0845-.0043*a-.0017*a*a,.101+h+a*.0007,(.033+.014*a)*s);
   patch(head,tint(white,.52),5,12,(t,a)=>{
     const p=eyelid(2*a-1,((t-.5)*.009+.0008)*sin(PI*a));
     p.x+=.0028*sin(t*PI)*sin(PI*a);
     return [p,1-.37*t*t];
   });
   const eyeZ=.0325*s+.001;
   oval(head,iris,.087,.1015,eyeZ,.002,.0045,.0049,10,6,0,0,-s*.35);
   oval(head,rubber,.0888,.102,eyeZ,.001,.0031,.0031,8,5);
   oval(head,white,.0895,.1032,eyeZ+.001,.0006,.0008,.0008,5,4);
   thread(head,tint(hair,.6),arc(8,t=>eyelid(2*t-1,.0046*sin(t*PI))),arc(8,t=>.0007+.0008*sin(t*PI)),5);
   thread(head,tint(skin,.57),arc(8,t=>eyelid(2*t-1,-.0044*sin(t*PI))),.00085,5);
   thread(head,tint(skin,.53),arc(8,t=>eyelid(2*t-1,.008*sin(t*PI))),.0009,5);
   const brow=hair.clone().lerp(C('44302b'),.36);
   line(head,brow,[[.094,.117,.016*s],[.087,.12,.033*s],[.077,.119,.044*s],[.068,.115,.054*s]], [.0018,cut ? .0029:.0037,.0027,.001]);
   oval(head,skin,.094,.072,.011*s,.008,.006,.006,8,4);
   line(head,tint(shade,.44),[[.103,.068,.006*s],[.098,.068,.013*s]],.0018);
 }
 const scalp=(y,a,extra=0)=>{
   const h=clamp(y,.001,.229);
   const i=faceRings.findIndex(row=>row[0]>=h),r=faceRings[i-1],q=faceRings[i],t=(h-r[0])/(q[0]-r[0]);
   return V(lerp(r[3],q[3],t)+(lerp(r[1],q[1],t)+extra)*cos(a),y,(lerp(r[2],q[2],t)+extra)*sin(a))
 };
 if(!cut&&[0,2,4,7,10,12].includes(index)){
   patch(head,hair,6,26,(t,a)=>{
     const w=(a-.5)*3.36, v=abs(w)/1.68;
     const y=lerp(.001+.021*v,.026+.011*v+.061*max(0,v-.38),t);
     return [scalp(y,w,.0032),.56+.31*t+.11*sin(41*w+7*t)]
   },false,true);
 }
 patch(head,hair,8,30,(t,a)=>{
   const angle=.94+a*(TAU-1.88), back=max(0,-cos(angle)), level=.106-back*(cut ? .066:.049);
   const y=lerp(level,.17,t);
   return [scalp(y,angle,.002+.003*sin(t*PI)),.68+.23*t+.09*sin(angle*19)];
 });
 if(visor||noCap){
   const waves=index===14||index===5||index===12;
   patch(head,hair,12,36,(t,a)=>{
      const k=a*TAU, back=max(0,-cos(k));
      const y=lerp(.151-.047*back+.007*sin(k*4),.2299,t);
      const r=(waves ? .014:.008)+.004*sin(17*k+t*4)*sin(PI*t);
      const p=scalp(y,k,r*(1-t*t));
      p.y+=t*(waves ? .029:.016);
      return [p,.77+.14*cos(17*k+t*4)+.08*sin(11*k-t*8)]
   },true);
   if(waves){
     for(let j=0;j<4;j++)for(let i=0;i<17;i++){
       const a=TAU*(i+j*.34)/17;
       const y=.156+j*.023+.007*sin(4*a+j);
       const p=scalp(y,a,.003);
       oval(head,tint(hair,.88+.11*sin(i*24.7+j*18.5)),p.x,y+.008*j,p.z,.022,.019,.022,6,4);
     }
   } else {
     for(let i=0;i<9;i++) {
       const p=(i-4)/4;
       oval(head,tint(hair,.89+.086*cos(4*i)),.025,.23-.034*p*p,p*.068,.074-.03*p*p,.023,.025,10,6,.09,-p*.34,.19);
     }
   }
   oval(head,hair,0,waves ? .24:.238,0,.059,.018,.039,10,6);
 }
 if(cut) {
   for(const s of [-1,1]){
     const p=[[.042,.153,.073*s],[.019,.122,.08*s],[.005,.089,.082*s],[-.001,.072,.083*s]];
     if(index===6||index===15)p.push([.017,.036,.08*s],[.018,.014,.074*s]);
     line(head,hair,p,p.map((_,i)=>.015*(1-i/p.length)),8);
   }
   oval(head,hair,-.106,.078,0,.055,.061,.063,12,8);
   oval(head,shirt,-.15,.095,0,.022,.033,.034,9,5);
   if(index!==3&&index!==9) loft(head,hair,[
     [-.124,.011,.008,-.185],[-.096,.031,.025,-.168],[-.055,.045,.043,-.162],
     [.017,.045,.048,-.167],[.079,.043,.039,-.165],[.105,.019,.02,-.155]
   ],12,(p,a,i,t)=>{p.z+=.014*sin(t*5);return .83+.17*sin(a*7+t)});
   else oval(head,hair,-.16,.096,0,.049,.056,.058,12,8);
 }
 // Cap body, ventilated seams, curved stitched brim, crown mark and top button.
 const capP=(t,a,extra=0)=>{
   const r=cos(t*PI/2),x=cos(a),z=sin(a);
   return V(-.016+(.124+.014*max(-x,0)+extra)*x*r, .132+.122*sin(t*PI/2)+.019*x*r,.105*z*r+extra*z);
 };
 if(!noCap){
 patch(head,cap,7,24,(t,a)=>[capP(visor ? .127*t:t,a*TAU),.84+.14*t+.03*sin(a*TAU*6)],true);
 patch(head,tint(cap,.65),1,24,(t,a)=>{
   const p=capP(0,a*TAU);
   return [V(p.x*(1-t*.23),p.y,p.z*(1-t*.23))];
 },true);
 if(!visor){
 for(let i=0;i<6;i++)thread(head,tint(cap,.68),arc(7,t=>capP(t,(i+.5)*TAU/6,.0006)),.0011,4);
 for(let i=0;i<6;i++){
   const d=i*TAU/6, pt=capP(.34,d,.0004);
   oval(head,tint(cap,.36),pt.x,pt.y+.00065,pt.z,.0031,.0031,.0031,6,4);
 }
 thread(head,tint(cap,.73),arc(28,t=>capP(.032,t*TAU,.0008)),.0013,4);
 oval(head,cap,-.015,.254,0,.013,.006,.013,10,4);
 }
 const brim=(t,a)=>{
   const k=(a-.5)*2;
   return V(.038+.144*t-(.055*t+.017)*k*k,.157-.012*t-.023*k*k,.097*k);
 };
 patch(head,cap,4,18,(t,a)=>[brim(t,a),.93+.07*t]);
 thread(head,cap,arc(18,a=>brim(1,a)),.003,6);
 thread(head,tint(cap,.7),arc(18,a=>brim(.945,a).addScaledVector(Y,.001)),.0007,4);
 if(!visor)line(head,accent,[[.101,.178,-.025],[.099,.194,-.008],[.106,.18,.005],[.098,.195,.019]],.003);
 else line(head,accent,[[.106,.155,-.015],[.108,.171,-.005],[.109,.156,.002],[.108,.171,.013]],.0025);
 }
 if([0,2,3,7,8,10,13].includes(index)){
   for (const s of [-1,1]){
     const lens=graphite.clone().lerp(C(index%2?'433426':'305d63'),.31);
     const height=[3,7,13].includes(index) ? .024:.019;
     oval(head,rubber,.092,.103,.043*s,.011,height+.002,.039,16,7,0,0,-.37*s);
     oval(head,lens,.095,.103,.043*s,.011,height,.037,16,7,0,0,-.37*s);
     line(head,tint(steel,.4),[[.108,.112,.03*s],[.102,.113,.046*s],[.097,.111,.055*s]],.0009);
     line(head,graphite,[[.082,.108,.065*s],[.016,.112,.084*s],[-.029,.117,.083*s]],.004);
     line(head,steel,[[.084,.115,.068*s],[.096,.117,.05*s]],.001);
   }
   line(head,graphite,[[.106,.113,-.024],[.106,.114,.024]],.004);
 }
 const sides=[-1,1].map((s,j)=>{
   const side=j?'Trail':'Lead';
   const upper=bone(side+' shoulder'),lower=bone(side+' elbow',0,-humerus),hand=bone(side+' hand');
   const seat=bone(side+' waist'),femur=bone(side+' thigh'),calf=bone(side+' knee',0,-thigh),foot=bone(side+' shoe');
   const arm=p=>[upper,lower,smooth(-p.y,humerus-.068,humerus+.068)];
   const leg=p=>p.y>-.18?[seat,femur,smooth(-p.y,.027,.18)]:[femur,calf,smooth(-p.y,thigh-.085,thigh+.085)];
   const scaleRing=([y,rx,rz,x,z,k])=>[y,rx*wide,(rz??rx)*wide,x,z,k];
   // Deltoid, polo sleeves, elbow, forearm, watch, fitted lead glove and curled fingers.
   loft(arm,skin,[
     [-.11,.06,.057],[-.215,.055,.05,.005,0,.75],[-.255,.05,.046,.003],
     [-.293,.043,.041,-.004],[-.315,.04,.042,-.003],[-.342,.043,.042],
     [-.386,.046,.042,.002],[-.432,.039,.037,.001],[-.516,.028,.026],[-.566,.025,.022],
     [-.606,.028,.021,0,0,.78],[-.632,.016,.016]
   ].map(scaleRing),14);
   loft(upper,shirt,[
     [.065,.009,.008],[.049,.05,.05],[.02,.072,.069],[0,.076,.069],
     [-.043,.078,.071],[-.093,.074,.067],[-.141,.07,.065,.003],
     [-.154,.064,.062,.003],[-.17,.068,.062,.005],
     [-.189,.066,.062,.005],[-.19,.055,.05,.005,0,.55]
   ].map(scaleRing),16,(p,a,i,t)=>{
     if(t<.72){p.y+=.006*sin(a*3+t*18); p.x+=.002*sin(a*3);return 1+.11*sin(a*4+t*12)}
   });
   loft(upper,trim,[[-.174,.069,.064,.005],[-.18,.068,.063,.005]].map(scaleRing),16);
   loft(upper,seam,[[-.157,.068,.064,.003],[-.16,.068,.064,.004]].map(scaleRing),16);
   if(j===0){
     loft(lower,white,[[-.579,.031,.028],[-.614,.032,.029],[-.633,.023,.021]],12);
     loft(lower,rubber,[[-.536,.034,.032],[-.565,.034,.03]],12);
     oval(lower,steel,0,-.55,s*.029,.022,.022,.009,10,5);
     oval(lower,graphite,0,-.55,s*.036,.018,.018,.005,10,5);
   }
   const glove=j?skin:white;
   oval(hand,glove,-.014,.005,s*.015,.043,.051,.033,12,7,.1);
   for (let f=0;f<4;f++) {
     const y=.031-f*.02;
     line(hand,tint(glove,.92),[[-.022,y,s*.032],[.011,y,s*.038],[.029,y,s*.014],[.017,y,-s*.007]], [.012,.012,.012,.009],7);
   }
   oval(hand,glove,-.006,-.021,-s*.018,.018,.036,.016,9,6,-.46);
   // Thighs, gusset, articulated knees, calf and tailored pleats.
   const cloth=(p,a,i,t)=>{
      // Blend the opened inseam to a common waist seam in pelvis space.
      if(p.y>-.112){
         const width=lerp(.171*hip,.154*trimWaist,smooth(p.y,.034,.121));
         const u=sin(a)*s;
         const waistK=smooth(p.y,-.122,.031);
         const waistX=cos(a)*lerp(.134,.115,smooth(p.y,.032,.12))-lerp(.015,.003,smooth(p.y,0,.109));
         p.x=lerp(p.x,waistX,waistK);
         p.z=lerp(p.z,s*(width*max(0,u)-.093*hip),waistK);
         if(u<0&&p.y>0)p.y=lerp(p.y,-.034,Math.pow(-u,.32));
         return .95+.05*abs(cos(a));
      }
      const k=sin(6*a+t*16)*sin(3*a-t*26); p.y+=.004*k; p.z+=.002*k; p.x+=.001*k;
      return .96+.07*k;
   };
   const trousersTop=[
      [.124,.104,.081,-.012,-s*.01,.83],[.083,.104,.081,-.012,-s*.01,.92],[.034,.119,.089,-.009,-s*.01,.92],
      [-.023,.12,.092,-.008,-s*.006],[-.076,.109,.088],[-.14,.099,.087,.004],
      [-.235,.094,.085,.006],[-.315,.086,.08,.006]
   ];
   if(shorts){
     loft(leg,pants,[...trousersTop,[-.339,.087,.082],[-.349,.087,.082,0,0,.93],[-.35,.062,.063,0,0,.58]].map(scaleRing),16,cloth);
     loft(leg,skin,[
      [-.30,.066,.066],[-.365,.064,.059,0,0,.84],[-.414,.058,.055,.004],
      [-.448,.059,.051,.006],[-.487,.054,.048],[-.526,.055,.05,-.007],
      [-.592,.064,.055,-.012],[-.653,.057,.052,-.01],[-.72,.041,.04,-.004],[-.802,.035,.034],[-.898,.032,.03]
     ].map(scaleRing),14);
     loft(calf,white,[[-.769,.04,.039],[-.781,.042,.04],[-.813,.038,.036],[-.851,.037,.034],[-.897,.042,.036]],14);
     loft(calf,shirt,[[-.78,.043,.042],[-.79,.042,.04]],14);
   } else {
     loft(leg,pants,[...trousersTop,[-.381,.077,.077,.005],[-.411,.071,.069,.007],
      [-.431,.075,.072,.006,0,.96],[-.454,.066,.068,.012,0,.87],[-.474,.071,.067,.004],
      [-.506,.069,.066,0,0,.94],[-.553,.075,.066,-.007],[-.603,.077,.066,-.008],
      [-.674,.071,.061,-.008],[-.774,.058,.056,-.002],[-.807,.064,.057,.003],
      [-.829,.056,.055,0,0,.83],[-.852,.063,.055,.004],[-.871,.065,.056],
      [-.875,.037,.032,0,0,.58]
     ].map(scaleRing),16,cloth);
     loft(calf,trousers,[[-.83,.043,.04],[-.914,.042,.038]],14);
   }

   line(seat,trousers,[[-.132,.056,-.039*s*hip],[-.113,.056,.006*s*hip],[-.087,.054,.038*s*hip]],.0034,5);
   // Leather golf shoes with raised heel, rubber sole, toe, perforations and lacing.
   const softenFoot=(p,a,i,t)=>{
     p.z*=1-.11*cos(a)*cos(a)+.086*cos(a);
     if(p.x>.135)p.y+=(p.x-.135)**2*3;
   };
   loft(foot,rubber,[[-.088,.106,.045,.068],[-.086,.14,.057,.068],[-.078,.146,.062,.068],[-.072,.145,.062,.068]],18,softenFoot);
   loft(foot,white,[[-.073,.146,.062,.068],[-.057,.145,.062,.068],
    [-.032,.139,.06,.068],[-.017,.117,.057,.051],[.003,.094,.054,.023],[.017,.075,.046,.006],
    [.021,.064,.039,.003],[.018,.039,.032,0,0,.63]
   ],18,softenFoot);
   line(foot,shirt,[[-.056,-.033,s*.035],[-.01,-.047,s*.056],[.04,-.052,s*.063],[.102,-.024,s*.062]],.006);
   line(foot,graphite,[[-.004,-.025,s*.055],[.045,-.043,s*.062],[.099,-.03,s*.059]],.003);
   for(let i=0;i<4;i++){
     const x=.061+i*.018, y=.023-i*.009;
     line(foot,tint(white,.76),[[x,y-.006,-.032],[x+.005,y,0],[x+.01,y-.006,.032]],.0028,5);
   }
   return {s,upper,lower,hand,seat,femur,calf,foot};
 });
 // Fine piqué surface sampled in bind space. Generate mipmaps so the grain fades
 // smoothly as the ball camera pulls back.
 const texels=new Uint8Array(128*128*4);
 let seed=47;
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const grain=218+(seed>>>27)+((i+j)%2?6:0);
   const o=(j*128+i)*4;
   texels[o]=texels[o+1]=texels[o+2]=grain;texels[o+3]=255;
 }
 const textile=new T.DataTexture(texels,128,128);
 textile.magFilter=T.LinearFilter; textile.minFilter=T.LinearMipmapLinearFilter;
 textile.wrapS=textile.wrapT=T.RepeatWrapping;
 textile.generateMipmaps=true; textile.needsUpdate=true;
 const material=new T.MeshStandardMaterial({map:textile,vertexColors:true,roughness:.78,side:T.DoubleSide});
 material.color.multiplyScalar(1.06);
 const mesh=finish(material); mesh.name=roster[index][0]; mesh.castShadow=true; mesh.receiveShadow=true;
 return {hips,chest,neck,head,sides,mesh,wide,hip};
}
function equipment(club,kit){
 const putt=club==='Putter',wood=club==='Driver'||club.endsWith('wood'), wedge=club.endsWith('W');
 const iron=parseInt(club)||8, length=putt ? .826:wood?(club==='Driver' ? .987:.974):wedge ? .877:club==='Hybrid' ? .968:.978-.012*iron;
 const lie=putt ? .32:wood ? .68:.53, sinLie=sin(lie),cosLie=cos(lie);
 const offset=V(0,wood ? .031:putt ? .015:.021,0);
 // Shaft coordinates are centred on the hands, +Y towards the butt of the grip.
 const {thread,loft,oval,finish}=tailor();
 const shaft=(c,y1,y2,r1,r2=r1)=>thread(null,c,[V(0,y1),V(0,y2)],[r1,r2],10);
 shaft(kit?C(kit[3]):wood?graphite:steel,-length,.04,.0062,.0087);
 shaft(rubber,-.13,.135,.012,.017);
 shaft(steel,.135,.141,.017,.014);
 shaft(graphite,.141,.142,.014,0);
 shaft(gold,-.135,-.124,.012,.0125);
 for(let i=0;i<13;i++) shaft(tint(steel,.32),.112-i*.018,.114-i*.018,.017-i*.00036);
 shaft(wood?C('008a80'):graphite,-.37,-.21,.009);
 shaft(gold,-.376,-.37,.009);
 shaft(rubber,-length+.03,-length+.063,.0098);
 shaft(steel,-length,-length+.032,.011);
 const head=tailor();
 // Face plane normal at address points down the fairway.
 if(wood){
    const crown=club==='Driver'?1:.79;
    head.loft(null,graphite,[[-.028,.036,.03,0,.039],[-.019,.06,.049,0,.043],[.008,.068,.06,0,.044],[.022,.061,.05,0,.04],[.031,.034,.037,0,.039],[.034,.001,.001,0,.04]].map(row=>row.map(v=>v*crown)),20,(p)=>{p.z=max(p.z,-.002)});
    head.oval(null,steel,0,-.002,0,.058*crown,.029*crown,.005,16,6,.01,-.14);
    head.thread(null,C('66ded3'),[V(-.046,.02,.066),V(0,.028,.077),V(.044,.02,.061)].map(p=>p.multiplyScalar(crown)),.003);
    head.oval(null,white,0,.032*crown,.018,.003,.001,.011,8,4);
 } else if(putt) {
    head.loft(null,graphite,[[-.014,.04,.007,0,.012],[-.013,.069,.013,0,.012],[.012,.068,.013,0,.012],[.014,.06,.011,0,.012],[.015,.001,.001,0,.012]],18);
    head.oval(null,steel,0,0,0,.064,.013,.003,12,5);
    head.thread(null,white,[V(0,.016,0),V(0,.016,.023)],.002);
 } else {
    const lean=wedge ? .98:iron*.063+.08;
    head.loft(null,steel,[[-.02,.027,.01,0,.007],[-.016,.045,.011,0,.01],[.006,.05,.008,.004,.015],[.024,.044,.006,.01,.018],[.03,.036,.003,.018,.021],[.032,.002,.002,.024,.024]],16,(p)=>{p.z+=lean*(p.y+.014)});
    head.oval(null,graphite,.004,.002,.025+lean*.016,.042,.012,.004,10,4,.12,lean);
    for(let i=0;i<6;i++){
       let y=-.009+i*.005,z=.001+i*.001+lean*(y+.014);
       head.thread(null,graphite,[V(-.028,y,z),V(.036,y,z)],.0006);
    }
 }
 const steelFinish=new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.28,side:T.DoubleSide});
 const group=finish(steelFinish), face=head.finish(steelFinish);
 group.castShadow=face.castShadow=true;
 // The hosel joins the heel. At the instant of impact the sweet spot is exactly over the ball.
 const heel=wood ? .042:putt ? .046:.039;
 face.position.copy(V(heel,0,0).applyAxisAngle(Z,-lie)).add(V(0,-length,0));
 face.rotation.z=-lie; group.add(face);
 const address=V(-sinLie*length-heel,cosLie*length+offset.y,.025);
 return {group,face,address,lie,length,club,dispose(){group.geometry.dispose();face.geometry.dispose();steelFinish.dispose()}};
}

// Blended two-link IK with separate elbow and knee pole vectors. Both segments
// remain welded even when a height difference extends a planted limb.
function twoLink(a,b,start,end,pole,upper,lower){
  const v=end.clone().sub(start), d=max(.001,v.length()); v.multiplyScalar(1/d);
  const u=clamp((upper*upper-lower*lower+d*d)/(2*d),.001,d-.001);
  const rise=sqrt(max(.0001,upper*upper-u*u));
  const side=pole.clone().addScaledVector(v,-pole.dot(v)).normalize();
  const joint=start.clone().addScaledVector(v,u).addScaledVector(side,rise);
  a.position.copy(start); b.position.copy(joint);
  const up=start.clone().sub(joint), lo=joint.clone().sub(end);
  a.scale.y=up.length()/upper; b.scale.y=lo.length()/lower;
  a.quaternion.copy(frame(up.normalize(),side));
  b.quaternion.copy(frame(lo.normalize(),side));
}
// Motion keys are interpolated with a C1 cubic spline. Backswing and release
// use different curves so the body leads the hands through contact.
function key(arr,t){
  const f=clamp(t)*(arr.length-1), i=Math.floor(f), k=f-i;
  const a=arr[max(0,i-1)], b=arr[i], c=arr[min(i+1,arr.length-1)], d=arr[min(i+2,arr.length-1)];
  return b+.5*k*(c-a+k*(2*a-5*b+4*c-d+k*(3*(b-c)+d-a)));
}
const xPath=[0,-.004,-.03,-.088,-.183,-.262,-.316,-.369,-.4];
const yPath=[0,.021,.083,.163,.264,.421,.57,.705,.788];
const zPath=[0,.131,.253,.362,.446,.49,.494,.465,.433];
const turnPath=[0,.118,.28,.46,.678,.89,1.10,1.28,1.46];
const arcPath=[0,.34,.72,1.18,1.71,2.32,3.10,3.93,4.57];
function swingPlan(t,power,style,club,surface){
  const putt=club==='Putter',short=club.endsWith('W'), sand=surface==='sand'&&!putt, recovery=['rough','mud','soil','gravel','rock','snow'].includes(surface)&&!putt;
  const top=putt ? .395:style==='Tempo' ? .445:style==='Power' ? .403:.42;
  const off=putt ? .82:.875;
  const amplitude=putt ? .023+.095*power:(short ? .21:.25)+power*(short ? .58:.72);
  const amount=min(1,amplitude*(sand?1.17:style==='Power'?1.02:1));
  // Angular velocity is greatest at the bottom of the arc, not at the top.
  const through=smooth(t,.6,.925),lead=smooth(t,top-.02,.698);
  let arc;
  if(t<=top)arc=smooth(t,0,top);
  else if(t<=.60)arc=cos((t-top)/(.6-top)*PI/2);
  else arc=-sin(clamp((t-.60)/(off-.6))*PI/2);
  const w=arc*amount+(putt?0:.014*(1-smooth(t,0,top)));
  const a=abs(w), sign=w<0?-1:1;
  const finish=through*amount*(recovery ? .76:1);
  const turn=-sign*key(turnPath,a)+finish*.19;
  const hip=turn*(sign<0 ? .64:.44)+.36*lead*amount;
  const clubAngle=-sign*key(arcPath,a)*(sand?1.085:recovery ? .95:1);
  const hands=V(key(xPath,a)-.05*finish,key(yPath,a)+.034*finish,sign*key(zPath,a)-.08*finish);
  if(sand) hands.y+=.083*sin(a*PI);
  if(recovery)hands.x+=.052*sin(a*PI);
  return {turn,hip,angle:clubAngle,hands,finish,load:max(0,w),drive:lead*amount,sand,recovery};
}
export function makeGolfer(index=0,kit=null){
 const id=((Math.trunc(index)%roster.length)+roster.length)%roster.length;
 const {name,height,hand,style}=golfers[id];
 const root=new T.Group(), form=new T.Group(), scale=height/1.82, reflection=hand==='L'?-1:1;
 const body=athlete(id,kit),{mesh,hips,chest,neck,head,sides,wide,hip}=body;
 root.name=name; root.add(form); form.scale.set(scale*reflection,scale,scale);
 form.add(mesh);
 let tool=null,previousAction='',lastPoseTime=0,transition=null;
 // Snapshot only on transitions. The animation itself never allocates new rigs.
 function transitionFrom(action,t,now,part){
    const walking=a=>a==='walk'||a==='run'||a==='inspect';
    if(action!==previousAction){
       const continuous=previousAction&&now-lastPoseTime<.17&&
         walking(previousAction)===walking(action)&&action!=='portrait'&&previousAction!=='portrait';
       transition=continuous?{
          start:now,from:part.map(o=>[o.position.clone(),o.quaternion.clone(),o.scale.clone()])
       }:null;
       previousAction=action;
    }
    lastPoseTime=now;
    if(!transition)return;
    const mix=action==='swing'?smooth(t,0,.108):smooth(now-transition.start,0,walking(action) ? .175:.26);
    if(mix>=1){transition=null;return}
    return ()=>part.forEach((o,i)=>{
       const [p,q,s]=transition.from[i];
       o.position.lerp(p,1-mix);o.quaternion.slerp(q,1-mix);o.scale.lerp(s,1-mix);
    });
 }
 const grade=[0,0];
 function getTool(club){
   if(!tool||tool.club!==club){
      if(tool){form.remove(tool.group);tool.dispose();transition=null;previousAction=''}
      tool=equipment(club,kit); form.add(tool.group); tool.group.name=club;
   }
   return tool;
 }
 function stance(c){
   const putt=c==='Putter',wedge=c.endsWith('W'),wood=c==='Driver'||c.endsWith('wood');
   const gap=putt ? .158:wedge ? .17:wood ? .264:.214;
   const px=getTool(c).address.x-(putt ? .405:wood ? .432:.409);
   return {putt,wedge,wood,gap,px};
 }
 function feet(club='Driver'){
   const {px,gap}=stance(club);
   return [-1,1].map(s=>({x:scale*reflection*(px+.097),z:s*gap*scale}));
 }
 function ground(leadY=0,trailY=0){grade[0]=clamp(leadY/scale,-.34,.34);grade[1]=clamp(trailY/scale,-.34,.34)}
 function pose(action='idle',t=0,club='Driver',power=1,surface='fairway'){
   const {px,gap,putt,wood}=stance(club);
   const {group,address,lie}=tool;
   const swing=action==='swing', travel=action==='walk'||action==='run',run=action==='run';
   const time=swing?0:t, idle=action==='idle', inspect=action==='inspect';
   const cheer=action==='cheer', miss=action==='miss', portrait=action==='portrait', reaction=cheer||miss||inspect||portrait;
   const blend=transitionFrom(action,t,performance.now()/1000,[...mesh.skeleton.bones,group]);
   const stride=time*(run?11.8:7.65), duty=run ? .281:.493;
   const phase=cos(stride+PI*(.5-duty)),bounce=cos(2*(stride-PI*duty));
   const plan=swingPlan(swing?clamp(t):0,clamp(power),style,club,surface);
   let {turn,hip:hipsTurn,angle,hands,finish,load,drive}=plan;
   let nod=0;
   const floor=travel||inspect?0:(grade[0]+grade[1])*.5;
   const slope=travel||inspect?0:Math.atan2(grade[0]-grade[1],gap*2)*.65;
   let lean=(putt ? .515:wood ? .413:.457)+(style==='Sweep'?-.025:.01)+clamp(floor*.66,-.18,.18);
   if(plan.sand)lean+=.021;
   if(plan.recovery)lean+=.03;
   let height=.947+floor-.012*load-.02*drive+.045*finish-(plan.sand ? .03:plan.recovery ? .017:0);
   let pelvis=V(px,height,.064*load-.076*drive-.054*finish);
   const breathe=sin(time*2.34+id)*.004;
   lean-=.286*finish;
   if(travel){
      form.rotation.y=reflection*PI/2;
      pelvis.set(0,run ? .898-.057*bounce:.92+.026*bounce,.024*phase);
      lean=run ? .238:.092; turn=phase*(run ? .29:.17); hipsTurn=-phase*.17;
   } else {
      form.rotation.y=0;
      if(reaction){
         const k=cheer?sin(time*5.4):0;
         lean=cheer ? .064:miss ? .209:.104;
         turn=portrait ? .31:inspect ? .08:cheer?1.2:1.01;
         hipsTurn=turn*.59; nod=miss?-.36:inspect?-.28:.05;
         pelvis.set(inspect?0:px,.957+floor+.017*k,inspect?0:-.051);
         if(inspect)form.rotation.y=reflection*PI/2;
      }
      if(idle){
        turn+=.018*sin(time*1.7);
        nod=.21*smooth(sin(time*.87+id),.61,1);
        hands.z+=.02*sin(time*3.4)+.032;
        hands.y+=.004+breathe;
        angle-=.022*sin(time*3.4)+.021;
      }
   }
   const align=new T.Quaternion().setFromAxisAngle(X,slope);
   const hipQ=align.clone().multiply(rot(hipsTurn,0,-lean*.28));
   const tilt=rot(0,0,-lean);
   const chestQ=tilt.clone().multiply(rot(turn)).multiply(rot(0,.09*drive-.14*finish,0));
   const clavicle=pelvis.clone().add(rotate(tilt,0,.454+breathe,0));
   hips.position.copy(pelvis); hips.quaternion.copy(hipQ);
   chest.position.copy(clavicle).add(rotate(chestQ,0,-.249,0));chest.quaternion.copy(chestQ);
   // The head remains over the ball until impact and turns to follow the flight.
   const gaze=portrait?-.22-.065*sin(index*1.83):travel ? .015*phase:reaction?turn+.2:.07+nod*1.56+1.23*finish;
   const look=portrait ? .036:travel?-.054:reaction?nod:-.64+nod+.76*finish-clamp(floor*.25,-.15,.15);
   const neckRoot=clavicle.clone().add(rotate(chestQ,0,.04,0));
   neck.position.copy(neckRoot);
   neck.quaternion.copy(rot(gaze*.4,0,-lean*.74));
   head.quaternion.copy(rot(gaze,portrait ? .035*cos(id*1.41):0,look));
   head.scale.set(1+((id%3)-1)*.033,1+.05*sin(1.51*id),1+.058*sin(2.13*id));
   head.position.copy(neckRoot).add(rotate(neck.quaternion,.002,.099,0)).add(rotate(head.quaternion,.023,-.023,0));
   const plane=lie-(plan.sand ? .117:plan.recovery ? .075:style==='Draw' ? .035:0);
   const swingAxis=V(cos(plane),sin(plane),0);
   const swingQ=new T.Quaternion().setFromAxisAngle(swingAxis,angle);
   const grip=address.clone().add(hands);
   const gripQ=swingQ.multiply(rot(0,0,lie)).multiply(rot(-.21*angle));
   if(swing) {
      // Accommodate broad shoulders, uphill lies and full turns by pulling the
      // grip into the reachable intersection of both arm spans, outside impact.
      const freedom=smooth(abs(angle),.08,.68);
      for(const s of [-1,1]){
         const shoulder=clavicle.clone().add(rotate(chestQ,.002,-.013,s*.177*wide));
         const reach=grip.clone().add(rotate(gripQ,-.031,.012-s*.042,s*.025)).sub(shoulder);
         const span=reach.length(), excess=span-(humerus+forearm)*1.02;
         if(excess>0)grip.addScaledVector(reach,-freedom*excess/span);
      }
   }
   if(travel||reaction){
      if(inspect){
        grip.copy(clavicle).add(V(.4,-.25,0));
        gripQ.copy(rot(.2,1.72+.27*sin(time*2),.38));
      }else{
        const reach=rotate(chestQ,(run ? .188:.06)+(travel ? .287*phase:0),run?-.312:-.487,.32*wide);
        grip.copy(clavicle).add(reach);
        gripQ.copy(rot(travel?0:.96,.16,travel?-.96+.101*phase:-.59));
      }
   }
   group.position.copy(grip); group.quaternion.copy(gripQ);
   for(let j=0;j<2;j++){
      const {s,upper,lower,hand,seat,femur,calf,foot}=sides[j];
      // Heel release rotates around the toe, avoiding sliding during the finish.
      const hipJoint=pelvis.clone().add(rotate(hipQ,0,0,s*.093*hip));
      seat.position.copy(hipJoint);seat.quaternion.copy(hipQ);
      const heelLift=j?finish:load*.075;
      const toeYaw=j?-.11+.81*finish:.24+.13*finish;
      const heelAngle=heelLift*.94;
      const shoe=V(px+.097+.18*(1-cos(heelAngle)),grade[j]+ankle+.18*sin(heelAngle),s*gap);
      let footQ=rot(toeYaw,slope,-heelAngle);
      let kneePole=V(1,0,s*.15+.3*load-.44*drive);
      if(inspect)shoe.set(.021,ankle,s*.159);
      if(travel){
        // In stance the foot moves at the opposite of the ground speed.
        // During recovery it rises, rolls forward and settles heel first.
        const cycle=((stride/TAU+j*.5)%1+1)%1;
        const extent=(run?5.8:2.05)*PI*duty/((run?11.8:7.65)*scale);
        const plant=cycle<=duty,u=plant?cycle/duty:(cycle-duty)/(1-duty);
        const x=plant?extent*(1-2*u):extent*(smooth(u)*2-1);
        const lift=plant?0:sin(u*PI)**1.5;
        const roll=plant ? .154*(1-smooth(u,0,.22))-.42*smooth(u,.70,1):
            lerp(-.42,.154,smooth(u))-(run ? .79:.29)*lift;
        const sole=(roll<0 ? .185:.068)*abs(sin(roll));
        shoe.set(x,ankle*cos(roll)+sole+(run ? .213:.061)*lift,.099*s);
        footQ=rot(-s*.061,0,roll);
        kneePole=V(1,0,s*.09);
      }
      foot.position.copy(shoe);foot.quaternion.copy(footQ);
      twoLink(femur,calf,hipJoint,shoe,kneePole,thigh,shin);
      const shoulder=clavicle.clone().add(rotate(chestQ,.002,-.013,s*.177*wide));
      let handPos=grip.clone().add(rotate(gripQ,0,-s*.042,s*.004)),handQ=gripQ;
      if((travel||reaction)&&!j&&!inspect){
        let pos=V((run ? .22:.09)-(travel ? .312*phase:0),run?-.35:-.532,-.31);
        if(cheer)pos.set(.28,.351+.121*cos(time*5.4),-.42);
        if(miss)pos.set(.175,.193,-.109);
        handPos=clavicle.clone().add(pos.applyQuaternion(chestQ));
        handQ=chestQ.clone().multiply(rot(0,0,cheer?2.59:miss?2.42:.44));
      }
      hand.position.copy(handPos); hand.quaternion.copy(handQ);
      const wrist=handPos.clone().add(rotate(handQ,-.031,.012,s*.021));
      let pole=rotate(chestQ,-.97,-.35,.45*s);
      if(swing) pole.lerp(V(-.42,-1,s*.26),min(1,abs(angle)*.53));
      if(travel) pole=rotate(chestQ,-1,-.21,.23*s);
      else if(reaction) pole=rotate(chestQ,-.57,-1,.31*s);
      twoLink(upper,lower,shoulder,wrist,pole,humerus,forearm);
   }
   if(blend)blend();
 }
 function dispose(){
   tool?.dispose(); mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose();mesh.skeleton.dispose();
 }
 pose();
 return {root,pose,feet,ground,dispose};
}
