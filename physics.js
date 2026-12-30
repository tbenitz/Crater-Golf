// Distances in metres, time in seconds. The same integrator serves the live game,
// shot preview, course planner and AI. No end point is supplied to a shot.
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), DEG=Math.PI/180, STEP=1/100, R=.026
export const clubs=[
 ['Driver',72,13,2600],['3-wood',65,16,3500],['5-wood',61,18,3950],['Hybrid',58,20,4150],
 ['3-iron',56,20,4300],['4-iron',54,21,4750],['5-iron',52,22,5200],['6-iron',49,24,5500],
 ['7-iron',46,26,6100],['8-iron',43,29,6900],['9-iron',40,32,7800],
 ['PW',37,35,8400],['GW',34,39,8800],['SW',31,43,9300],['LW',27,49,9700],['Putter',6.3,0,0]
].map(([name,speed,angle,rpm],i)=>({name,speed,angle,rpm,control:0.77+i*.026,putt:i===15}))
export const balls={
 standard:['Standard','Pure flight and natural roll. Unlimited.'],
 crater:['Crater','Excavate a bowl and shatter obstacles on impact.'],
 mountain:['Mountain','Raise a hill beneath your landing spot.'],
 ramp:['Ramp','Build a grassy launch ramp along your line.'],
 earth:['Earth mover','Cut a trench and pile the soil alongside.'],
 flatten:['Flattening','Level the ground around your landing.'],
 boulder:['Boulder','Send a boulder rolling downrange.'],
 magnet:['Magnet','Pull metal objects and nearby balls toward the strike.'],
 repulsion:['Repulsion','Push nearby obstacles and exposed balls away.'],
 ice:['Ice','Freeze water or turf for four turns.'],
 water:['Water','Leave a shallow water hazard for four turns.'],
 mud:['Mud','Lay down mud that stops rolling shots for four turns.'],
 sand:['Sand','Sculpt a temporary bunker for four turns.'],
 foam:['Foam','Deploy a soft, ball-stopping obstacle.'],
 bridge:['Bridge','Span a water crossing for four turns.'],
 spring:['Spring','Plant a high-bounce launch pad for four turns.'],
 rubber:['Rubber','Supercharged rebounds and water skips.'],
 heavy:['Heavy','Shorter flight. Plow through light obstacles.'],
 feather:['Feather','Ride the wind with a floating, high-lift shot.'],
 drill:['Drill','Punch a narrow, deep cavity through turf.'],
 roller:['Roller','Turn a low shot into a long, running drive.'],
 hover:['Hover','Glide over wet patches and grass for three seconds after contact.'],
 split:['Split','Send two extra crater shots to either side. The center ball scores.'],
 boomerang:['Boomerang','Bend sharply with sidespin. Curves right by default.'],
 gravity:['Gravity','Attract rolling shots to this spot for three turns.'],
 shockwave:['Shockwave','Blast trees and rocks clear, scattering nearby balls.'],
 seed:['Seed','Grow a temporary thicket across the approach.'],
 repair:['Repair','Restore turf and rebuild broken scenery.'],
 teleport:['Teleport','Shift up to 14 m ahead on first bounce.'],
 chaos:['Chaos','Use a surprise effect revealed before you swing.'],
 precision:['Precision','Steady the club and reduce timing error by 90%.'],
 shield:['Shield','Guard against direct interference for two turns.']
}
export const terrainTypes=['crater','mountain','ramp','earth','flatten','drill','ice','water','mud','sand','bridge','spring','repair']
export const personalities=['Traditionalist','Demolition expert','Trick shot specialist','Power player','Precision golfer','Defender','Engineer','Daredevil','Putting master','Chaotic rookie']
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
export const shift=(p,a,d)=>({x:p.x+Math.sin(a)*d,z:p.z-Math.cos(a)*d})
export function random(seed){
 let n=2166136261
 for(let i of String(seed))n=Math.imul(n^i.charCodeAt(0),16777619)
 return ()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^n>>>15,1|n);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}
}
// Normal restitution, tangential retention, rolling deceleration, metres/s².
const ground={green:[.27,.56,.64],fairway:[.33,.64,1.37],rough:[.18,.44,3.3],sand:[.08,.25,6.5],rock:[.69,.9,1.55],concrete:[.68,.92,.85],snow:[.11,.37,4.9],ice:[.46,.93,.15],mud:[.04,.12,8],bridge:[.51,.8,1.14],soil:[.18,.48,3],clay:[.21,.5,2.4],gravel:[.19,.45,3.6],spring:[1.37,1,1.2]}
export function slope(c,x,z){
 const u=.08
 return [(c.height(x+u,z)-c.height(x-u,z))/(2*u),(c.height(x,z+u)-c.height(x,z-u))/(2*u)]
}
export function launch(env,p,shot){
 const {c}=env,{club,power=1,angle,loft=0,side=0,spin=0,type='standard',strength=1}=shot
 let m=clubs[club],h=c.height(p.x,p.z),surface=c.surface(p.x,p.z)
 let impact=m.putt?1:({sand:club>=11?.92:.61,mud:.62,rough:club>=7?.96:.85,snow:.84,soil:.87,water:.63}[surface]||1)
 let u=m.speed*power*impact*(m.putt?(env.mini?1.64:1):strength)*(type==='heavy'?.81:type==='feather'?1.04:1)
 let a=m.putt?0:clamp(m.angle+loft+(type==='roller'?-12:0),3,82)*DEG
 const vx=Math.sin(angle)*Math.cos(a)*u, vz=-Math.cos(angle)*Math.cos(a)*u
 return {x:p.x,z:p.z,y:h+R,vx,vy:u*Math.sin(a),vz,spin:clamp((m.rpm/5000+spin*.95)*power,-.7,2.4),
 side:side+(type==='boomerang'?(side<0?-2.45:2.45):0),type,angle,roll:m.putt,t:0,bounces:0,hits:0,first:null,done:false,skips:0,hitTime:-1,rest:0,apex:0,startY:h}
}
function collide(b,env,emit){
 const {c,s}=env
 if(!s||b.t-b.hitTime<.09)return
 const hit=s.collide(b.x,b.y,b.z,R)
 if(!hit)return
 let {nx,ny,nz,object}=hit
 let dot=b.vx*nx+b.vy*ny+b.vz*nz
 if(dot>=0)return
 b.hitTime=b.t;b.hits++
 if(emit)emit('hit',b,object)
 if(b.type==='heavy'&&Math.abs(dot)>4){b.vx*=.82;b.vz*=.82;return}
 const k=object.type==='foam'?.075:b.type==='rubber'?.96:object.type==='tree'?.46:.74
 b.vx=(b.vx-2*dot*nx)*k;b.vz=(b.vz-2*dot*nz)*k;b.vy=(b.vy-2*dot*ny)*k
 b.x+=nx*.05;b.z+=nz*.05
 if(b.vy>.35)b.roll=false
}
function cup(b,c,x0,z0,emit){
 if(Math.abs(b.x)>.55||Math.abs(b.z+c.length)>.55||b.y-c.height(0,-c.length)>.11)return
 const dx=b.x-x0,dz=b.z-z0,f=clamp(-(x0*dx+(z0+c.length)*dz)/(dx*dx+dz*dz+1e-12),0,1)
 const x=x0+dx*f,z=z0+c.length+dz*f,d=Math.hypot(x,z),speed=Math.hypot(b.vx,b.vz)
 if(d<.084&&speed<2.45-1.35*(d/.084)**2&&Math.abs(b.vy)<3.4){
  b.x=0;b.z=-c.length;b.y=c.height(0,b.z)-.06;b.done=b.holed=true
  if(emit)emit('cup',b)
 }else if(d<.095&&!b.lip){
  b.lip=true;b.vx=b.vx*.64+x*speed*4;b.vz=b.vz*.64+z*speed*4;b.vy=.48;b.roll=false
  if(emit)emit('lip',b)
 }
}
export function step(b,env,emit){
 if(b.done)return
 const {c,wind,g,wet,fields}=env,dt=STEP,x0=b.x,z0=b.z,t=b.type
 b.t+=dt
 if(!b.roll){
  // Relative airflow, quadratic drag and spin-generated transverse force.
  const mult=t==='feather'?2.65:t==='heavy'?.48:1
  const dx=b.vx-wind.x*mult,dz=b.vz-wind.z*mult,v=Math.hypot(dx,dz,b.vy)
  const drag=(t==='heavy'?.0042:.0055)*v, decay=Math.exp(-b.t*.075)
  let lift=(.0019+b.spin*.00138)*(t==='feather'?1.18:1)*decay
  if(g<4)lift*=.24
  const curve=.00185*b.side*decay*v
  b.vx+=(-drag*dx-dz*curve-lift*b.vy*dx)*dt
  b.vz+=(-drag*dz+dx*curve-lift*b.vy*dz)*dt
  b.vy+=(lift*(dx*dx+dz*dz)-g-drag*b.vy)*dt
  b.y+=b.vy*dt
  b.apex=Math.max(b.apex,b.y-b.startY)
 }else{
  const surface=c.surface(x0,z0),[sx,sz]=slope(c,x0,z0)
  const force=.71*g/(1+sx*sx+sz*sz)
  b.vx-=sx*force*dt;b.vz-=sz*force*dt
  if(fields)for(let q of fields){
   const d=dist(q,b)
   if(d<15&&d>.06){const pull=dt*3*(1-d/15)/d;b.vx+=(q.x-x0)*pull;b.vz+=(q.z-z0)*pull}
  }
  const speed=Math.hypot(b.vx,b.vz),slow=(ground[surface]||ground.fairway)[2]*(1+.32*wet)*(t==='roller'?.33:t==='hover'&&b.t-(b.first?.t||0)<3?.035:1)
  const loss=Math.max(0,1-(slow+speed*speed*.004)*dt/(speed||1))
  b.vx*=loss;b.vz*=loss
  b.rest=speed<.065?b.rest+dt:0
  b.vy=sx*b.vx+sz*b.vz
 }
 b.x+=b.vx*dt;b.z+=b.vz*dt
 if(!c.inside(b.x,b.z)){b.done=true;b.penalty='Out of bounds';return}
 collide(b,env,emit)
 let h=c.height(b.x,b.z)+R
 if(b.roll&&b.y+b.vy*dt-h>.023&&b.vy>.7){b.roll=false;b.y+=b.vy*dt}
 if(b.y<=h||b.roll){
  let surface=c.surface(b.x,b.z)
  if(!b.first&&(!b.roll||surface==='water'||b.rest>.06||b.roll&&['ice','bridge','roller'].includes(t)&&b.t>.23)){
   b.first={x:b.x,z:b.z,y:h,t:b.t,surface}
   if(t==='teleport'){
    let dest=shift(b,b.angle,Math.min(14,dist(b,{x:0,z:-c.length})*.85))
    if(c.inside(dest.x,dest.z)){b.x=dest.x;b.z=dest.z}
   }
   if(emit)emit('impact',b,surface)
   surface=c.surface(b.x,b.z);h=c.height(b.x,b.z)+R
   if(b.y-h>.06){b.roll=false;b.rest=0;b.vy=Math.min(-.4,b.vy*.23);b.vx*=.31;b.vz*=.31;return}
  }
  b.y=h
  if(surface==='water'){
   if((t==='rubber'||t==='hover'||(Math.hypot(b.vx,b.vz)>18&&Math.abs(b.vy)<3.8))&&b.skips<4){
    b.roll=false;b.vy=3.2;b.vx*=.86;b.vz*=.86;b.skips++;if(emit)emit('splash',b);return
   }
   b.done=true;b.penalty='Water hazard';b.y-=.17;if(emit)emit('splash',b);return
  }
  if(!b.roll){
   const [sx,sz]=slope(c,b.x,b.z),[e,keep]=ground[surface]||ground.fairway
   let normal=(b.vy-sx*b.vx-sz*b.vz)/(1+sx*sx+sz*sz)
   const bounce=t==='rubber'?.79:e*(1-wet*.16)
   if(emit&&Math.abs(normal)>.6)emit('bounce',b,surface)
   const retain=clamp(keep*(1-wet*.09)*(t==='rubber'?1.2:t==='roller'?1.25:1)-Math.max(0,b.spin)*.125,.04,.97)
   b.vx=(b.vx+sx*normal)*retain+sx*normal*bounce
   b.vz=(b.vz+sz*normal)*retain+sz*normal*bounce
   if(b.bounces===0&&b.spin>1.1){
    const kick=(b.spin-1.1)*Math.abs(normal)*.205
    b.vx-=Math.sin(b.angle)*kick;b.vz+=Math.cos(b.angle)*kick
   }
   if(surface==='rock'){b.vx+=Math.sin(b.z*53)*.7;b.vz+=Math.cos(b.x*42)*.7}
   b.vy=(b.vy-normal)*retain-normal*bounce
   if(surface==='spring'&&b.bounces<4)b.vy=Math.max(b.vy,8)
   b.spin*=.45;b.bounces++
   if(b.vy-sx*b.vx-sz*b.vz<.68||b.bounces>10||surface==='mud'){b.roll=true;b.vy=0}
  }
  cup(b,c,x0,z0,emit)
  if(b.rest>.09)b.done=true
 }
 if(b.t>26||(b.t>15&&b.roll&&Math.hypot(b.vx,b.vz)<.3)){b.done=true;b.y=c.height(b.x,b.z)+R}
}
export function simulate(env,p,shot,trace=false){
 const b=launch(env,p,shot),path=[]
 for(let i=0;!b.done&&i<2650;i++){
  if(trace&&i%5===0)path.push({x:b.x,y:b.y,z:b.z,t:b.t})
  step(b,env)
 }
 if(trace){path.push({x:b.x,y:b.y,z:b.z,t:b.t});b.path=path}
 return b
}
const flat={c:{height:()=>0,surface:()=> 'fairway',inside:()=>true,length:9999},wind:{x:0,z:0},g:9.81,wet:0}
for(let i=0;i<clubs.length;i++)clubs[i].range=i===15?28:Math.round(-simulate(flat,{x:0,z:0},{angle:0,club:i}).z)
// The caddie picks club and power by range, then evaluates simulated landings.
// AI searches additional lines, including lay-ups and nearby alternate fairways.
export function plan(env,p,strength=1,ai=null){
 const {c}=env,pin={x:0,z:-c.length},d=dist(p,pin),surface=c.surface(p.x,p.z)
 const isPutt=surface==='green'||d<3.6||env.mini
 const sand=surface==='sand'||surface==='mud',dy=c.height(0,pin.z)-c.height(p.x,p.z)
 const virtual=(d+dy*.88)*(env.g<5?.58:1)/strength
 let club=isPutt?15:clamp(clubs.findLastIndex(m=>m.range>virtual*1.015),0,14)
 if(!isPutt&&sand)club=Math.max(club,11)
 if(!isPutt&&d>240)club=sand?11:0
 let aim=heading(p,pin),target=pin
 if(env.mini&&d>12){const z=p.z-10;aim=heading(p,{x:c.center(z),z})}
 if(d>242&&!sand){
  let z=p.z-194
  target={x:c.center(z)*.82,z}
  aim=heading(p,target)
 }
 const quality=ai?.difficulty??0
 let type=ai?.type||'standard'
 // Scan forward along the line of play. A low shot from a steep bunker
 // or crater wall otherwise meets the ground again within the first step.
 let escape=0
 if(!isPutt){
  const start=c.height(p.x,p.z)
  for(let u=.22;u<=Math.min(11,d);u+=.22){
   const q=shift(p,aim,u)
   escape=Math.max(escape,Math.atan2(c.height(q.x,q.z)-start,u)/DEG)
  }
  if(escape>clubs[club].angle-2){
   if(escape>42)club=14
   else if(escape>31)club=Math.max(club,11)
  }
 }
 const recovery=!isPutt&&escape>clubs[club].angle-4?Math.min(82,escape+6):0
 const guess=(i)=>i===15?Math.sqrt(Math.max(.0002,(d+.18+dy*10)/(env.mini?(surface==='green'?72:35):30.5))):Math.pow(Math.max(.001,virtual/clubs[i].range),.62)
 let shot={angle:aim,club,power:clamp(guess(club),.035,1),side:0,spin:0,loft:Math.max(0,recovery-clubs[club].angle),type,strength}
 if(recovery>42)shot.power=clamp(shot.power*1.35,.44,1)
 if(!ai&&((!isPutt&&d>215)||env.advanced))return shot
 let best=Infinity,chosen=shot,tests=ai?9+quality*6:isPutt?6:recovery?6:4
 for(let n=0;n<tests;n++){
  if(n===6||n===12||n===17){
   const otherClub=isPutt?15:clamp(club+(n===6?-2:n===12?2:-1),sand?10:0,14)
   shot={...chosen,club:otherClub,angle:aim+(n===6?-.11:n===12?.11:0),power:clamp(guess(otherClub),.03,1),type:n===17?'standard':type}
   if(n===17&&ai&&d>65){
    const z=p.z-Math.min(d*.63,145)
    target={x:c.center(z),z};shot.angle=heading(p,target);shot.power*=.8
   }
  }
  const b=simulate(env,p,shot)
  const land=c.surface(b.x,b.z)
  const score=dist(b,pin)+(b.penalty?190:0)+(land==='sand'?12:land==='rough'?5:0)+b.hits*2-(b.holed?1000:0)
  if(score<best){chosen=shot;best=score}
  if(b.holed||(!ai&&score<.55))break
  const desired=dist(p,target),actual=dist(p,b)
  const signed=Math.atan2(Math.sin(aim-heading(p,b)),Math.cos(aim-heading(p,b)))
  shot={...shot,angle:shot.angle+clamp(signed*.91,-.17,.17),
    power:clamp(shot.power*Math.pow(clamp((desired+(isPutt?.16:0))/Math.max(.01,actual),.46,2.5),isPutt?.49:.61),.033,1)}
  if(b.penalty||b.hits>0){shot.angle=aim+(n%2?1:-1)*(.08+.032*n);shot.power*=.91}
 }
 if(ai){
  let err=(quality===2?.004:quality===1?.013:.03)*(ai.person===4?.58:ai.person===8&&isPutt?.34:ai.person===9?1.6:1)
  if(isPutt)err*=Math.min(.55,d/8)
  const rand=ai.rand||Math.random
  chosen={...chosen,angle:chosen.angle+(rand()-.5)*err*2,power:clamp(chosen.power*(1+err*(rand()-.5)*2.2),.025,1)}
 }
 return chosen
}
