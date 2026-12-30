// Course objects share one collision grid and one set of instanced render batches.
// Distances are metres. Foliage uses eight depth slices of each original tree,
// including two zenith views for the overhead camera. Close trunks are 3D scans.
import * as T from './vendor/three.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { random } from './physics.js'

const {min,max,abs,sin,cos,PI,sqrt,hypot,floor}=Math, tau=2*PI
const clamp=(v,a,b)=>max(a,min(b,v))
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const url=n=>new URL('./assets/scenery'+n,import.meta.url).href
const trees={
  fir:['fir_tree_01',.4144,19.59], pine:['pine_tree_01',.5245,18.22],
  spruce:['fir_sapling_medium',.639], oak:['jacaranda_tree',1.318,19.593],
  acacia:['island_tree_01',1.027], shrub:['searsia_lucida',.9641]
}
const slots=['rock','stone','bench','barrel']
// Draw each composite object in a single pass, without material groups.
function model(){
  const vs=[],ns=[],cs=[],is=[]
  function add(g,c,x,y,z,rx=0,ry=0,rz=0){
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const col=new T.Color(c),p=g.attributes.position.array,j=vs.length/3
    if(g.index)for(const i of g.index.array)is.push(i+j)
    else for(let i=0;i<p.length/3;i++)is.push(i+j)
    vs.push(...p);ns.push(...g.attributes.normal.array)
    for(let i=0;i<p.length;i+=3)cs.push(col.r,col.g,col.b)
    g.dispose()
  }
  const box=(x,y,z,w,h,d,c,rz=0,rx=0,ry=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)
  const cyl=(x,y,z,rt,rb,h,c,n=10,rz=0,rx=0)=>add(new T.CylinderGeometry(rt,rb,h,n),c,x,y,z,rx,0,rz)
  const rod=(x,y,z,a,b,d,r,c,n=6,r2=r)=>{
    const v=V(a-x,b-y,d-z),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),v.clone().normalize())
    add(new T.CylinderGeometry(r2,r,v.length(),n).applyQuaternion(q),c,(x+a)*.5,(y+b)*.5,(z+d)*.5)
  }
  const finish=()=>{
    let g=new T.BufferGeometry()
    for(let [n,a] of [['position',vs],['normal',ns],['color',cs]])g.setAttribute(n,new T.Float32BufferAttribute(a,3))
    g.setIndex(is)
    return g
  }
  return {add,box,cyl,rod,finish}
}
const lit=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
const steel=0x40494b,white=0xf5eee0,wood=0x895a36,brass=0xd6a850
function cartBody(kit){
  const {add,box,cyl,rod,finish}=model()
  const tire=0x16191b,paint=kit?parseInt(kit[2],16):0xede6d2,cushion=0xad7550,green=kit?parseInt(kit[0],16):0x00564b
  box(0,.316,.04,1.07,.123,2.14,steel)
  box(0,.391,0,1.09,.035,1.16,tire)
  box(0,.583,.384,.96,.43,.57,green)
  box(0,.835,.34,1.04,.118,.48,cushion)
  box(0,.799,.34,1.048,.027,.492,brass)
  box(0,1.122,.61,1.06,.303,.114,cushion,0,.14)
  box(0,.665,-.81,1.166,.216,.6,paint)
  box(0,.535,-.895,1.147,.174,.425,green)
  box(0,.805,-.804,1.15,.105,.599,green,0,-.17)
  box(0,.842,-.55,1.13,.11,.126,steel)
  box(0,.387,-1.129,1.193,.121,.109,tire)
  box(0,.559,-1.111,.38,.124,.03,tire)
  box(0,.556,1.005,1.21,.226,.2,green)
  box(0,.69,1.026,1.16,.082,.12,tire)
  for(const side of [-1,1]){
    const x=side*.506
    for(const z of [-.776,.791]){
      cyl(x,.211,z,.218,.218,.179,tire,18,PI/2)
      cyl(x*1.18,.211,z,.145,.145,.039,steel,18,PI/2)
      cyl(x*1.221,.211,z,.115,.115,.042,0xc2c5b7,12,PI/2)
      cyl(x*1.265,.211,z,.055,.055,.019,steel,12,PI/2)
      for(let j=0;j<6;j++)cyl(x*1.271,.211+.08*sin(j*PI/3),z+.08*cos(j*PI/3),.016,.016,.018,tire,6,PI/2)
      box(x*.91,.494,z,.311,.115,.596,paint)
      box(x*.91,.455,z,.314,.025,.6,tire)
    }
    box(x,.4,.03,.12,.055,.883,steel)
    box(x*.804,.674,-1.114,.254,.103,.037,0xfff6d6)
    box(x*.96,.677,-1.123,.074,.105,.041,0xda732c)
    box(x*.915,.551,1.111,.173,.09,.023,0xa42112)
    rod(x,.835,-.896,x,1.777,-.584,.026,steel)
    rod(x,.574,.69,x,1.777,.766,.029,steel)
    rod(x,.84,.218,x,.995,.218,.021,tire)
    rod(x,.995,.218,x,.995,.607,.021,tire)
    rod(x,1.141,-.786,x*1.184,1.174,-.78,.019,steel)
    box(x*1.18,1.174,-.773,.106,.132,.04,tire)
    box(x*1.18,1.174,-.749,.09,.116,.011,0xb3cacb)
    const b=x*.48
    cyl(b,.818,.849,.125,.109,.866,side===1?0x3a5360:0x6c3424,12,0,.122)
    for(let y of [.54,1.127,1.224])cyl(b,y,.849+.119*(y-.82),.131,.131,.035,paint,12,0,.122)
    for(let i=0;i<6;i++){
      let a=i*PI/3,Y=1.43+.085*sin(i*4.5)
      rod(b,1.16,.91,b+.104*sin(a),Y,.91+.104*cos(a),.009,0xafb6ae)
      box(b+.113*sin(a),Y,.91+.104*cos(a),.048,.044,.092,steel,.36)
    }
  }
  box(0,1.772,.05,1.296,.063,1.993,0xc2b69e)
  box(0,1.813,.05,1.24,.043,1.908,paint)
  rod(-.29,.787,-.58,-.29,1.029,-.284,.026,tire)
  add(new T.TorusGeometry(.153,.014,7,20),tire,-.29,1.04,-.282,-.78)
  rod(-.435,1.04,-.282,-.145,1.04,-.282,.013,steel)
  return finish()
}
export function makeCart(kit=null){
  const root=new T.Group(),body=new T.Mesh(cartBody(kit),lit())
  body.castShadow=body.receiveShadow=true;root.add(body)
  const glass=new T.Mesh(new T.PlaneGeometry(.994,.851),new T.MeshStandardMaterial({color:0xb8dddf,transparent:true,opacity:.16,roughness:.16,side:T.DoubleSide,depthWrite:false}))
  glass.rotation.x=.32;glass.position.set(0,1.248,-.753);root.add(glass)
  return root
}
function cabin(lodge){
  const {box,cyl,rod,finish}=model()
  const w=lodge?19:5.5,d=lodge?10:3.8,h=lodge?6.22:2.61,n=lodge?8:3,rock=0x7a7366
  box(0,-.5,0,w+.3,1.36,d+.45,rock)
  box(0,.23,0,w+.39,.145,d+.5,0xa2784d)
  if(lodge){
    box(0,h/2,0,w-1.96,h,d-3.2,0x946546)
    box(0,.765,0,w-1.77,1.246,d-3,rock)
    box(0,3.219,0,w+.2,.238,d+.18,wood)
    box(-5.78,4.57,1.67,1.34,9.14,1.38,rock)
    box(-5.78,9.124,1.67,1.52,.23,1.54,steel)
    const rng=random('cladding')
    for(let i=0;i<33;i++){
      const tone=rng()>.5?0x945c39:0x896141
      box(0,1.471+i*.145,0,w-1.89,.131,d-3.149,tone)
    }
    for(let j=0;j<12;j++){
      box(0,6.22+.154*j,0,w-.86,.165,9.7-.721*j,0x66422a)
    }
    for(let s of [-1,1]){
      // Twin glazed entrance doors and masonry on the lower floor.
      for(let j of [-1,1]){
        box(.46*j,1.602,3.59*s,.9,2.637,.124,0x392919)
        box(.46*j,2.037,3.67*s,.697,1.344,.048,0xc0945b)
        box(.46*j,.875,3.67*s,.68,.75,.035,0x815333)
        cyl(.14*j,1.39,3.75*s,.033,.033,.436,brass,6)
        box(1.27*j,2.101,3.62*s,.16,.46,.133,0xffda8b)
        box(1.27*j,2.39,3.62*s,.24,.13,.216,steel)
      }
      for(let j=0;j<4;j++){
        for(let k=0;k<21;k++){
          const x=(k-10)*.798+(j%2)*.31
          if(abs(x)<1.38)continue
          box(x,.412+j*.233,s*3.512,.778,.208,.068,rng()>.55?0x958269:0x706456)
        }
      }
      for(let k=0;k<4;k++)for(let y of [2.14,4.81]){
        const z=(k-1.5)*1.661
        box(s*8.615,y,z,.12,1.89,1.3,0x352411)
        box(s*8.691,y,z,.048,1.725,1.158,k===1&&y>3?0xffdb91:0x46656d)
        box(s*8.74,y,z,.064,1.715,.056,wood)
        box(s*8.74,y+.414,z,.064,.063,1.16,wood)
      }
      for(let j=0;j<19;j++)box(s*9.48,3.81,j*.521-4.69,.064,1.04,.067,wood)
      box(s*9.48,4.33,0,.132,.12,d-.38,0x503b2a)
      box(0,3.22,s*5.13,w,.211,.168,0x503b2a)
      for(let i=0;i<9;i++)for(let y of [2.14,4.81]){
        if(i===4&&y<3)continue
        let x=(i-4)*1.8,z=s*(d/2-1.55)
        let lit=[2,5,6].includes(i)&&y>3
        box(x,y,z,1.49,1.948,.084,0x392c21)
        box(x,y,z+s*.044,1.318,1.775,.066,lit?0xffdb91:0x47636a)
        box(x,y,z+s*.111,.047,1.75,.045,wood)
        box(x,y+.439,z+s*.111,1.3,.06,.045,wood)
      }
      for(let i=0;i<=36;i++){
        const x=(i/36-.5)*w
        box(x,3.81,s*d*.48,.065,1.06,.069,wood)
      }
      box(0,4.33,s*d*.48,w,.12,.12,0x624328)
      for(let i=0;i<4;i++)box(0,.227-i*.08,s*(d/2+.37+i*.285),3.6,.18,.346,wood)
    }
  }
  for(let side of [-1,1]){
    for(let i=0;i<=n;i++){
      const x=(i/n-.5)*w,z=side*d*.48
      if(lodge&&i===4)continue
      box(x,h/2,z,.204,h,.206,wood)
      box(x,.63,z,.412,.765,.419,rock)
      for(let j of [-1,1])if(i+j>=0&&i+j<=n)rod(x,h-.98,z,x+j*.95,h-.1,z,.088,wood,4)
    }
    const a=.4,half=d/4+.355
    box(0,h,side*d*.48,w+.6,.235,.243,wood)
    box(0,h+half*Math.tan(a),side*half,w+1.25,.248,2*half/cos(a)+.08,0x39413f,0,side*a)
    box(0,h,side*half*2,w+1.345,.21,.193,0x68523b)
    for(let i=0;i<2*n+2;i++)box(((i+.5)/(2*n+2)-.5)*(w+1.25),h+half*Math.tan(a)+.13,side*half,.056,.055,2*half/cos(a),0x53605d,0,side*a)
    for(let u of [-1,1]){
      let x=u*(w/2+.474)
      box(x,h,0,.186,.216,d+1.14,wood)
      rod(x,h,side*d*.5,x,h+d*.21,0,.128,wood,6)
    }
  }
  return finish()
}
function station(dome){
  let {box,cyl,rod,add,finish}=model()
  const ceramic=0xd5d9d7,trim=0x8a979c,gold=0xc2883c,glass=0x142736
  const base=dome?4.35:1.95
  cyl(0,.35,0,base+.24,base+.65,1.16,steel,18)
  cyl(0,1.05,0,base,base,1.6,ceramic,18)
  cyl(0,1.16,0,base+.04,base+.04,.49,glass,18)
  cyl(0,1.81,0,base+.11,base+.11,.11,gold,18)
  add(new T.SphereGeometry(base,22,11,0,tau,0,PI/2),trim,0,1.81,0)
  for(let i=0;i<9;i++){
    let a=tau*i/9,x=sin(a)*base,z=cos(a)*base
    rod(x,.18,z,x,1.82,z,.085,ceramic)
    for(let j=0;j<8;j++){
      let t=j*PI/16,v=t+PI/16
      rod(x*cos(t),1.81+base*sin(t),z*cos(t),x*cos(v),1.81+base*sin(v),z*cos(v),.039,ceramic,4)
    }
  }
  box(0,1.26,base,1.55,2.51,1.83,trim)
  box(0,1.03,base+1.01,1.14,2.051,.21,glass)
  box(0,1.87,base+1.13,1.11,.125,.033,gold)
  if(dome)for(let s of [-1,1]){
    const x=s*6.23
    cyl(x,1.17,0,.991,.991,4.52,ceramic,12,0,PI/2)
    cyl(x,1.17,0,1,1,1.22,gold,12,0,PI/2)
    cyl(8.16*s,1.18,0,1.45,1.51,2.93,trim,12,0,PI/2)
    for(let k of [-1,1]){
      let z=3.15*k
      rod(x,0,z,x,2,z,.136,trim)
      for(let j=0;j<8;j++)for(let i=0;i<5;i++)box(x+.48*(j-3.5),2.1+.137*i,z+.328*(i-2),.454,.076,.332,0x263967,0,-.4)
    }
    rod(x,1,0,x,9.2,0,.045,steel)
    for(let j=0;j<7;j++)rod(x-.75,6.5+j*.29,0,x+.75,6.5+j*.29,0,.027,ceramic)
    cyl(x,9.2,0,.098,.098,.203,0xf75e24)
  }
  return finish()
}
function highrise(kind){
  const {box,cyl,finish}=model()
  const facade=[0x425973,0x47545e,0x786b5d][kind],edge=[0x8a9196,0x6b7c91,0x9c8e77][kind]
  function section(y,h,w){
    box(0,y+h/2,0,w,h,w,facade)
    box(0,y+h-.004,0,w+.011,.012,w+.011,edge)
    for(let s of [-1,1])for(let u of [-1,1])box(s*w*.491,y+h/2,u*w*.491,.033,h,.033,edge)
    for(let i=0;i<5;i++)box(0,y+h*(i+.4)/5,0,w+.007,.004,w+.007,edge)
  }
  if(kind===0)section(0,1,1)
  if(kind===1){section(0,.72,1);section(.72,.22,.77);section(.94,.102,.48)}
  if(kind===2){section(0,.35,1);section(.35,.61,.87);section(.96,.1,.71)}
  box(0,1.027,0,.47,.071,.49,0x4e555a)
  if(kind===2)cyl(0,1.148,0,.004,.016,.24,steel,4)
  return finish()
}
function facade(){
  const m=lit()
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vBuilding; varying float vAddress; varying vec3 vWall;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBuilding=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vAddress=instanceMatrix[3].x;
      vWall=normal;
    `)
    s.fragmentShader='varying vec3 vBuilding; varying float vAddress; varying vec3 vWall;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      if(abs(vWall.y)<.5){
        vec2 u=vec2(abs(vWall.x)>.5?vBuilding.z:vBuilding.x,vBuilding.y)/vec2(1.72,3.0);
        vec2 cell=floor(u);
        float pane=fract(sin(dot(cell,vec2(7.12,12.36))+vAddress)*2136.56);
        vec2 mask=abs(fract(u)-.5);
        float glazing=(1.-smoothstep(.37,.43,mask.x))*(1.-smoothstep(.24,.36,mask.y));
        vec3 mirror=mix(vec3(.026,.044,.071),vec3(.23,.36,.52),.4*pane+.6*smoothstep(9.,150.,vBuilding.y));
        if(pane>.91)mirror=vec3(.84,.63,.35);
        diffuseColor.rgb=mix(diffuseColor.rgb*1.31,mirror,glazing);
      }
    `)
  }
  return m
}
function objectModel(type){
  if(type==='cart')return cartBody()
  if(type==='dome'||type==='pod')return station(type==='dome')
  if(type==='clubhouse'||type==='shelter')return cabin(type==='clubhouse')
  let {add,box,cyl,rod,finish}=model()
  if(type==='cactus'){
    cyl(0,.46,0,.068,.083,.92,0x678045,12)
    for(let s of [-1,1]){
      rod(0,.41+s*.095,0,.172*s,.48+s*.095,0,.053,0x49663b,9)
      rod(.172*s,.48+s*.095,0,.199*s,.775+s*.07,0,.052,0x6b864c,9)
      add(new T.SphereGeometry(.051,9,5),0x769254,.199*s,.775+s*.07,0)
    }
    add(new T.SphereGeometry(.068,12,5),0x80944d,0,.919,0)
    for(let i=0;i<9;i++)rod(.082*cos(i*tau/9),0,.082*sin(i*tau/9),.067*cos(i*tau/9),.926,.067*sin(i*tau/9),.008,0x95a055,4)
  }else if(type==='palmFar'){
    rod(0,0,0,.122,.84,0,.017,0x916b46,5,.014)
    for(let j=0;j<11;j++){
      let a=2.4*j,span=.336+.042*sin(j),lift=.13+.074*cos(j)
      let p=(t,w)=>V(.122+cos(a)*span*t-sin(a)*w,.83+lift*t*3-.452*t*t-abs(w)*.59,sin(a)*span*t+cos(a)*w)
      for(let i=0;i<4;i++){
        let t=i/4,w=.045*sin((.13+t*.84)*PI)
        let g=new T.BufferGeometry().setFromPoints([p(t,-w),p(t,w),p(t+.26,-w*.83),p(t+.26,w*.83)])
        g.setIndex([0,1,2,2,1,3]);g.computeVertexNormals()
        add(g,[0x487531,0x628c39,0x779740][j%3],0,0,0)
      }
    }
  }else if(type==='palm'){
    for(let j=0;j<10;j++)rod(.122*(j/10)**2,.084*j,0,.122*((j+1)/10)**2,.084*(j+1),0,.017,0x987047,7,.0135)
    for(let j=0;j<13;j++){
      let a=2.4*j,span=.336+.042*sin(j),lift=.13+.074*cos(j)
      let p=(t,w)=>V(.122+cos(a)*span*t-sin(a)*w,.83+lift*t*3-.452*t*t-abs(w)*.59,sin(a)*span*t+cos(a)*w)
      for(let i=0;i<12;i++){
        let t=i/12, h=p(t,0),u=p(t+1/12,0),w=.048*sin((.13+t*.84)*PI)
        if(i%2===0)rod(h.x,h.y,h.z,...p(t+1/6,0).toArray(),.004,0x82934b,3)
        for(let s of [-1,1]){
          let v=p(t+.117,s*w),z=p(t+.195,s*w*.9)
          let g=new T.BufferGeometry().setFromPoints([h,u,v,z]);g.setIndex(s>0?[0,2,1,2,3,1]:[0,1,2,2,1,3]);g.computeVertexNormals()
          add(g,[0x487531,0x628c39,0x779740][j%3],0,0,0)
        }
      }
    }
  }else if(type==='bridge'){
    for(let j of [-1,1]){
      const x=j*2.39
      box(x,.938,0,.178,.124,18.08,wood)
      box(x,.381,0,.119,.111,18,wood)
      box(x,-.218,0,.275,.435,18,wood)
      for(let i=-4;i<=4;i++){
        box(x,-.731,2.13*i,.176,3.802,.176,wood)
        box(x,1.153,2.13*i,.201,.067,.201,brass)
        if(i<4)rod(x,.39,2.13*i,x,.94,2.13*(i+1),.042,wood,4)
      }
    }
  }else if(type==='fence'){
    for(let x of [-1.4,1.4]){
      box(x,.427,0,.129,1.364,.129,wood)
      box(x,1.12,0,.145,.04,.145,brass)
    }
    for(let y of [.356,.912])box(0,y,.057,3.04,.118,.099,0xa98255)
  }else if(type==='target'){
    for(let i=0;i<5;i++)cyl(0,1.218,.033*i,1.19-i*.238,1.19-i*.238,i?.041:.14,i%2?white:0xcc3423,32,0,PI/2)
    for(let s of [-1,1])box(.511*s,.549,-.113,.106,1.408,.118,wood)
  }else if(type==='foam'){
    for(let i=0;i<17;i++)add(new T.IcosahedronGeometry(i?.46:.99,1),i%2?0xcef5ec:0xfffdec,i?.74*cos(i*2.41):0,.34+.686*abs(cos(i)),i?.68*sin(i*2.41):0)
  }else if(type==='rail'||type==='spinner'){
    box(0,.13,0,1,.401,.31,0x143d39)
    box(0,.287,0,1,.14,.33,type==='spinner'?0xff7e31:0xf9e29e)
    for(let s of [-1,1])box(.45*s,.156,0,.072,.398,.338,0xf7f0d0)
    if(type==='spinner'){
      cyl(0,.433,0,.284,.243,.365,steel,12)
      cyl(0,.651,0,.247,.281,.113,brass,12)
    }
  }else if(type==='ramp'){
    box(0,.468,0,3.38,.155,4.121,wood,0,.259)
    for(let i=0;i<9;i++)box(0,.555+i*.115-.46,1.73-.43*i,3.32,.047,.076,brass,0,.259)
    for(let j of [-1,1])box(1.41*j,.5,-1.796,.208,1,.188,wood)
  }else if(type==='sprinkler'){
    cyl(0,.114,0,.049,.121,.265,steel)
    cyl(0,.269,0,.068,.054,.048,brass)
    cyl(0,.303,0,.022,.022,.31,0x31513e,8,PI/2)
  }else if(type==='marker'){
    box(0,.053,0,.279,.135,.116,0x124230)
    box(0,.115,0,.296,.027,.122,brass)
    for(let s of [-1,1])box(.085*s,.057,.059,.018,.068,.008,white,.46)
  }else if(type==='slat')box(0,0,0,1,.107,.18,wood)
  else if(type==='chip')add(new T.IcosahedronGeometry(.5),0x786144,0,0,0)
  else if(type==='twig'){
    rod(-.5,.025,0,.18,.078,.033,.046,0x675039,6,.034)
    rod(.18,.078,.033,.5,.051,-.045,.034,0x5a472f,6,.016)
    rod(.04,.057,.017,.29,.082,.24,.026,0x745533,6,.011)
  }else if(type==='wheel'){
    add(new T.TorusGeometry(.155,.079,5,14),0x25282b,0,.052,0,PI/2)
    cyl(0,.066,0,.084,.084,.076,steel)
  }
  let g=finish()
  if(type==='spinner'){
    // Preserve the round hub even though mini and trick bars have different lengths.
    const p=g.attributes.position
    for(let i=4*24;i<p.count;i++)p.setX(i,p.getX(i)/4.3)
  }
  return g
}

// The tree atlas contains three slices from the front, three from the side,
// and two looking down. All views occupy the same local coordinate system.
function twigs(points,name){
  // Rebuild a 3D crown at the source model's sampled twig positions.
  const data=atob(points),rand=random('Crown:'+name)
  let broad=['oak','acacia','shrub'].includes(name),uv=[],p=[],n=[],i=[],colors=[]
  let size=({pine:.082,spruce:.11,fir:.079,acacia:.142,oak:.148,shrub:.225})[name]
  const axis=V(),up=V(),normal=V()
  for(let j=0;j<data.length;j+=3){
    const x=(data.charCodeAt(j)-128)/192,y=data.charCodeAt(j+1)/255,z=(data.charCodeAt(j+2)-128)/192
    let a=Math.atan2(x,z)+2.3*(rand()-.5),e=(rand()-.41)*1.82
    let tile=broad?(rand()<.5?1:2):(rand()<.66?0:3)
    let len=size*(.72+rand()*.6),width=len*(broad?.66:.86)
    let dx=sin(a),dz=cos(a),k=p.length/3
    up.set(dx*cos(e),sin(e),dz*cos(e))
    axis.set(dz,0,-dx).applyAxisAngle(up,(rand()-.5)*2.88)
    normal.set(x,.17+y*.15,z).normalize()
    let light=(.57+.64*rand())*(.43+.56*y+.57*hypot(x,z))
    for(let [s,t] of [[0,0],[1,0],[1,1],[0,1]]){
      let q=(s-.5)*width,r=(t-.448)*len
      p.push(x+q*axis.x+r*up.x,y+q*axis.y+r*up.y,z+q*axis.z+r*up.z)
      n.push(normal.x,normal.y,normal.z)
      colors.push(light*1.27,light*1.32,light*1.28)
      let u=broad?(tile===1?t:1-t):s,v=broad?s:t
      uv.push(((tile%2)+.01+.98*u)*.5,((tile<2?1:0)+.01+.98*v)*.5)
    }
    i.push(k,k+1,k+2,k,k+2,k+3)
  }
  let g=new T.BufferGeometry()
  for(let [name,array,d] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',colors,3]])g.setAttribute(name,new T.Float32BufferAttribute(array,d))
  return g.setIndex(i)
}
function canopy(width,far){
  let pos=[],norm=[],uv=[],ii=[],faces=[]
  for(let i of far?[1,4,6]:[0,1,2,3,4,5,6,7]){
    let k=pos.length/3
    for(let [s,t] of [[0,0],[1,0],[1,1],[0,1]]){
      let h=(s-.5)*width,b=(1-i%3)*width/3
      const [x,y,z]=i<3?[h,t,b]:i<6?[b,t,-h]:[h,i===6?.75:.25,(.5-t)*width]
      pos.push(x,y,z)
      norm.push(x/width,.48+.36*y,z/width)
      faces.push(...(i<3?[0,0,1]:i<6?[1,0,0]:[0,1,0]))
      uv.push((i%4+.005+s*.99)/4,(floor(i/4)+.004+.992*t)/2)
    }
    ii.push(k,k+1,k+2,k,k+2,k+3)
  }
  const g=new T.BufferGeometry()
  for(let [key,a,d] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['sliceAxis',faces,3]])g.setAttribute(key,new T.Float32BufferAttribute(a,d))
  g.setIndex(ii);g.normalizeNormals()
  return g
}
function foliage(tex,time,winter,detail=false){
  const m=new T.MeshLambertMaterial({map:tex,side:T.DoubleSide,alphaTest:detail?.34:.25,vertexColors:detail})
  m.onBeforeCompile=s=>{
    s.uniforms.gust=time
    s.vertexShader='uniform float gust;\n'+(detail?'':'attribute vec3 sliceAxis; varying vec3 vSlice;\n')+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=instanceMatrix[3].x*.3 + instanceMatrix[3].z*.17;
      transformed.x+=.006*position.y*position.y*sin(gust*1.6+phase);
      transformed.z+=.002*position.y*sin(gust*3.2+phase);
      ${detail?'':'vSlice=mat3(viewMatrix)*mat3(instanceMatrix)*sliceAxis;'}
    `)
    // Fade grazing slices so looking horizontally through a crown cannot expose the zenith cards.
    let alpha=detail?'':`
      float facing=abs(dot(normalize(vSlice),normalize(vViewPosition)));
      diffuseColor.a*=smoothstep(.15,.48,facing);
    `
    s.fragmentShader=(detail?'':'varying vec3 vSlice;\n')+s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')
      .replace('#include <map_fragment>','#include <map_fragment>\n'+alpha+'diffuseColor.rgb *= vec3(1.08,1.32,1.38);'+
        (winter?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.93,.99),smoothstep(.08,.32,diffuseColor.g));':''))
  }
  m.customProgramCacheKey=()=>String(winter)+':'+String(detail)
  return m
}
const collection=new Map()
let loadedModels
function loadModels(){
  return loadedModels??=new GLTFLoader().loadAsync(url('.glb')).then(({scene})=>{
    let models={points:scene.userData.leafPoints}
    for(let o of scene.children){
      let g=o.geometry
      if(trees[o.name])g.scale(...Array(3).fill(1/trees[o.name][2]))
      if(['rock','stone','farBoulder'].includes(o.name)){
        g.computeBoundingBox()
        let size=g.boundingBox.getSize(V()),center=g.boundingBox.getCenter(V())
        g.translate(-center.x,-g.boundingBox.min.y,-center.z).scale(1/size.x,1/size.y,1/size.z)
      }
      if(o.material.normalScale)o.material.normalScale.multiplyScalar(.72)
      o.material.side=T.DoubleSide
      models[o.name]=[g,o.material]
    }
    return models
  })
}
function loadImage(key){
  let urlKey=url('-'+(key==='twigs'?'twigs':trees[key][0])+'.webp')
  if(!collection.has(key))collection.set(key,new T.TextureLoader().loadAsync(urlKey).then(t=>{
    t.colorSpace=T.SRGBColorSpace
    t.anisotropy=2
    return t
  }))
  return collection.get(key)
}
const profiles={ // geometry width, height and depth of a standard-sized instance
  bench:[1.39,.92,.56], cart:[1.24,1.86,2.21], barrel:[.645,.93,.645], target:[2.38,2.41,.28],
  dome:[18,6.2,9.3],pod:[4.1,3.8,4.1],clubhouse:[19,8.7,10],shelter:[5.5,3.7,3.8],fence:[3.05,1.15,.18],bridge:[5,1.2,18],
  marker:[.31,.14,.123],sprinkler:[.24,.34,.24],foam:[2.25,1.79,2.25],ramp:[3.4,1.08,4.1],
  spinner:[1,.34,.34],rail:[1,.34,.34],tower:[1,1.2,1],twig:[1,.112,.22],wheel:[.46,.17,.46],slat:[1,.107,.18],chip:[.5,.5,.5]
}
const metallic=new Set(['cart','bench','sprinkler','barrel','spinner'])
const fragile=new Set(['barrel','target','bench','foam','fence','bush','seed','sprinkler','rail','marker','slat','chip','spinner','ramp'])
export function createScenery(scene,c,{seed='Aspen',theme=0,mode='classic',quality=1}={}){
  const rand=random(seed+'/scenery/'+theme),pick=a=>a[floor(rand()*a.length)],range=(a,b)=>a+rand()*(b-a)
  const root=new T.Group()
  root.name='Course scenery'
  scene.add(root)
  const mini=mode==='mini',dry=theme===2||theme===9,moon=theme===11,frozen=theme===6,coast=[3,4,7].includes(theme)
  const L=c.length,objects=[],catalog={},batches=new Map(),placements=new Map(),moving=new Set(),clock={value:0}
  const shape=new T.Object3D(),normalColor=new T.Color(),twist=new T.Quaternion(),matrix=new T.Matrix4()
  const cache=new Map(),grid=new Map(),changes=new Set(),wanted=new Set()
  const direction=V(),lastDirection=V(),lastCamera=V(1e5,1e5,1e5),plane=new T.Frustum(),sphere=new T.Sphere()
  const contact=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  contact.frustumCulled=false;root.add(contact)
  let serial=0,turn=0,initial=[],dirty=true,loaded=false,dead=false,gridDirty=true,shadeDirty=true,subtime=0
  const key=(x,z)=>floor(x/10)+floor(z/10)*1024
  function bounds(o){
    return o.fall!=null?o.h+o.r:o.type==='tree'||o.type==='bush'||o.type==='seed'?o.crown:hypot(o.w,o.d)*.5
  }
  function indexGrid(){
    grid.clear()
    for(let o of objects)if(o.active&&o.type!=='tower'&&!o.ornament){
      let a=bounds(o)+1.36
      for(let i=floor((o.x-a)/10);i<=floor((o.x+a)/10);i++)for(let j=floor((o.z-a)/10);j<=floor((o.z+a)/10);j++){
        let k=i+j*1024
        if(!grid.has(k))grid.set(k,[])
        grid.get(k).push(o)
      }
    }
    gridDirty=false
  }
  function make(type,x,z,heading=0,params={}){
    let name=params.name||(moon&&type==='shelter'?'pod':moon&&type==='clubhouse'?'dome':type),w=1,h=1,d=1,r=.5,sx=1,sy=1,sz=1,tint=0xffffff,y=c.height(x,z),crown=0
    if(type==='tree'||type==='bush'||type==='seed'){
      name=params.name||(type==='tree'?dry?'cactus':coast?'palm':'fir':'shrub')
      h=params.h??(type==='tree'?11:1.76)
      let diameter=h*(trees[name]?.[1]??.51)*(params.spread??1)
      sx=sz=h*(params.spread??1);sy=h
      w=d=diameter
      r=h*(name==='oak'||name==='acacia'?.034:name==='cactus'?.072:name==='spruce'?.022:.016)
      crown=diameter*.416
      tint=['fir','pine','spruce'].includes(name)?0xc5e1dc:name==='shrub'?0xc1dc91:0xd4edd2
    }else if(type==='rock'||type==='boulder'){
      name=params.name||'rock'
      r=params.r??1.27;w=sx=2*r;d=sz=params.d??2*r;h=sy=params.h??2*r
      tint=dry?0xffb289:theme===7?0x655d5a:moon?0x9c9c9e:0xe7e2dd
    }else{
      ;[w,h,d]=profiles[name]
      sx=params.sx??(name==='bench'?1.2:1);sy=params.sy??1;sz=params.sz??1
      w*=sx;h*=sy;d*=sz
      r=max(w,d)*.5
    }
    if(trees[name])wanted.add(name)
    let o={id:objects.length,type,name,x,y,z,r,h,w,d,crown,sx,sy,sz,yaw:-heading,active:true,tint,...params}
    o.shade=type==='tree'||type==='bush'||type==='seed'||type==='rock'||type==='boulder'||type==='cart'||type==='clubhouse'||type==='shelter'||type==='bench'
    objects.push(o)
    dirty=gridDirty=shadeDirty=true
    return o
  }
  function populate(){
    // Keep a line toward the pin as well as a route following the dogleg.
    let noPlant=(x,z,r=0)=>{
      if(abs(x)<3+r&&z<5&&z>-L-12)return true
      if(abs(x)<16+r&&z>=3&&z<=32&&!mini)return true
      if(abs(x+32)<17+r&&z+L<-1+r&&z+L>-30-r&&!mini)return true
      if(hypot(x,z)<7+r||hypot(x,z+L)<(mini?6:16)+r)return true
      if(abs(x-c.center(z))<c.width(z)+r&&z<3&&z>-L)return true
      if(abs(x-c.path(z))<2.6+r)return true
      return ['green','fairway','concrete','bridge','sand','water','ice','mud'].includes(c.surface(x,z))
    }
    const R=mini?38:120,margin=mini?24:61
    const treesPer1000=[14,20,4,3,12,15,13,5,1.8,4.2,8,0][theme]
    let area=2*R*(L+2*margin)
    const centerGroups=Array.from({length:Math.ceil(area/950)},()=>[range(-R,R),range(-L-margin,margin)])
    const space=new Set()
    function location(){
      if(rand()<.43)return [range(-R,R),range(-L-margin,margin)]
      let [x,z]=pick(centerGroups)
      return [x+range(-11,11),z+range(-11,11)]
    }
    function tree(x,z,near=false){
      let name=pick([
        ['fir','pine','spruce','spruce','fir','oak'],['fir','oak','spruce','oak','pine'],
        ['cactus'],['acacia','pine'],['palm','palm','acacia','oak'],['fir','spruce','pine','spruce'],
        ['fir','fir','spruce','pine'],['palm','acacia'],['oak','acacia'],['cactus'],['oak','pine','spruce'],['spruce']
      ][theme])
      let h=({cactus:3.2,acacia:5.4,oak:11.1,palm:11.8,fir:17.3,pine:15.2,spruce:9.1})[name]*range(.55,1.31)
      if(near)h*=.8
      let palette={oak:[0xf8de86,0xa6d299,0xcde06b],fir:[0xb5d8cc,0xd3efd7,0xb6e5ec],pine:[0xe2eed4,0xc2e2d0],spruce:[0xfffdd9,0xd8f9f6,0xc2eac6],acacia:[0xe2ff95,0xd7f49b]}
      make('tree',x,z,range(0,tau),{name,h,spread:range(.84,1.135),tint:palette[name]?pick(palette[name]):0xffffff,lean:range(-.058,.058)})
    }
    for(let i=0;i<area*treesPer1000/1000;i++){
      const [x,z]=location(),k=floor(x/3.2)+1024*floor(z/3.2)
      if(abs(x)>R||space.has(k)||noPlant(x,z,1.62)||c.height(x,z)<.2)continue
      tree(x,z);space.add(k)
    }
    for(let j of [-1,1])if(!moon&&theme!==8){
      for(let d of [9,16,32]){
        let z=-d+range(-1.4,1.4),x=c.center(z)+j*(c.width(z)+range(3.1,6))
        if(!noPlant(x,z,1.2))tree(x,z,true)
      }
    }
    const density=moon||dry||theme===7?4:2
    for(let i=0;i<area*density/1000;i++){
      let [x,z]=location(),large=abs(x)>46||z<-L-22
      if(abs(x)>R||noPlant(x,z,1))continue
      let rad=range(.48,large?4.5:2.05)*(dry?1.41:1)
      for(let j=0;j<3;j++){
        let r=rad*(j?range(.22,.61):1),X=x+(j?range(-rad,rad)*1.42:0),Z=z+(j?range(-rad,rad):0)
        if(noPlant(X,Z,r*.58))continue
        make('rock',X,Z,range(0,tau),{name:j?'stone':'rock',r,h:r*range(1.07,large&&dry?3.67:1.81),d:r*range(1.63,2.6)})
      }
    }
    if(!moon)for(let i=0;i<area*.005;i++){
      let [x,z]=location()
      if(abs(x)>R||noPlant(x,z,.4))continue
      let h=range(.56,2.24)*(dry||theme===8?.61:1)
      make('bush',x,z,range(0,tau),{name:'shrub',h,spread:range(1.15,1.62),tint:dry?0xfbd69a:theme===8?0xf1c6e6:pick([0xbbe07f,0xfff382,0xebbb56,0xc6efb1])})
    }
    if(theme===10){
      for(let i=0;i<68;i++){
        const x=i<46?range(-400,400):(i%2?1:-1)*range(160,260),z=i<46?-L-range(134,308):range(-L,64)
        make('tower',x,z,range(-.22,.22),{variant:i%3,y:-20,sx:range(16,41),sy:range(52,i%7?121:174),sz:range(20,43),tint:pick([0xc5d5fd,0xecebf5,0xcbe2df])})
      }
    }
    if(!mini){
      make('clubhouse',-32,-L-21)
      make('cart',-23,-L-14,-.58)
      make('bench',-27,-L-14)
      make('bench',-37,-L-14)
      for(let i of [0,1,2,5,6,7])make('fence',-21.5-i*3,-L-12.8)
      for(let {x,y,z,length,heading} of c.crossings||[])make('bridge',x,z,heading,{y,sz:length/18})
      let pathSide=c.path(0)>0?1:-1
      make('cart',pathSide*6.3,1.91,.22*pathSide)
      make('bench',-pathSide*7.6,1.2,-pathSide*1.1)
      for(let i=0;i<floor(L/95);i++){
        let z=-55-i*95,x=c.path(z)
        if(c.surface(x,z)==='concrete'){
          make('cart',x,z,Math.atan2(c.path(z-1)-x,1))
          let sx=x+pathSide*5
          if(c.surface(sx,z)!=='water')make(i%2?'bench':'shelter',sx,z,pathSide*1.57)
        }
      }
      for(let i=16;i<L-20;i+=34)for(let j of [-1,1]){
        let x=c.center(-i)+j*(c.width(-i)+.7)
        if(['rough','fairway'].includes(c.surface(x,-i)))make('sprinkler',x,-i)
      }
    }
    for(let j of [-1,1])make('marker',j*(mini?1.32:2.54),-.14,0,{ornament:true})
    if(mode==='demolition'){
      for(let i=0;i<max(4,floor(L/35));i++){
        let z=-(i+1)*L/(max(4,floor(L/35))+1),x=c.center(z)+(i%2?1:-1)*range(4,9)
        if(c.surface(x,z)==='water')x=c.center(z)
        make('target',x,z,0,{target:true})
        for(let j of [-1,1])make('barrel',x+1.43*j,z+.76,0,{target:true})
      }
    }
    if(mini||mode==='trick'){
      for(let j of [-1,1]){
        let px,pz
        for(let i=1;i<=L+3;i+=2){
          let z=3-i,x=c.center(z)+j*(mini?min(5.2,c.width(z)+.92):c.width(z)+2)
          if(px!==undefined){
            let a=(px+x)/2,b=(pz+z)/2
            if(c.surface(a,b)!=='water'&&(mini||i%13<10))make('rail',a,b,Math.atan2(z-pz,x-px),{sx:hypot(x-px,z-pz)+.07,sy:mini?1.15:3.4})
          }
          px=x;pz=z
        }
      }
      let z=-L*.337,x=c.center(z)
      make('spinner',x,z,.68,{sx:mini?4.3:9,sy:mini?1.2:6.5,speed:mini?.87:.61})
      if(!mini){
        make('ramp',x,z+8,0,{sx:1.44,sy:2.8,sz:2.74})
        for(let j of [-1,1])make('rock',c.center(-L*.64)+j*5.2,-L*.64,0,{r:3.25,h:11.8,d:5.21})
      }else make('ramp',c.center(-L*.629)+1.46,-L*.629,-.15,{sx:.56,sy:.46,sz:.62})
    }
  }
  populate()
  initial=objects.map(o=>({...o}))
  indexGrid()
  // Broad phase is queried by both live and preview physics. No mutation here.
  function collide(x,y,z,r=.026,ignore=null){
    if(gridDirty)indexGrid()
    let list=grid.get(key(x,z))
    if(!list)return null
    for(let object of list){
      let o=object
      if(!o.active||o===ignore)continue
      const dx=x-o.x,dz=z-o.z,dy=y-o.y
      let nx=dx,nz=dz,ny=0,hit=false
      if(o.type==='tree'&&o.fall!=null){
        let a=o.angle,b=o.fall,ax=sin(a)*sin(b),az=-cos(a)*sin(b),ay=cos(b)
        const ground=dy-sin(b)*o.r*.65
        let t=clamp(dx*ax+ground*ay+dz*az,0,o.h*.97)
        nx=dx-ax*t;ny=ground-ay*t;nz=dz-az*t
        let radius=r+max(o.r*.87,t>o.h*.55?o.crown*.33:0)
        hit=nx*nx+ny*ny+nz*nz<radius*radius
      }else{
        if(dy>o.h+r||dy<-.45-r)continue
        if(o.type==='tree'){
          let f=dy/o.h
          nx-=sin(o.lean||0)*dy*cos(o.yaw)
          nz+=sin(o.lean||0)*dy*sin(o.yaw)
          let ring=o.r*max(.45,1.15-f)
          if(o.name==='palm'){nx-=.122*o.sx*f*f*cos(o.yaw);nz+=.122*o.sx*f*f*sin(o.yaw)}
          const low=({palm:.64,oak:.29,cactus:.48,spruce:.12,acacia:.215})[o.name]??.32
          if(f>low){
            ring=max(ring,o.crown*(o.name==='spruce'?1-(f-low)*.81:sin(PI*(f-low)/(1-low))*.78))
            ny=(f-.65)*ring
          }
          hit=nx*nx+nz*nz<(ring+r)**2
        }else{
          const theta=o.type==='spinner'?o.yaw+o.speed*clock.value:o.yaw,co=cos(theta),si=sin(theta),u=co*dx-si*dz,v=si*dx+co*dz
          let a=o.w*.5+r,b=o.h*.5+r,d=o.d*.5+r
          if(abs(u)>a||abs(v)>d)continue
          let X=0,Z=0
          if(o.type==='rock'||o.type==='boulder'||o.type==='seed'||o.type==='bush'||o.type==='foam'){
            const Y=dy-o.h*.406
            hit=(u/a)**2+(v/d)**2+(Y/(b*1.17))**2<1
            X=u/(a*a);Z=v/(d*d);ny=Y/(b*b*1.37)
          }else if(o.type==='ramp'){
            let k=o.h/o.d
            if(dy>o.h*.5-v*k+r)continue
            hit=true
            if(v<-d+.11&&dy<o.h-.16)Z=-1
            else if(abs(u)>a-.075&&dy<o.h*.5-v*k-.1)X=Math.sign(u)
            else{ny=1;Z=k}
          }else{
            if(o.type==='bridge'&&abs(u)<2.25-r)continue
            if(o.name==='shelter'&&dy>.3&&dy<2.41&&abs(u)<2.37-r)continue
            if(o.type==='bridge'){X=Math.sign(abs(u)-2.395)*Math.sign(u)}
            else if(o.h-dy<min(a-abs(u),d-abs(v))&&dy>o.h-.13)ny=1
            else if(a-abs(u)<d-abs(v))X=u<0?-1:1
            else Z=v<0?-1:1
            hit=true
          }
          nx=co*X+si*Z;nz=-si*X+co*Z
        }
      }
      if(hit){
        let s=sqrt(nx*nx+ny*ny+nz*nz)
        return s>1e-8?{object,nx:nx/s,ny:ny/s,nz:nz/s}:{object,nx:0,ny:1,nz:0}
      }
    }
    return null
  }
  const wake=(o,vx,vz,vy,spin=2)=>{
    o.vx=vx;o.vz=vz;o.vy=vy;o.spin=spin;o.age=0
    moving.add(o);changes.add(o.id)
    gridDirty=dirty=shadeDirty=true
  }
  function place(type,x,z,heading=0){
    const pr=random(seed+':'+(serial++)+':'+type)
    if(type==='seed'){
      let row
      for(let j=-2;j<=2;j++){
        let X=x+cos(heading)*1.19*j,Z=z+sin(heading)*1.19*j
        let o=make('seed',X,Z,pr()*tau,{name:'shrub',h:2.05+pr()*.72,spread:1.32,expires:turn+4,grow:0})
        moving.add(o)
        if(!j)row=o
      }
      return row
    }
    if(type==='foam')return make(type,x,z,heading,{expires:turn+4})
    if(type==='boulder'){
      let o=make(type,x,z,heading,{r:1.3,h:2.6,d:2.6,rot:0})
      wake(o,9.6*sin(heading),-9.6*cos(heading),1.62)
      return o
    }
    if(type==='rock')return make(type,x,z,heading,{r:1.54,h:2.36,d:3.01})
    if(type==='tree'||type==='bush')return make(type,x,z,heading,{name:type==='bush'?'shrub':dry?'cactus':coast?'palm':'fir',h:type==='bush'?1.6:dry?3.65:10+pr()*3.9})
    return make(profiles[type]?type:'bench',x,z,heading,{target:type==='target'||type==='barrel'})
  }
  function add(type,x,z,heading=0){
    const o=place(type,x,z,heading)
    if(!o.expires&&type!=='boulder')o.initial={...o}
    return o
  }
  function collapse(o,angle,pr){
    moving.delete(o);changes.add(o.id)
    if(o.type==='tree'&&o.fall==null){
      o.fall=.03;o.angle=angle;o.av=.33;o.lean=0;o.y=c.height(o.x,o.z)
      // A falling trunk pivots around its roots and settles at the first rise.
      let a=PI*.61
      for(let k=1;k<=8;k++){
        let t=.88*o.h*k/8
        let delta=c.height(o.x+t*sin(angle),o.z-t*cos(angle))-o.y
        let r=k>4?min(o.r*.41,o.crown*.085):0
        a=min(a,Math.acos(clamp((delta+r)/t,-.31,.62)))
      }
      o.limit=a;moving.add(o)
    }else{
      o.active=false
      if(o.type==='bridge')c.deform('unbridge',o.x,o.z,-o.yaw,o.d/2,1)
    }
    const stone=o.type==='rock'||o.type==='boulder',wooden=!stone&&o.type!=='bush'&&o.type!=='seed'
    const count=o.type==='bridge'?24:o.type==='clubhouse'?21:wooden?5:4
    if(o.ornament)return
    for(let i=0;i<count&&moving.size<68;i++){
      const a=angle+(pr()-.5)*4.32,s=1.2+pr()*3.84
      const x=o.x+(pr()-.5)*min(o.w,7),z=o.z+(pr()-.5)*min(o.d,18)
      let sy=.64+pr()*1.21
      let part=o.type==='tree'?'twig':o.type==='cart'&&i<4?'wheel':wooden?'slat':'chip'
      let chip=make(part,x,z,a,{
        y:o.y+.2+pr()*min(2.56,o.h),sx:part==='slat'?.34+pr()*min(2.24,o.w):sy,sy,sz:sy,
        tint:stone?0xc3ccc9:wooden?0xf4ddbd:0x98ee69,source:o.id,ornament:true,born:serial
      })
      // Recycle settled fragments first. Gameplay obstacles never use these slots.
      if(chip.id>=initial.length+160){
        let oldest=null
        for(let j=initial.length;j<chip.id;j++){
          let item=objects[j]
          if(item.source!=null&&!moving.has(item)&&item.born!==serial&&(!oldest||item.born<oldest.born))oldest=item
        }
        if(oldest){objects.pop();chip.id=oldest.id;objects[chip.id]=chip}
      }
      wake(chip,s*sin(a),-s*cos(a),1+pr()*4.7,3.5+pr()*6.5)
    }
  }
  function impact(type,x,z,radius=5,heading=0){
    const pr=random([seed,serial++,x,z,type].join('|'))
    let score=0,n=objects.length
    for(let i=0;i<n;i++){
      let o=objects[i]
      if(o.type==='tower'||o.type==='marker'||o.born===serial)continue
      let d=hypot(o.x-x,o.z-z),reach=radius+(o.type==='bridge'?o.d/2:o.r)
      if(o.fall!=null){
        const dx=x-o.x,dz=z-o.z,fx=sin(o.angle),fz=-cos(o.angle)
        const t=clamp(dx*fx+dz*fz,0,o.h*sin(o.fall))
        d=hypot(dx-t*fx,dz-t*fz)
      }
      if(d>max(reach,radius*1.5+2+o.r))continue
      if(o.shade)shadeSlot.delete(o.id)
      if(type==='repair'&&d<reach){
        if(o.source!=null){o.active=false;moving.delete(o);continue}
        if(o.initial||i<initial.length&&changes.has(i)){
          moving.delete(o)
          o=objects[i]=o.initial?{...o.initial,initial:o.initial}:{...initial[i]}
          if(i<initial.length)changes.delete(i)
          if(o.type==='bridge'&&c.surface(o.x,o.z)!=='bridge'){
            let state=c.snapshot()
            state.edits.push({type:'bridge',x:o.x,z:o.z,r:o.d/2,heading:-o.yaw,bound:o.d/2+4,level:o.y,strength:1})
            c.restore(state)
          }
        }
      }
      if(!o.active)continue
      if(o.type==='bridge'&&abs(x-o.x)>radius+2.5)continue
      let angle=d<.001?heading:Math.atan2(o.x-x,z-o.z)
      if(d<reach){
        const destroy=(['shockwave','crater','drill','split'].includes(type)||(type==='heavy'&&fragile.has(o.type))||(type==='earth'&&fragile.has(o.type)))
        if(destroy){
          collapse(o,angle,pr)
          if(mode==='demolition'?o.target:!o.ornament)score++
          continue
        }
        if((type==='magnet'&&metallic.has(o.type)||type==='repulsion')&&!['clubhouse','tower','bridge','tree','shelter'].includes(o.type)){
          let force=type==='magnet'?-min(13,d*2.15):4.3+6.2*(1-d/reach)
          wake(o,sin(angle)*force,-cos(angle)*force,type==='magnet'?.48:2.3)
        }
      }
      if(!moving.has(o)&&o.type!=='bridge'){
        let y=c.height(o.x,o.z)
        if(o.y!==y){o.y=y;changes.add(o.id)}
      }
    }
    dirty=gridDirty=shadeDirty=true
    return score
  }
  function animate(dt){
    if(!moving.size)return
    for(let o of moving){
      if(!o.active){moving.delete(o);continue}
      if(o.grow!=null&&o.grow<1){
        o.grow=min(1,o.grow+dt*2.4)
        if(o.grow>=1) moving.delete(o)
      }else if(o.fall!=null){
        o.av+=dt*(moon?1.62:9.81)*1.5/max(2,o.h)*sin(o.fall)
        o.fall+=dt*o.av
        if(o.fall>=o.limit){
          o.fall=o.limit
          if(o.av>.36)o.av*=-.19
          else{o.av=0;moving.delete(o)}
        }
      }else{
        o.age+=dt
        let roll=o.type==='boulder'
        let speed=hypot(o.vx,o.vz)
        o.x+=o.vx*dt;o.z+=o.vz*dt
        o.vy-=dt*(moon?1.62:9.81);o.y+=o.vy*dt
        let h=c.height(o.x,o.z)
        if(o.y<=h){
          let slopeX=c.height(o.x+.5,o.z)-c.height(o.x-.5,o.z),slopeZ=c.height(o.x,o.z+.5)-c.height(o.x,o.z-.5)
          let friction=roll?1.64:6.4,drag=max(0,1-dt*friction/(speed+.0001))
          o.vx=(o.vx-5.5*slopeX*dt)*drag;o.vz=(o.vz-5.5*slopeZ*dt)*drag
          o.y=h
          o.vy=o.vy<-.84?-o.vy*.29:0
          if(c.surface(o.x,o.z)==='water'){if(o.type!=='slat')o.active=false;moving.delete(o)}
          if(speed<.12&&o.vy<.25){moving.delete(o);o.vx=o.vz=o.vy=0}
        }
        if(roll&&o.active){
          // Bounce off obstacles instead of passing through them.
          if(speed>.2&&o.age>=(o.probe||0)){
            const contact=collide(o.x,o.y+o.r,o.z,o.r,o)
            o.probe=o.age+.05
            if(contact){
              const {nx,ny,nz}=contact,hit=o.vx*nx+o.vz*nz+o.vy*ny
              if(hit<0){
                o.vx-=1.31*hit*nx;o.vz-=1.31*hit*nz;o.vy-=1.18*hit*ny
                o.x+=nx*.089;o.z+=nz*.089
              }
            }
          }
          o.rot=(o.rot||0)-dt*speed/o.r
          if(hypot(o.vx,o.vz)>.22)o.yaw=-Math.atan2(o.vx,-o.vz)
        }else{
          o.yaw+=o.spin*dt*min(1,speed)
          o.tilt=o.y>h+.02?o.age*o.spin:0
        }
        if(o.age>9||abs(o.x)>125||o.z>70||o.z<-L-66){
          moving.delete(o);o.y=h;o.tilt=0
        }
      }
    }
    gridDirty=true
    if(!moving.size)dirty=shadeDirty=true
  }
  function nextTurn(){
    turn++
    for(let o of objects){
      if(o.expires&&o.expires<=turn){o.active=false;moving.delete(o)}
      if(o.active&&!moving.has(o)&&o.type!=='tower'&&o.type!=='bridge'){
        const y=c.height(o.x,o.z)
        if(abs(o.y-y)>.001){o.y=y;changes.add(o.id)}
      }
    }
    dirty=gridDirty=shadeDirty=true
  }
  function snapshot(){
    return {turn,serial,time:clock.value,changes:[...changes].filter(i=>i<initial.length).map(i=>({...objects[i]})),
      extras:objects.slice(initial.length).map(o=>({...o})),moving:[...moving].map(o=>o.id)}
  }
  function restore(data){
    moving.clear();changes.clear();shadeSlot.clear();serial=data?.serial||0;clock.value=data?.time||0;turn=data?.turn||0
    objects.length=initial.length
    for(let i=0;i<initial.length;i++)objects[i]={...initial[i]}
    for(let o of data?.changes||[])if(o.id<initial.length){objects[o.id]={...o};changes.add(o.id)}
    for(let o of data?.extras||[])objects.push({...o})
    for(let i of data?.moving||[])if(objects[i])moving.add(objects[i])
    dirty=gridDirty=shadeDirty=true
    indexGrid()
  }
  // Contact shade conforms to the heightfield instead of floating planar decals.
  // Rebuild locally on edits: untouched patches stay in their existing buffers.
  const shadeIndices=[],shadeSlot=new Map()
  let posAttr,colorAttr,capacity=0
  function shadows(){
    const cells=quality<=1?2:quality===2?3:4,stride=(cells+1)**2
    if(objects.length>capacity){
      capacity=objects.length+96;shadeSlot.clear()
      contact.geometry.dispose()
      const g=contact.geometry=new T.BufferGeometry()
      posAttr=new T.BufferAttribute(new Float32Array(capacity*stride*3),3)
      colorAttr=new T.BufferAttribute(new Uint8Array(capacity*stride*4),4,true)
      g.setAttribute('position',posAttr);g.setAttribute('color',colorAttr)
      shadeIndices.length=0
      for(let i=0;i<capacity;i++)for(let j=0;j<cells;j++)for(let k=0;k<cells;k++){
        const a=i*stride+j*(cells+1)+k,b=a+cells+1
        shadeIndices.push(a,b,a+1,b,b+1,a+1)
      }
      g.setIndex(shadeIndices)
    }
    let count=0
    for(let o of objects)if(o.shade){
      const sig=Number(o.active)+o.x*.29+o.y*.72+o.z*.631+(o.fall||0)
      if(shadeSlot.get(o.id)!==sig){
        shadeSlot.set(o.id,sig)
        const tree=o.type==='tree'&&o.fall==null
        const w=tree?max(1.4,o.h*.33,o.crown):max(o.w*.81,.76),d=tree?max(1,o.crown*1.19):max(o.d*.83,.68)
        let cx=o.x+(tree?.262*o.h:0),cz=o.z+(tree?.083*o.h:0)
        for(let j=0;j<=cells;j++)for(let k=0;k<=cells;k++){
          let a=count*stride+j*(cells+1)+k,u=k*2/cells-1,v=j*2/cells-1,x=cx+w*u,z=cz+d*v
          let strength=o.active&&o.fall==null?(tree?.32:.53)*max(0,1-u*u-v*v):0
          posAttr.setXYZ(a,x,c.height(x,z)+.024,z)
          colorAttr.setXYZW(a,.03,.063,.036,strength)
        }
        posAttr.needsUpdate=colorAttr.needsUpdate=true
      }
      count++
    }
    contact.geometry.setDrawRange(0,count*cells*cells*6)
    shadeDirty=false
  }
  const own=new Set()
  const keep=obj=>{own.add(obj);return obj}
  const common=keep(lit());common.side=T.DoubleSide
  
  const lightTrunk=keep(new T.CylinderGeometry(.006,.021,.86,5).translate(0,.417,0))
  const woodMat=keep(new T.MeshLambertMaterial({color:0x5f4d39}))
  
  const cameraDummy=new T.PerspectiveCamera(60,1,.025,1000)
  function catalogEntry(name,geometry,material,shadows=true){
    catalog[name]={geometry,material,shadows}
  }
  function matrixFor(o){
    let s=o.grow!=null?max(.03,1-(1-o.grow)**3):1
    shape.scale.set(o.sx*s,o.sy*s,o.sz*s)
    let offset=o.type==='rock'?.147*o.h:o.type==='tree'&&o.fall==null?o.h*.009:o.type==='bush'?.025:0
    shape.position.set(o.x,o.y-offset,o.z)
    shape.rotation.set(o.rot||0,o.yaw,o.tilt||-(o.lean||0),'YXZ')
    if(o.type==='spinner')shape.rotation.y=o.yaw+o.speed*clock.value
    if(o.fall!=null){
      const a=o.angle
      twist.setFromAxisAngle(direction.set(-cos(a),0,-sin(a)),o.fall)
      shape.quaternion.premultiply(twist)
      shape.position.y+=sin(o.fall)*o.r*.65
    }
    shape.updateMatrix()
    if(o.rot!=null)shape.matrix.premultiply(matrix.makeTranslation(0,o.sy*.5,0)).multiply(matrix.makeTranslation(0,-.5,0))
    return shape.matrix
  }
  // A fixed-size instance buffer per prototype grows only after editing a hole.
  function fill(camera){
    if(!loaded||dead)return
    const opacityRange=quality<1?47:quality===1?74:quality===2?101:157
    camera.updateMatrixWorld()
    plane.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    camera.getWorldDirection(lastDirection)
    lastCamera.copy(camera.position)
    placements.clear()
    for(let list of cache.values())list.length=0
    const put=(name,o)=>{
      if(!catalog[name]){
        if(!profiles[name]&&!['palm','palmFar','cactus'].includes(name))return
        catalogEntry(name,keep(objectModel(name)),common)
      }
      if(!cache.has(name))cache.set(name,[])
      cache.get(name).push(o)
    }
    for(let o of objects){
      if(!o.active)continue
      sphere.center.set(o.x,o.y+o.h/2,o.z)
      sphere.radius=max(o.h,bounds(o))+6
      if(!plane.intersectsSphere(sphere)&&o.type!=='tower'&&!moving.has(o))continue
      const dist=sphere.center.distanceTo(camera.position)
      if(dist>48+quality*26&&o.ornament)continue
      if(dist>98+quality*55&&o.type==='sprinkler')continue
      if(dist>265+quality*72&&o.type==='bush')continue
      let far=dist>opacityRange
      if(o.type==='tower')put('tower'+o.variant,o)
      else if(trees[o.name]){
        let close=[9,18,24,37,53][quality]
        if(dist<close){
          put(o.name+'B',o)
          put(o.name+'Twigs',o)
        }
        if(dist>close*.42)put(o.name+(far?'Far':'Near'),o)
        if(trees[o.name][2])put(far?'wood':o.name,o)
      }else if(o.name==='palm'&&dist>opacityRange*.62)put('palmFar',o)
      else if(o.type==='rock'&&far&&o.h<6)put('farRock',o)
      else put(o.name,o)
    }
    for(let [name,list] of cache){
      const {geometry,material,shadows}=catalog[name]
      let mesh=batches.get(name)
      if(!mesh||mesh.instanceMatrix.count<list.length){
        if(mesh){root.remove(mesh);mesh.dispose()}
        mesh=new T.InstancedMesh(geometry,material,Math.ceil(list.length*1.2)+5)
        mesh.name='Course • '+name
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.frustumCulled=false;mesh.castShadow=shadows;mesh.receiveShadow=true
        root.add(mesh);batches.set(name,mesh)
      }
      mesh.count=list.length;mesh.visible=!!list.length
      for(let j=0;j<list.length;j++){
        let o=list[j]
        mesh.setMatrixAt(j,matrixFor(o))
        normalColor.setHex(o.tint)
        mesh.setColorAt(j,normalColor)
        if(moving.has(o)||o.type==='spinner'){
          if(!placements.has(o))placements.set(o,[])
          placements.get(o).push([mesh,j])
        }
      }
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    dirty=false
  }
  let currentCamera=cameraDummy
  function tick(dt,camera){
    if(dead)return
    if(camera)currentCamera=camera
    else camera=currentCamera
    clock.value+=dt;subtime+=dt
    if(moving.size)for(let t=0;t<min(.45,dt);t+=.024)animate(min(.024,dt-t))
    if(!loaded)return
    if(shadeDirty||moving.size&&subtime>.16){shadows();subtime=0}
    let refresh=dirty||lastCamera.distanceToSquared(camera.position)>8||camera.getWorldDirection(direction).dot(lastDirection)<.993
    if(refresh)fill(camera)
    else for(let [o,instances] of placements){
      if(!o.active)continue
      const mat=matrixFor(o)
      for(let [mesh,i] of instances){mesh.setMatrixAt(i,mat);mesh.instanceMatrix.needsUpdate=true}
    }
  }
  function dispose(){
    dead=true;root.removeFromParent()
    for(let m of batches.values())m.dispose()
    for(let a of own)a.dispose()
    contact.geometry.dispose();contact.material.dispose()
    placements.clear();batches.clear();cache.clear();shadeSlot.clear();grid.clear();moving.clear()
    // Scans and their textures are shared across holes. They are loaded once per page.
  }
  async function prepare(){
    if(typeof document==='undefined')return
    for(let name of ['shrub',dry?'cactus':coast?'palm':'fir'])if(trees[name])wanted.add(name)
    let [models,foliageMaps,twigTex]=await Promise.all([loadModels(),Promise.all([...wanted].map(loadImage)),loadImage('twigs')])
    if(dead)return
    for(let name of slots.concat(['fir','pine','oak']))catalogEntry(name,...models[name])
    catalogEntry('wood',lightTrunk,woodMat,false)
    if(theme===10){
      const material=keep(facade())
      for(let i=0;i<3;i++)catalogEntry('tower'+i,keep(highrise(i)),material,false)
    }
    catalogEntry('farRock',...models.farBoulder,false)
    let i=0,twigsMaterial=keep(foliage(twigTex,clock,frozen,true))
    for(let name of wanted){
      let m=keep(foliage(foliageMaps[i++],clock,frozen))
      catalogEntry(name+'Twigs',keep(twigs(models.points[name],name)),twigsMaterial)
      catalogEntry(name+'B',...models[name+'B'])
      catalogEntry(name+'Near',keep(canopy(trees[name][1],false)),m)
      catalogEntry(name+'Far',keep(canopy(trees[name][1],true)),m,false)
    }
    loaded=true;dirty=true
    shadows();fill(currentCamera)
  }
  const ready=prepare()
  return {objects,collide,impact,add,tick,nextTurn,snapshot,restore,dispose,ready}
}
