import * as T from './vendor/three.js'
import { $,ballColor,fmt,relative,round } from './hud.js'
import {clamp,dist,R,clubs,shift} from './physics.js'
import {makeGolfer} from './golfer.js'
import {makeOptics} from './optics.js'
import {makeCart} from './scenery.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,PI,abs,min,max}=Math
export const views=['Golfer','Ball','First person','Elevated','Drone','Landing','Putting','Overview']
export function setupScreen(){
 const renderer=new T.WebGLRenderer({canvas:$('game'),antialias:false,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:false})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
 renderer.shadowMap.type=T.PCFSoftShadowMap
 let quality=1
 const overlay=document.createElement('canvas');overlay.style='position:fixed;inset:0;pointer-events:none;width:100%;height:100%';$('hud').before(overlay)
 const camera=new T.PerspectiveCamera(48,1,.035,1800)
 function size(){
  const w=innerWidth,h=innerHeight
  camera.aspect=w/h;camera.updateProjectionMatrix()
  renderer.setPixelRatio(min([.74,1,1.25,1.55,2][quality],Math.sqrt([.67,1.4,2.1,3.3,5.8][quality]*1e6/(w*h))))
  renderer.setSize(w,h,false)
  overlay.width=w;overlay.height=h
 }
 window.addEventListener('resize',size)
 return {renderer,camera,overlay,configure(q){quality=q;renderer.shadowMap.enabled=q>0;size()}}
}
export function view(screen,scene,env,opts){
 const {renderer,camera,overlay}=screen,{c,s}=env,{quality}=opts
 screen.configure(quality)
 const ctx=overlay.getContext('2d'),optics=quality>=2?makeOptics(renderer,quality):null
 const group=new T.Group(),sun=new T.DirectionalLight(0xffeed1,2.2),hemi=new T.HemisphereLight(0xfff8ed,0x98a690,1.25)
 scene.add(group);group.add(hemi,sun,sun.target)
 sun.castShadow=quality>0
 const shadow=sun.shadow;shadow.mapSize.setScalar(quality>=3?2048:1024)
 Object.assign(shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.8,far:142})
 shadow.camera.updateProjectionMatrix();shadow.bias=-.00023;shadow.normalBias=.013
 let light=2.2
 const kits={Lime:['b3d939','222f31','fdfdf0','d4fb52'],Coral:['f66a55','f8ebd4','172837','e2a35f'],Ice:['9acfea','213557','effbff','8feaff']}
 const actors=new Map()
 function actor(p){
  if(!actors.has(p)){let a=makeGolfer(p.golfer,p.cpu?null:kits[opts.kit]);group.add(a.root);actors.set(p,a)}
  return actors.get(p)
 }
 function mesh(geometry,material,x,y,z){
  const m=new T.Mesh(geometry,material);group.add(m);m.position.set(x,y,z);return m
 }
 function solid(color,unlit=false){return unlit?new T.MeshBasicMaterial({color,toneMapped:false}):new T.MeshStandardMaterial({color,roughness:.64})}
 let cart=makeCart(kits[opts.kit]);group.add(cart);cart.visible=false
 const pin=V(0,c.height(0,-c.length),-c.length)
 const cup=mesh(new T.CylinderGeometry(.088,.088,.014,32),solid(0x151f14,true),0,pin.y+.0005,pin.z)
 const ring=mesh(new T.TorusGeometry(.087,.006,6,40),solid(0xffffee),0,pin.y+.007,pin.z);ring.rotation.x=PI/2
 const pole=mesh(new T.CylinderGeometry(.013,.015,2.18,10),solid(0xe9e7cf),0,pin.y+1.09,pin.z);pole.castShadow=true
 for(let i=0;i<4;i++)mesh(new T.CylinderGeometry(.015,.015,.26,8),solid(0x303636),0,pin.y+.16+i*.52,pin.z)
 const flag=mesh(new T.PlaneGeometry(.71,.43,12,2),new T.MeshStandardMaterial({color:0xff3a1e,side:T.DoubleSide}),0,pin.y+1.96,pin.z)
 const flagPos=flag.geometry.attributes.position
 const signal=mesh(new T.RingGeometry(.032,.041,28),new T.MeshBasicMaterial({color:0xfaffeb,transparent:true,opacity:.63,side:T.DoubleSide}),0,0,0)
 // Soft contact shadows under both shoes survive even the lowest preset.
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64
 const ink=shadowCanvas.getContext('2d'),fade=ink.createRadialGradient(32,32,1,32,32,32)
 fade.addColorStop(0,'#172217c0');fade.addColorStop(1,'#17221700');ink.fillStyle=fade;ink.fillRect(0,0,64,64)
 const blob=new T.CanvasTexture(shadowCanvas),sole=[0,1].map(()=>mesh(new T.PlaneGeometry(.51,.26),new T.MeshBasicMaterial({map:blob,transparent:true,depthWrite:false,side:T.DoubleSide}),0,0,0))
 const fields=[]
 function fieldRings(){
  for(let ring of fields)ring.visible=false
  for(let i=0;i<env.fields.length;i++){
   const f=env.fields[i]
   if(!fields[i]){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(65*3),3))
    const line=new T.Line(g,new T.LineBasicMaterial({color:0xb28cff,transparent:true,opacity:.9}))
    line.frustumCulled=false;group.add(line);fields.push(line)
   }
   const line=fields[i],attr=line.geometry.attributes.position,r=1+10*(1-clock%1)
   line.visible=true
   for(let j=0;j<=64;j++){
    let a=j*PI/32,x=f.x+cos(a)*r,z=f.z+sin(a)*r
    attr.setXYZ(j,x,c.height(x,z)+.08,z)
   }
   attr.needsUpdate=true
  }
 }
 const bg=new T.SphereGeometry(1,24,16),balls=[]
 for(let i=0;i<30;i++){
  const m=mesh(bg,new T.MeshStandardMaterial({roughness:.38,emissive:0x303030}),0,0,0);m.castShadow=true;balls.push(m)
 }
 const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.89}),quality?230:80)
 dust.frustumCulled=false;group.add(dust);const debris=[],temp=new T.Object3D()
 function burst(b,type,n=45){
  const water=type==='water',ice=type==='ice'||type==='bridge'
  for(let j=0;j<n;j++){
   const a=Math.random()*6.28,v=1+Math.random()*(water?3:9),r=(.35+Math.random()*.9)*(water?.045:ice?.09:.145)
   debris.push({x:b.x,y:b.y+.1,z:b.z,dx:cos(a)*v,dy:2+Math.random()*(water?6:12),dz:sin(a)*v,r,t:0,color:new T.Color((water?[0x87dcff,0xe9ffff]:ice?[0x9afaff,0xddfeff]:[0x472b1e,0x946a3c,0x526e21,0xc3995c])[Math.floor(Math.random()*(water||ice?2:4))])})
  }
  if(debris.length>dust.instanceMatrix.count)debris.splice(0,debris.length-dust.instanceMatrix.count)
 }
 const drops=new Float32Array(2200*3)
 for(let i=0;i<drops.length;i++)drops[i]=Math.random()*32-16
 const precip=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:.042,transparent:true,opacity:.77,depthWrite:false,color:0xf1faff}))
 precip.geometry.setAttribute('position',new T.BufferAttribute(drops,3));group.add(precip);precip.frustumCulled=false
 let snow=false,storm=false
 function weather(w){
  snow=w==='Snow'||w==='Blizzard';storm=w==='Thunderstorm'
  precip.visible=env.wet>0||snow;precip.material.size=snow?.083:.034
  precip.geometry.setDrawRange(0,w==='Snow'||w==='Rain'?700:2200)
  const night=w==='Moonlight',dusk=w==='Sunrise'||w==='Sunset',over=precip.visible||w==='Overcast'||w==='Fog'
  sun.color.set(night?0xa5bdff:dusk?0xffad65:over?0xe2e9ff:0xffeed1)
  light=night?.47:over?.78:2.2;hemi.intensity=night?.35:dusk?.94:over?1.68:1.25;hemi.color.set(night?0x879be8:over?0xe1eeff:0xfff8ed)
 }
 weather(opts.weather)
 function particles(dt,t){
  sun.intensity=light+(storm&&t%11.4<.12?4:0)
  if(precip.visible){
   precip.position.copy(camera.position)
   for(let i=0;i<drops.length;i+=3){
    drops[i]+=dt*env.wind.x*.4;drops[i+1]-=dt*(snow?2.2:16);drops[i+2]+=dt*env.wind.z*.4
    for(let j=i;j<i+3;j++){if(drops[j]<-16)drops[j]+=32;if(drops[j]>16)drops[j]-=32}
   }precip.geometry.attributes.position.needsUpdate=true
  }
  dust.count=0
  for(let i=debris.length-1;i>=0;i--){
   const o=debris[i];o.t+=dt;o.x+=o.dx*dt;o.y+=o.dy*dt;o.z+=o.dz*dt;o.dy-=dt*15
   if(o.t>2.5||o.y<c.height(o.x,o.z)-.1){debris.splice(i,1);continue}
   temp.position.set(o.x,o.y,o.z);temp.rotation.set(o.t*6,i,o.t);temp.scale.setScalar(o.r*min(1,2.5-o.t));temp.updateMatrix()
   dust.setMatrixAt(dust.count,temp.matrix);dust.setColorAt(dust.count++,o.color)
  }
  if(dust.count){dust.instanceMatrix.needsUpdate=true;dust.instanceColor.needsUpdate=true}
 }
 const project=(p)=>{const v=V(p.x,p.y,p.z).project(camera);return {x:(v.x+1)*innerWidth*.5,y:(1-v.y)*innerHeight*.5,ok:v.z<1&&v.z>-1}}
 function path(points,color,width,dashes){
  ctx.beginPath();let prev=false
  for(let p of points){
   const v=project(p)
   if(v.ok){if(!prev)ctx.moveTo(v.x,v.y);else ctx.lineTo(v.x,v.y)}
   prev=v.ok
  }
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dashes);ctx.stroke();ctx.setLineDash([])
 }
 // Terrain-locked putting grid with depth testing and downhill flow markers.
 const gridPos=new T.BufferAttribute(new Float32Array(23*2*26*2*3),3),dotPos=new T.BufferAttribute(new Float32Array(2*12*10*3),3)
 const grid=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xf6fff1,transparent:true,opacity:.41,depthWrite:false,toneMapped:false}))
 const dots=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xf6ffba,size:.028,transparent:true,opacity:.94,depthWrite:false,toneMapped:false}))
 grid.geometry.setAttribute('position',gridPos);dots.geometry.setAttribute('position',dotPos)
 grid.frustumCulled=dots.frustumCulled=false;group.add(grid,dots)
 function green(p){
  const r=dist(p,pin)<8?.5:1
  let n=0,m=0
  for(let i=-11;i<=11;i++)for(let j=0;j<2;j++){
   let px,py,pz
   for(let k=-13;k<=13;k++){
    const x=(j?i:k)*r,z=(j?k:i)*r-c.length,y=c.height(x,z)+.021
    if(k>-13){
     gridPos.setXYZ(n++,px,py,pz);gridPos.setXYZ(n++,x,y,z)
     if(i%2===0&&k%3===0&&Math.abs(y-py)>.00055){
      let f=(clock*clamp(Math.abs(y-py)*78/r,.24,1.8))%1
      if(py<y)f=1-f
      dotPos.setXYZ(m++,px+(x-px)*f,py+(y-py)*f+.007,pz+(z-pz)*f)
     }
    }
    px=x;py=y;pz=z
   }
  }
  grid.geometry.setDrawRange(0,n);dots.geometry.setDrawRange(0,m)
  gridPos.needsUpdate=dotPos.needsUpdate=true
 }
 let clock=0,eye=V(),look=V(),prev=''
 function render(dt,data){
  const {players,me,shot,preview,phase,mode,walker,trace,replay,opts,orbit,flights}=data
  clock+=dt
  const pos=replay?.pos||me.fly||me
  const y0=c.height(pos.x,pos.z),start=me.start||me,aim=shot.angle
  let a=aim,focus=V(pos.x,pos.y??y0+R,pos.z),cam=V(),at=V(),fov=48,key=mode
  const basis=(p,angle,x,y,z)=>V(p.x+cos(angle)*x-sin(angle)*z,p.y+y,p.z+sin(angle)*x+cos(angle)*z)
  const hit=preview?.first||preview||pin
  for(let i=0;i<flagPos.count;i++){const u=i%13/12;flagPos.setX(i,.7*u);flagPos.setZ(i,.09*sin(6*u-clock*4)*u)}
  flagPos.needsUpdate=true
  const live=!!me.fly||phase==='result'&&!!me.last
  const putt=shot.club===15
  const left=me.hand==='L'?-1:1
  cart.visible=false;for(const sh of sole)sh.visible=false
  for(const m of actors.values())m.root.visible=false
  function positionActor(p,spot,angle,action,time,shot){
   const unit=actor(p),club=clubs[shot.club].name
   const y=c.height(spot.x,spot.z)
   unit.root.visible=true;unit.root.position.set(spot.x,y,spot.z);unit.root.rotation.y=-angle
   if(action==='walk'||action==='run')unit.ground(0,0)
   else unit.ground(...unit.feet(club).map(v=>{let t=basis(spot,angle,v.x,0,v.z);return c.height(t.x,t.z)-y}))
   if(p===me&&!walker)unit.feet(club).forEach((point,i)=>{
    const b=basis(spot,angle,point.x,0,point.z),o=sole[i]
    o.visible=true;o.position.set(b.x,c.height(b.x,b.z)+.009,b.z)
    o.rotation.set(-PI/2,-angle,0,'YXZ')
   })
   unit.pose(action,time,club,shot.power,c.surface(spot.x,spot.z))
  }
  if(replay){
   a=orbit.yaw;cam=basis(focus,a,0,orbit.r*sin(orbit.pitch),orbit.r*cos(orbit.pitch));at=focus.clone();key='replay'
  }else if(walker){
   a=walker.angle;let origin=V(walker.x,c.height(walker.x,walker.z),walker.z)
   if(walker.cart){cart.visible=true;cart.position.copy(origin);cart.rotation.y=-a}
   else if(!walker.first)positionActor(me,walker,a,walker.speed>3?'run':walker.speed>.01?'walk':'inspect',walker.gait,shot)
   cam=basis(origin,a,0,walker.first?1.65:walker.cart?3.65:2.35,walker.first?-.25:walker.cart?5.3:3.3)
   at=basis(origin,a,0,1.38+walker.pitch,-5);key='walk'+walker.first
  }else if(live){
   const b=me.fly||me.last
   const u=clamp(b.t*.86,0,1)
   const distY=max(0,focus.y-y0)
   const impact=opts.cinematic&&b.first&&b.t-b.first.t<2.7&&b.type!=='standard'&&!putt
   const far=phase==='result'&&b.type!=='standard'&&!putt
   const back=putt?2.9:impact||far?15:5+u*6
   cam=basis(focus,aim,putt?.23:impact?7:2.4*u,putt?1.1:impact||far?10:2.15+u*3.2+distY*.16,back)
   at=basis(focus,aim,0,putt?0:-.65,-(putt?1:impact||far?0:1.8))
   if(mode===5&&preview&&phase!=='result'&&b.t<=(preview.first?.t||0)+.4){
    cam=basis(hit,aim,13,5,-9);at=focus.clone()
   }
   key='flight';fov=putt?41:51
  }else if(mode===7){
   cam=V(0,c.length*.93+18,-c.length*.5+.01);at=V(0,0,-c.length*.5);fov=65
  }else if(mode===4){
   cam=basis(focus,orbit.yaw,0,orbit.r*sin(orbit.pitch),orbit.r*cos(orbit.pitch));at=focus.clone()
  }else if(mode===3){
   cam=basis(focus,a,6,clamp(c.length*.17,10,69),25);at=basis(focus,a,0,0,-max(12,dist(me,pin)*.37))
  }else if(mode===5){
   cam=basis(hit,a,4,11,16);at=V(hit.x,hit.y,hit.z)
  }else if(mode===2){
   cam=basis(focus,a,-.5*left,1.59,.11);at=basis(focus,a,0,0,-7);fov=71
  }else{
   let behind=mode===1,low=mode===6||putt
   let back=behind?1.74:low?4.32:4.81,ht=behind?.6:low?1.95:1.81
   if(innerWidth<700)back*=1.35
   cam=basis(focus,a,behind?0:.17*left,ht,back);at=basis(cam,a,0,-(behind?1.1:low?2.2:1.12),-8)
   if(low)fov=49
  }
  cam.y=max(cam.y,c.height(cam.x,cam.z)+.37)
  if(live&&prev!==key&&!replay&&mode===0&&me.fly&&me.fly.t<.2)prev=key
  if(!live||prev!==key||dt===0){eye.copy(cam);look.copy(at)}
  else {eye.lerp(cam,1-Math.exp(-dt*9));look.lerp(at,1-Math.exp(-dt*15))}
  prev=key
  camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const shadowOrigin=walker?V(walker.x,c.height(walker.x,walker.z),walker.z):V(focus.x,y0,focus.z)
  sun.target.position.copy(shadowOrigin);sun.position.copy(shadowOrigin).add(V(-40,65,-10))
  if(!walker&&!replay&&mode!==2&&mode!==1&&mode!==5){
   for(const p of players){
    if(p!==me&&(!opts.racing||p.finished||p.fly||dist(p,me)<1.8||dist(p,me)>75))continue
    if(p===me&&live&&dist(start,focus)>8)continue
    const action=p.motion||'idle'
    positionActor(p,p.start||p,p.shot?.angle??aim,action,action==='swing'?min(1,p.swing):clock,p.shot||shot)
   }
  }
  let count=0
  for(let m of balls)m.visible=false
  function showBall(b,color,active){
   const m=balls[count++];if(!m)return
   m.visible=true;m.material.color.set(color);m.position.set(b.x,b.y??c.height(b.x,b.z)+R,b.z)
   const d=m.position.distanceTo(camera.position)
   m.scale.setScalar(max(R,min(.42,d*(active?.006:.004))))
   if(active){signal.position.set(b.x,c.height(b.x,b.z)+.018,b.z);signal.rotation.x=-PI/2;signal.scale.setScalar(max(1.6,d*.39))}
  }
  for(const p of players)if(p!==me&&!p.finished&&dist(p,me)>.08)showBall(p.fly||p,p.color,false)
  for(let b of flights)if(b.extra)showBall(b,'#ff773c',false)
  showBall(focus,ballColor(replay?.clip.shot.type||shot.type),true)
  if(!me.strokes&&!putt&&!live&&!replay)balls[count-1].position.y+=.02
  signal.visible=!live&&!walker&&!replay
  particles(dt,clock);c.tick(dt,camera,focus,s.objects);s.tick(dt,camera)
  grid.visible=dots.visible=!live&&!walker&&!replay&&opts.grid&&dist(me,pin)<19
  if(grid.visible)green(me)
  fieldRings()
  if(optics)optics.render(scene,camera,replay||live?camera.position.distanceTo(focus):0,opts.blur&&me.fly&&!me.fly.roll?.005:0)
  else renderer.render(scene,camera)
  ctx.clearRect(0,0,innerWidth,innerHeight)
  if(!walker&&!live&&!replay&&preview&&opts.guide&&phase==='aim'){
   const route=preview.path.filter(p=>!preview.first||p.t<=preview.first.t||putt)
   path(route,'#14383677',3,[8,6]);path(route,'#ffffffe8',1.85,[8,6])
   const v=project(hit)
   if(v.ok){ctx.strokeStyle='#e1ff68';ctx.lineWidth=2.4;ctx.beginPath();ctx.ellipse(v.x,v.y,11,5,0,0,2*PI);ctx.stroke()}
  }
  if((live||replay)&&trace?.length){
   path(replay?trace:trace.slice(-29),({Lime:'#d4fb52df',Coral:'#ff8866df',Ice:'#8fe3ffdf'})[opts.trail]||'#ffffffa6',2.2,[])
   let v=project(focus)
   if(v.ok&&!me.last?.holed){ctx.beginPath();ctx.arc(v.x,v.y,4.3,0,PI*2);ctx.fillStyle='white';ctx.fill();ctx.strokeStyle='#1d292380';ctx.lineWidth=1;ctx.stroke()}
  }
  $('pin').hidden=!!replay||!!walker||mode===7||dist(pos,pin)<7
  if(!$('pin').hidden){
   const v=project(pin);if(!v.ok||v.x<0||v.x>innerWidth||v.y<0||v.y>innerHeight)$('pin').hidden=true
   else{
    $('pin').style.left=v.x+'px';$('pin').style.top=v.y+'px'
    $('remaining').textContent=fmt(dist(pos,pin)).split(' ')[0];$('unit').textContent=dist(pos,pin)<10?'FT':'YD'
    $('elev').textContent=relative(round((pin.y-y0)*3.28084))+' ft'
   }
  }
  $('compass').style.transform='rotate('+(Math.atan2(env.wind.x,-env.wind.z)-a)+'rad)'
 }
 function dispose(){
  for(let m of actors.values()){m.root.removeFromParent();m.dispose()}
  group.removeFromParent();group.traverse(m=>{m.geometry?.dispose();m.material?.dispose?.()})
  shadow.dispose();dust.dispose();optics?.dispose();blob.dispose()
 }
 return {render,burst,weather,dispose}
}
