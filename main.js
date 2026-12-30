import * as T from './vendor/three.js'
import {clamp,random,dist,heading,shift,clubs,balls,personalities,plan,simulate,launch,step,STEP,DEG,terrainTypes} from './physics.js'
import {createCourse,themes} from './course.js'
import {createScenery} from './scenery.js'
import {golfers} from './golfer.js'
import {view,setupScreen,views} from './view.js'
import {unlock,mute,sfx,ambient} from './sound.js'
import {$,icon,clubIcon,orb,makeMap,message,meter,round,relative,yards,fmt,safe,vault} from './hud.js'

const modes={
 classic:['Classic Crater Golf','Lowest score wins. Choose when to spend your special balls.'],
 battle:['Battle Golf','Open greens and direct interference. Use shields to protect your lie.'],
 traditional:['Traditional Golf','Standard balls only. Lowest score wins.'],
 demolition:['Demolition Golf','Break striped targets and barrels. Each one deducts two strokes.'],
 race:['Simultaneous Racing','One human races live AI. First to finish wins, with a time penalty for shots over par.'],
 championship:['Crater Championship','Nine or eighteen holes. Your special ball supply must last the whole round.'],
 king:['King of the Green','The green shifts after each stroke. Closest after three shots wins. Sink it to lock in zero.'],
 trick:['Trick Shot Challenge','Bank a shot, skip across water or use a ramp. Each qualifying shot earns one stroke off.'],
 mini:['Miniature Crater Golf','Short holes with rails, moving obstacles and tight approaches.'],
 endless:['Endless Golf','Play new holes until you decide to finish. The scenery changes on each hole.'],
 sandbox:['Creative Sandbox','Unlimited balls, adjustable gravity and weather, and an obstacle editor.']
}
const weathers=['Sunny','Overcast','Rain','Heavy rain','Thunderstorm','Fog','Snow','Blizzard','Sunrise','Sunset','Moonlight']
const qualityNames=['Low','Medium','High','Ultra','Cinematic'],difficulties=['Casual','Club','Expert']
const seed=()=>Math.random().toString(36).slice(2,8).toUpperCase()
const base={mode:'classic',theme:0,seed:seed()+'-4',weather:'Sunny',quality:1,blur:false,humans:1,cpu:0,holes:1,roster:[0,1,2,3],difficulty:1,person:-1,
 format:'Stroke play',inventory:4,protect:true,direct:false,radius:10,intensity:1,abilities:'Limited',assisted:true,guide:true,grid:true,cinematic:true,recovery:true,
 preserve:false,mulligans:true,penalty:4,travel:'Instant',evolving:false,gravity:0,muted:false,kit:'Original',trail:'White'}
const keyDefaults={swing:'Space',prev:'KeyQ',next:'KeyE',ball:'KeyB',spin:'KeyR',cam:'KeyC',map:'KeyM',score:'Tab',interact:'KeyF',forward:'KeyW',left:'KeyA',back:'KeyS',right:'KeyD',sprint:'ShiftLeft',pause:'Escape',replay:'KeyV',grid:'KeyG'}
const blankStats=()=>({holes:0,aces:0,drive:0,putt:0,birdies:0,eagles:0,crater:0,area:0,trick:0,wins:0,lowest:null,best:null,usage:{},themes:{},history:[]})
let opts={...base},stats=blankStats(),keys={...keyDefaults},saved=[],screen,scene,env,c,s,v,map,pin,players=[],me,shot,preview,holeNo,courseSeed,parLog,mode=0,prevMode=0
let phase='loading',paused=false,flights=[],walker=null,replay=null,orbit={r:16,pitch:.49,yaw:0},highlights=[],undo=null,roundTime=0,clock=0,delay=0,timing=0,frame=0,acc=0,windRand,currentMenu='',dirty=false,rebind=null,editor=null,turnID=0
const held=new Set(),sum=a=>a.reduce((x,y)=>x+y,0)
const save=(k,v)=>vault(k,v).catch(()=>message('Storage unavailable. This session will stay in memory.'))
const prefs=()=>save('prefs',Object.fromEntries(['quality','blur','guide','assisted','grid','cinematic','muted','travel','trail','kit','roster'].map(k=>[k,opts[k]])))
function setWeather(w){
 opts.weather=w
 const wet=w==='Rain'?.55:w==='Heavy rain'||w==='Thunderstorm'?1:0,snow=w==='Snow'||w==='Blizzard'
 let speed=opts.theme===11?0:(1.2+windRand()*3.4+([3,8].includes(opts.theme)?3:0)+wet*3+(w==='Blizzard'?7:0))
 let ang=windRand()*6.283
 Object.assign(env,{wind:{x:Math.sin(ang)*speed,z:-Math.cos(ang)*speed},speed,wet,g:opts.gravity||(opts.theme===11?1.62:9.81)})
 c.setWeather(w);v?.weather(w)
 $('wind').textContent=Math.round(speed*2.237)
 $('sky').innerHTML=icon(wet?'rain':w==='Moonlight'?'moon':snow||['Fog','Overcast'].includes(w)?'cloud':'sun')
 $('weather').title=w
}
function cost(t){
 return t==='standard'?0:opts.abilities==='Points'&&['crater','mountain','gravity','split','shockwave','teleport'].includes(t)?2:1
}
function charges(){return opts.mode==='traditional'||opts.abilities==='Off'?0:opts.mode==='sandbox'||opts.abilities==='Unlimited'?Infinity:opts.abilities==='Earned'?1:opts.abilities==='Points'?opts.inventory*2:opts.abilities==='Milestones'?1+Number(stats.holes>=1)+Number(stats.holes>=3)+Number(stats.holes>=6):opts.inventory}
function begin(config,course){
 if(replay)stopReplay(false);closePanel()
 opts={...config};opts.racing=opts.mode==='race'
 if(opts.racing){opts.humans=1;opts.cpu=Math.max(opts.cpu,1);opts.holes=1}
 if(opts.mode==='championship'&&opts.holes!==18)opts.holes=9
 if(opts.mode==='endless')opts.holes=Infinity
 if(opts.mode==='traditional')opts.abilities='Off'
 if(opts.racing||opts.mode==='sandbox'||opts.cpu+opts.humans<2)opts.format='Stroke play'
 if(opts.mode==='sandbox'){opts.humans=1;opts.cpu=0;opts.abilities='Unlimited';opts.protect=false;opts.recovery=true}
 if(opts.mode==='king')opts.protect=false
 mute(opts.muted);$('audio').innerHTML=icon(opts.muted?'mute':'sound')
 players=Array.from({length:opts.cpu+opts.humans},(_,i)=>{
  const cpu=i>=opts.humans,golfer=cpu?(opts.roster[0]+i*5)%16:opts.roster[i],person=opts.person<0?(i+1)%10:opts.person
  const g=golfers[golfer]
  return {i,cpu,golfer,person,hand:g.hand,color:g.color,name:cpu?g.name:opts.humans===1?'You':'Player '+(i+1),scores:[],values:[],charges:charges(),uses:0,wins:0,history:[]}
 })
 holeNo=1;parLog=[];roundTime=0;newHole(course)
}
function snapshot(){return {ground:c.snapshot(),scenery:s.snapshot(),fields:structuredClone(env.fields)}}
function restore(state){c.restore(state.ground);s.restore(state.scenery);env.fields=structuredClone(state.fields||[]);map?.draw()}
function newHole(course){
 if(!$('carry'))$('assist').innerHTML=icon('drag')+' Drag to aim <i></i> <b id="carry"></b>'
 fast=false
 if(v){v.dispose();s.dispose();c.dispose();scene.clear();v=null;map=null}
 phase='loading';$('loading').hidden=false;mode=0;flights=[];walker=null;highlights=[];undo=null;roundTime=0;turnID=0;acc=0
 courseSeed=course?.seed||(holeNo===1?opts.seed:opts.seed+'-'+holeNo+'H')
 if(opts.mode==='endless'&&holeNo>1)opts.theme=(opts.theme+1+Math.floor(random(courseSeed)()*11))%12
 const conf={...opts,seed:courseSeed,mode:opts.layoutMode||opts.mode}
 scene=new T.Scene()
 c=createCourse(scene,conf);s=createScenery(scene,c,conf);pin={x:0,z:-c.length};parLog.push(c.par)
 windRand=random(courseSeed+'/air');env={c,s,fields:[],mini:conf.mode==='mini',advanced:!opts.assisted}
 setWeather(opts.weather);v=view(screen,scene,env,opts)
 if(course)restore(course.state)
 map=makeMap(c,s)
 for(let p of players){
  if(opts.mode!=='championship')p.charges=charges()
  Object.assign(p,{x:0,z:0,strokes:0,bonus:0,shield:0,finished:false,fly:null,last:null,shot:null,start:null,motion:'idle',cpuWait:1.8+p.i*.62,finishTime:0,tricks:0,targets:0,swings:0})
 }
 $('courseName').textContent=themes[opts.theme].replace('Mountain Golf','Mountain').replace('Forest Championship','Forest Club')
 $('number').textContent=String(holeNo).padStart(2,'0')
 $('par').textContent='PAR '+c.par+'   •   '+yards(c.length)+' YD'
 $('race').textContent=''
 ready(players[0])
 const owner=c
 Promise.race([s.ready||Promise.resolve(),new Promise(r=>setTimeout(r,5000))]).catch(err=>{console.warn(err);message('Scenery could not load. Refresh to retry.',6)}).then(()=>{
  if(c===owner){predict();$('loading').hidden=true}
 })
}
function stable(){return !paused&&phase==='aim'&&!me.cpu&&!replay&&!walker}
function ready(p){
 me=p;me.start=me.fly=me.last=null;me.motion='idle';walker=null;mode=mode===7?0:mode
 let d=dist(p,pin)
 let type='standard'
 if(p.charges>0&&d>24){
  if(!p.cpu&&p.strokes===0&&!['king','mini','trick','race','championship'].includes(opts.mode))type='crater'
  if(opts.mode==='trick'&&!p.strokes)type='rubber'
 }
 shot=p.cpu?aiPlan(p):plan(env,p,golfers[p.golfer].power)
 if(!p.cpu){shot.type=shot.pick=cost(type)<=p.charges?type:'standard'}
 if(!p.cpu&&shot.loft>3)message('Recovery lie · Added '+Math.round(shot.loft)+'° of loft')
 p.shot=shot;orbit={r:Math.min(60,c.length*.24+8),pitch:.48,yaw:shot.angle}
 phase=p.cpu?'ai':'aim';delay=1.55
 if(!p.cpu&&opts.mode==='race'&&roundTime===0)message('Race starts with your first swing',2)
 predict();status()
}
function status(){
 $('turn').hidden=false
 $('whose').textContent=me.name+(me.shield?' ◇':'')
 $('stroke').textContent='Stroke '+(me.strokes+(['aim','timing','ai','swing'].includes(phase)?1:0))
 $('total').textContent=relative(sum(me.scores)-sum(parLog.slice(0,me.scores.length)))
 $('aimui').hidden=!!walker||!!replay||!['aim','timing'].includes(phase)
 $('playback').hidden=!!replay||(!walker&&['aim','timing','complete'].includes(phase))
 $('replaybar').hidden=!replay
 $('advance').textContent=walker?'Back to ball':phase==='result'?'Continue':'Skip'
 $('map').hidden=!!replay||mode===7
 $('view').textContent=mode===0?'Camera':views[mode]
 if(walker)readout(walker.cart?'Driving cart':walker.auto?'Auto travel':'Exploring','WASD move · F cart · C view')
 if(phase==='ai')readout(me.name+' · '+clubs[shot.club].name,personalities[me.person]+' · '+balls[shot.type][0])
 if(phase==='swing')readout(me.name+' · '+clubs[shot.club].name,balls[shot.type][0]+' · '+Math.round(shot.power*100)+'%')
}
function predict(){
 if(!me||!['aim','ai'].includes(phase))return
 preview=simulate(env,me,shot,true)
 const point=preview.first||preview
 $('carry').textContent=opts.guide?(preview.penalty&&point.surface==='water'?'Water · ':'')+fmt(dist(me,point))+(shot.club===15?' roll':' carry'):c.surface(me.x,me.z).toUpperCase()
 $('clubname').textContent=clubs[shot.club].name;$('stick').innerHTML=clubIcon(shot.club)
 $('ballname').textContent=balls[shot.type][0]
 $('ball').querySelector('.orb').outerHTML=orb(shot.type)
 $('ball').title=balls[shot.type][1]+' · '+(me.charges===Infinity?'Unlimited':me.charges+(opts.abilities==='Points'?' points left':' specials left'))
 $('ball').disabled=opts.mode==='traditional';$('club').disabled=env.mini
 $('spin').disabled=shot.club===15
 meter(shot.power*100,false);map.render(players,me,opts.guide?preview:null)
 dirty=false
}
function aiPlan(p){
 const d=dist(p,pin),g=golfers[p.golfer],person=p.person,rand=random(courseSeed+p.i+'/'+p.strokes)
 let type='standard'
 if(p.charges>0&&d>28){
  const prefs=['standard','shockwave','rubber','roller','precision','sand','repair','feather','precision','chaos']
  type=prefs[person]
  if(type==='chaos')type=['crater','rubber','shockwave','ice'][Math.floor(rand()*4)]
  if(opts.mode==='demolition')type='shockwave'
  const check=simulate(env,p,{...plan(env,p,g.power),type})
  if(check.penalty==='Water hazard')type=person===6?'bridge':'ice'
  if(check.hits&&person!==0)type='shockwave'
  if(opts.direct&&players.some(r=>r!==p&&!r.finished&&dist(check,r)<14))type=person===5?'repulsion':'crater'
 }
 return plan(env,p,g.power,{difficulty:opts.difficulty,type:cost(type)<=p.charges?type:'standard',person,rand})
}
function readout(a,b=''){$('readout').innerHTML='<b>'+safe(a)+'</b><small>'+safe(b)+'</small>'}
function swing(){
 if(walker){leaveWalk();return}
 if(paused||replay)return
 if(phase==='complete'){scores();return}
 if(['swing','flight','result','ai'].includes(phase)){advance();return}
 if(phase==='timing'){confirmSwing();return}
 if(!stable())return
 if(dirty)predict()
 unlock()
 phase='timing';timing=0;meter(0,true);$('assist').innerHTML='Press Space or click at the center'
}
function confirmSwing(){
 const q=opts.assisted?.1:.035,delta=timing-.5,miss=Math.sign(delta)*Math.max(0,Math.abs(delta)-q)
 const control=clubs[shot.club].control*golfers[me.golfer].control
 let err=miss*(opts.assisted?.094:.31)*(shot.type==='precision'?.1:1)/control
 if(shot.club===15)err*=.6
 if(!opts.racing&&opts.mulligans&&!me.cpu){
  undo={state:snapshot(),player:me.i,roster:players.map(p=>({...p,start:null,last:null,fly:null})),stats:structuredClone(stats),shot:{...shot},turnID}
 }
 shot.angle+=err;shot.side+=err*2.8;shot.power*=1-Math.abs(err)*.63
 $('assist').innerHTML=icon('drag')+' Drag to aim <i></i> <b id="carry"></b>'
 if(Math.abs(delta)<=q)message('Perfect contact',.9)
 startSwing(me)
}
function startSwing(p){
 p.start={x:p.x,z:p.z};p.swing=0;p.motion='swing';p.last=null
 if(p===me){phase='swing';status()}
}
function hit(p){
 const sh=p.shot,b=launch(env,p,sh)
 p.fly=b;b.player=p;b.trace=[];p.strokes++;p.swings++
 if(sh.type!=='standard'){
  p.charges-=cost(sh.pick||sh.type);p.uses++
  if(!p.cpu){let k=sh.pick||sh.type;stats.usage[k]=(stats.usage[k]||0)+1}
 }
 if(sh.type==='shield')p.shield=3
 if(sh.type==='split')for(let side of [-1,1]){
  const mini=launch(env,p,{...sh,type:'crater',power:sh.power*.97,angle:sh.angle+side*.078})
  mini.extra=true;mini.player=p;flights.push(mini)
 }
 flights.push(b)
 if(p===me){
  phase='flight';b.before=snapshot();sfx(sh.club===15?'putt':'strike',sh.club<3)
  if(c.surface(p.x,p.z)==='sand')sfx('sand')
  status()
 }
}
function applyImpact(b){
 const p=b.player,t=b.type,{x,z,angle}=b
 if(b.effect)return
 b.effect=true
 let r=(b.extra?.52:1)*({drill:.42,shockwave:1.55,bridge:1.8,repulsion:1.7,magnet:1.8,mud:.75,sand:.72,water:.68}[t]||1)*Math.min(opts.radius,env.mini?3.8:22)
 const safeGreen=opts.protect&&dist(b,pin)<r+c.greenRadius
 if(safeGreen&&t!=='repair'&&t!=='shield'){
  if(t!=='standard'&&p===me)message('Protected green',1.2)
  return
 }
 const destructive=['shockwave','crater','earth','drill','split','heavy'].includes(t)
 let changes=0
 if(terrainTypes.includes(t)){
  changes=c.deform(t,x,z,angle,r,opts.intensity)
  if(!p.cpu){stats.area+=changes||0;if(t==='crater'&&changes>0)stats.crater=Math.max(stats.crater,2*r)}
 }
 if(['foam','seed','boulder'].includes(t)){let a=shift(b,angle,2.7);s.add(t,a.x,a.z,angle)}
 if(t==='gravity')env.fields.push({x,z,turns:4})
 if(destructive||changes||t==='magnet'||t==='repulsion'){
  const n=s.impact(t,x,z,t==='heavy'?1.75:r,angle);p.targets+=n
  if(opts.mode==='demolition')p.bonus+=n*2
  if(n)sfx('break')
  if(destructive){v.burst(b,t,b.extra?44:154);sfx('boom')}
  else {v.burst(b,t,38);sfx('magic')}
  if(opts.direct)for(let other of players){
   if(other===p||other.finished||other.fly||other.shield||dist(b,other)>r)continue
   const push=t==='magnet'?-1:1,d=dist(b,other)
   if(!['magnet','repulsion','shockwave','crater','mountain','earth'].includes(t))continue
   const a=heading(b,other),m=shift(other,a,push*Math.min(t==='magnet'?d*.85:12,(r-d)*.9+2))
   if(c.inside(m.x,m.z)&&c.surface(m.x,m.z)!=='water'){Object.assign(other,m);b.interfered=true}
  }
 }
 if(changes||destructive||['foam','seed','boulder','magnet','repulsion'].includes(t))map.draw()
 b.afterTime=b.t
}
function event(name,b,obj){
 const p=b.player
 if(name==='impact')applyImpact(b)
 if(name==='hit'){
  if(['heavy','shockwave','crater','drill'].includes(b.type)&&!b.effect)applyImpact(b)
  sfx('bounce',.8)
 }
 if(name==='splash'){c.splash(b.x,b.z);sfx('splash');v.burst(b,'water',67)}
 if(name==='bounce')sfx(obj==='sand'?'sand':'bounce',clamp(Math.abs(b.vy)/12,.1,1))
 if(name==='cup')sfx('cup')
 if(name==='lip'&&p===me)message('Lip out',1.4)
}
function safeDrop(p,from=p){
 for(let i=0;i<36;i++){
  const z=clamp(from.z+Math.ceil(i/2)*(i%2?-1:1),-c.length+2,0),x=c.center(z)
  if(c.inside(x,z)&&c.surface(x,z)!=='water'&&!s.collide(x,c.height(x,z)+.16,z,.3)){p.x=x;p.z=z;return}
 }
 p.x=p.z=0
}
function scoreName(p){
 if(p.strokes===1&&p.last?.holed)return 'Hole in one'
 return ({'-3':'Albatross','-2':'Eagle','-1':'Birdie',0:'Par',1:'Bogey',2:'Double bogey',3:'Triple bogey'})[p.strokes-c.par]||relative(p.strokes-c.par)+' to par'
}
function finishBall(b){
 if(b.extra)return
 const p=b.player,d=dist(p.start,b),putt=p.shot.club===15
 p.fly=null;p.last=b;p.motion=b.holed?'cheer':b.penalty?'miss':'idle'
 if(b.penalty){
  p.strokes++
  if(opts.recovery&&b.first&&!b.holed&&dist(b.first,pin)>10){
   const u=shift(b.first,b.angle,-7)
   if(c.inside(u.x,u.z)&&c.surface(u.x,u.z)!=='water'&&dist(u,pin)>10)Object.assign(p,u)
  }
  if(p===me)sfx('bad')
 }else{p.x=b.x;p.z=b.z}
 const trick=b.hits>0||b.skips>0||b.type==='ramp'
 if(opts.mode==='trick'&&trick){p.tricks++;p.bonus++}
 if(opts.abilities==='Earned'&&!b.penalty&&dist(p,pin)<dist(p.start,pin)*.5&&opts.mode!=='traditional')p.charges++
 if(!p.cpu){
  if(p.swings===1&&!b.penalty&&!putt)stats.drive=Math.max(stats.drive,d)
  if(putt&&b.holed)stats.putt=Math.max(stats.putt,d)
  if(trick&&!b.penalty)stats.trick=Math.max(stats.trick,d)
  save('stats',stats)
 }
 if(opts.mode==='king'&&!b.holed){
  const a=turnID*2.4;c.deform(turnID%2?'mountain':'crater',Math.sin(a)*4,pin.z+Math.cos(a)*4,a,3.8,.42)
 }
 const pickup=opts.mode!=='sandbox'&&p.strokes>=c.par+8
 p.finished=!!b.holed||pickup||opts.mode==='king'&&p.swings>=3
 p.finishTime=roundTime+Math.max(0,p.strokes-c.par)*opts.penalty+(pickup&&!b.holed?180:0)
 if(p===me){
  phase='result';delay=b.holed?2.6:me.cpu?1.25:2.35
  let result=b.penalty?b.penalty+'  +1':b.holed?scoreName(p):pickup?'Stroke limit':fmt(d)+' · '+c.surface(p.x,p.z)
  let desc=balls[b.type][0]+' · '+(b.holed?p.strokes+' strokes':fmt(dist(p,pin))+' to pin')
  if(opts.mode==='demolition')desc+=' · '+p.targets+' targets'
  if(b.interfered)desc+=' · Rival moved'
  readout(result,desc);status();map.render(players,me)
  b.trace.push({x:b.x,y:b.y,z:b.z,t:b.t})
  if(!opts.racing){
   highlights.push({trace:b.trace,before:b.before,after:snapshot(),impact:b.afterTime??b.t,title:me.name+' · '+result,shot:{...shot}})
   if(highlights.length>12)highlights.shift()
  }
 }else{
  p.cpuWait=2+Math.min(7,d/24);p.start=null
 }
}
function endTurn(){
 const before=c.snapshot(),refresh=before.edits.some(e=>e.end===before.turn+1)||s.objects.some(o=>o.expires===before.turn+1)
 turnID++;c.nextTurn();s.nextTurn()
 env.fields=env.fields.filter(f=>--f.turns>0)
 for(const p of players){
  if(p.shield)p.shield--
  if(!p.finished&&!p.fly&&c.surface(p.x,p.z)==='water')safeDrop(p)
 }
 if(opts.evolving&&turnID%4===0)setWeather(weathers[Math.floor(windRand()*weathers.length)])
 if(refresh||opts.evolving||opts.mode==='king'||me.last?.effect&&me.last?.type!=='standard')map.draw()
}
function advance(){
 if(phase==='result'){
  if(opts.racing&&me.finished){if(players.every(p=>p.finished)||roundTime>=me.finishTime)complete();else{delay=.4;readout('Race finish',round(me.finishTime)+' seconds · Waiting for rivals')}return}
  if(flights.some(b=>b.extra&&b.player===me))return
  if(!opts.racing&&opts.travel==='Walk'&&!me.finished&&!me.cpu&&dist(me.start,me)>3&&!me.traveled){
   me.traveled=true;walk(true);return
  }
  me.traveled=false
  endTurn()
  if(opts.racing){ready(me);return}
  if(players.every(p=>p.finished)){complete();return}
  let pi=me.i
  do{pi=(pi+1)%players.length}while(players[pi].finished)
  ready(players[pi])
 }else if(phase==='ai')startSwing(me)
 else if(phase==='swing'||phase==='flight'){fast=true}
}
function valuation(p){
 if(opts.racing)return p.finished?p.finishTime:roundTime+300+dist(p,pin)
 if(opts.mode==='king')return round(dist(p,pin))
 return p.strokes-p.bonus
}
function ranking(){
 if(opts.format==='Teams'&&players.length>1){
  return [0,1].map(i=>({name:'Team '+(i?'B':'A'),value:sum(players.filter(p=>p.i%2===i).map(p=>sum(p.values)))/players.filter(p=>p.i%2===i).length})).sort((a,b)=>a.value-b.value)
 }
 return players.map(p=>({name:p.name,value:opts.format==='Match play'?-p.wins:sum(p.values)})).sort((a,b)=>a.value-b.value)
}
function complete(){
 if(phase==='complete')return
 phase='complete';flights=[];status()
 if(opts.preserve)storeCourse('Round '+opts.seed+' · '+holeNo,false)
 let min=Math.min(...players.map(valuation))
 for(let p of players){
  p.scores.push(p.strokes);p.values.push(valuation(p))
  if(valuation(p)===min&&players.filter(q=>valuation(q)===min).length===1)p.wins++
  if(!p.cpu&&p.last?.holed&&opts.mode!=='sandbox'){
   stats.holes++
   stats.best=Math.min(stats.best??100,p.strokes)
   if(p.strokes===1)stats.aces++
   if(p.strokes===c.par-1)stats.birdies++
   if(p.strokes===c.par-2)stats.eagles++
   stats.themes[themes[opts.theme]]=Math.min(stats.themes[themes[opts.theme]]??100,p.strokes-c.par)
  }
 }
 if(holeNo>=opts.holes)saveRound()
 save('stats',stats);scores()
}
function saveRound(){
 const r=ranking(),tie=r.length>1&&r[0].value===r[1].value
 if(r.length>1&&!tie&&(r[0].name===players[0].name||r[0].name==='Team A'))stats.wins++
 const total=sum(players[0].scores),delta=total-sum(parLog)
 if(opts.mode!=='sandbox'&&!opts.racing&&opts.mode!=='king')stats.lowest=Math.min(stats.lowest??999,delta)
 stats.history.unshift({title:modes[opts.mode][0],holes:holeNo,seed:opts.seed,total,delta,winner:tie?'Tie':r[0].name})
 stats.history.length=Math.min(stats.history.length,40);save('stats',stats)
}
let fast=false
function update(dt){
 clock+=dt
 if(replay){replayTick(dt);return}
 if(phase==='complete')return
 if(opts.racing&&(me.strokes||phase==='timing'||phase==='swing')){
  roundTime+=dt
  $('race').textContent=round(roundTime)+' s · '+players.filter(p=>p.finished).length+'/'+players.length+' finished'
  for(let p of players)if(p.cpu&&!p.finished&&!p.fly&&p.motion!=='swing'){
   p.cpuWait-=dt
   if(p.cpuWait<=0){p.shot=aiPlan(p);startSwing(p)}
  }
  const winner=players.find(p=>p.finished&&p.finishTime<=roundTime)
  if(winner){complete();return}
 }
 if(walker){moveWalker(dt);if(!opts.racing)return}
 if(phase==='aim'&&!walker){
  let dir=(held.has('ArrowRight')?1:0)-(held.has('ArrowLeft')?1:0)
  const power=(held.has('ArrowUp')?1:0)-(held.has('ArrowDown')?1:0)
  if(dir||power){
   shot.angle+=dir*dt*(held.has(keys.sprint)?.08:.44)
   shot.power=clamp(shot.power+power*dt*.34,.01,1);dirty=true
  }
  if(dirty)predict()
 }
 if(phase==='timing'){
  timing+=dt/(opts.assisted?1.6:1.04);meter(Math.min(100,timing*100),true)
  if(timing>=1){timing=1;confirmSwing()}
 }
 if((phase==='result'||phase==='ai')&&!walker){
  delay-=dt*(fast?6:1)
  if(delay<=0){fast=false;advance()}
 }
 for(let p of players)if(p.motion==='swing'){
  const old=p.swing;p.swing+=dt*(fast?4:1)/(p.shot.club===15?1.05:1.57)
  if(old<.49&&p.swing>=.49&&p===me&&p.shot.club!==15)sfx('swing')
  if(old<.6&&p.swing>=.6)hit(p)
  if(p.swing>=1)p.motion='idle'
 }
 if(flights.length){
  const focus=me.fly
  let slow=opts.cinematic&&focus&&focus.type!=='standard'&&focus.first&&focus.t-focus.first.t<.43
  acc+=dt*(fast&&!opts.racing?12:slow&&!opts.racing?.58:1)
  while(acc>=STEP&&flights.length){
   acc-=STEP
   for(let j=flights.length-1;j>=0;j--){
    const b=flights[j]
    if(b.trace&&((b.t*100+.5)|0)%4===0)b.trace.push({x:b.x,y:b.y,z:b.z,t:b.t})
    step(b,env,event)
    if(b.done){flights.splice(j,1);finishBall(b)}
   }
  }
  if(!flights.length){acc=0;fast=false}
  if(me.fly){
   const b=me.fly
   readout(fmt(dist(me,b)),b.roll?'Rolling · '+c.surface(b.x,b.z):Math.round(Math.hypot(b.vx,b.vy,b.vz)*2.237)+' mph · '+round(Math.max(0,b.y-c.height(b.x,b.z))*3.28)+' ft high')
   if(frame%4===0&&frame>0)map.render(players,b)
  }
 }
}
function draw(dt){
 v.render(dt,{players,me,shot,preview,phase,mode,walker,trace:replay?.clip.trace||me.fly?.trace||me.last?.trace,replay,opts,orbit,flights})
}
let prev=performance.now()
function loop(now){
 let dt=Math.max(0,Math.min(.1,(now-prev)/1000));prev=now;frame++
 if(v&&(!$('loading').hidden||paused)){
  if(paused)pollPad(dt)
  if(paused&&frame%90===0)draw(0)
 }else if(v){
  pollPad(dt);update(dt);draw(dt);if(frame%12===0)ambient(opts.theme,env.speed,env.wet,walker?.cart&&walker.speed>0)
 }
 requestAnimationFrame(loop)
}
function walk(auto=false){
 const start=auto?me.start:me
 walker={x:start.x,z:start.z,angle:auto?heading(start,me):shot.angle,first:false,cart:false,speed:0,pitch:0,gait:0,auto}
 status()
}
function leaveWalk(){
 if(!walker)return
 const auto=walker.auto;walker=null;status();if(auto)advance()
}
function moveWalker(dt){
 const w=walker
 let forward=Number(held.has(keys.forward))-Number(held.has(keys.back)),turn=Number(held.has(keys.right))-Number(held.has(keys.left))
 if(w.auto){
  if(dist(w,me)<.95){leaveWalk();return}
  w.angle=heading(w,me);forward=1
 }
 w.angle+=turn*dt*(w.cart?1.7:2.1)
 let u=w.cart?12:w.auto?Math.min(18,dist(w,me)*3):held.has(keys.sprint)?5.8:2.05
 const pos=shift(w,w.angle,forward*u*dt)
 if(c.inside(pos.x,pos.z)&&(w.auto||c.surface(pos.x,pos.z)!=='water'&&!s.collide(pos.x,c.height(pos.x,pos.z)+.62,pos.z,w.cart?.69:.19))){
  Object.assign(w,pos);w.speed=Math.abs(u*forward)
 }else w.speed=0
 w.gait+=w.speed?dt:0
 if(!w.cart&&w.speed&&Math.floor(w.gait*(w.speed>3?3:2))!==w.foot){w.foot=Math.floor(w.gait*(w.speed>3?3:2));sfx('step')}
 if(frame%5===0)map.render(players,w)
}
function cycleCamera(){
 if(replay||(!walker&&phase!=='aim'))return
 if(walker){walker.first=!walker.first;return}
 mode=(mode+1)%views.length;status();message(views[mode]+' view',1)
}
function setClub(i){
 if(env.mini)return
 shot.club=(i+clubs.length)%clubs.length
 shot.loft=0;shot.side=0;shot.spin=0
 sfx('club');predict()
}
function setBall(k){
 if(!stable()||me.charges<cost(k))return
 shot.pick=k
 if(k==='chaos'){
  k=['ramp','drill','ice','roller','gravity','crater','mountain','repulsion'][Math.floor(random(courseSeed+turnID)()*8)]
  message('Chaos selected '+balls[k][0])
 }
 shot.type=k;predict();sfx('club')
}
function keyHints(){
 const show=k=>keys[k].replace('Key','').replace('Arrow','').replace('Digit','').toUpperCase()
 for(const [id,key] of [['ball','ball'],['map','map'],['cam','cam'],['spin','spin'],['swing','swing']]){
  $(id).querySelector('kbd').textContent=show(key)
 }
 $('club').querySelector('kbd').textContent=show('prev')+' '+show('next')
}
function keyAction(code){
 if(code===keys.pause){
  if(paused)closePanel()
  else if(replay)stopReplay()
  else if(walker)leaveWalk()
  else menu()
  return
 }
 if(paused)return
 if(replay){if(code===keys.swing)replay.playing=!replay.playing;return}
 if(code===keys.cam&&(walker||phase==='aim')){cycleCamera();return}
 if(code===keys.interact){
  if(walker&&!walker.auto){walker.cart=!walker.cart;status()}
  else if(stable())walk()
  return
 }
 if(walker){if(code===keys.swing)leaveWalk();return}
 if(code===keys.swing){swing();return}
 if(code===keys.score){scores();return}
 if(code===keys.replay){showReplays();return}
 if(!stable())return
 if(code===keys.prev)setClub(shot.club-1)
 if(code===keys.next)setClub(shot.club+1)
 if(code===keys.ball&&opts.mode!=='traditional')chooseBall()
 if(code===keys.spin)shape()
 if(code===keys.grid){opts.grid=!opts.grid;message('Putting grid '+(opts.grid?'on':'off'))}
 if(code===keys.map){if(mode===7)mode=prevMode;else{prevMode=mode;mode=7}status()}
 if([keys.forward,keys.back,keys.left,keys.right].includes(code))walk()
}
window.addEventListener('keydown',e=>{
 if(rebind){
  e.preventDefault()
  if(e.code!=='Escape'){
   const prev=Object.keys(keys).find(k=>keys[k]===e.code)
   if(prev)keys[prev]=keys[rebind]
   keys[rebind]=e.code;save('keys',keys);keyHints()
  }
  rebind=null;controls();return
 }
 if(paused&&e.code!==keys.pause&&e.code!=='Escape'&&e.code!==keys.score)return
 if(!paused&&e.target.closest('button')&&e.code==='Enter')return
 if(e.code==='Tab'&&paused&&currentMenu!=='score')return
 if(!Object.values(keys).includes(e.code)&&!e.code.startsWith('Arrow')&&e.code!=='Escape')return
 e.preventDefault();unlock();held.add(e.code)
 if(!e.repeat){if(paused&&(e.code==='Escape'||e.code===keys.score))closePanel();else keyAction(e.code)}
})
window.addEventListener('keyup',e=>held.delete(e.code))
window.addEventListener('blur',()=>held.clear())
window.addEventListener('pointerdown',()=>unlock(),{once:true})
let drag
$('game').onpointerdown=e=>{
 if(e.button!==0)return
 $('game').setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,moved:0}
}
$('game').onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy)
 if(walker){walker.angle+=dx*.005;walker.pitch=clamp(walker.pitch-dy*.02,-4,4)}
 else if(replay||mode===4){orbit.yaw-=dx*.007;orbit.pitch=clamp(orbit.pitch+dy*.006,-.1,1.54)}
 else if(stable()){shot.angle+=dx*(shot.club===15?.0011:.0024);dirty=true}
}
$('game').onpointerup=()=>{if(drag&&drag.moved<5&&!walker&&!replay)swing();drag=null}
$('game').onpointercancel=()=>drag=null
$('game').onwheel=e=>{if(replay||mode===4)orbit.r=clamp(orbit.r*Math.exp(e.deltaY*.001),1.4,240);else if(stable()){shot.power=clamp(shot.power-Math.sign(e.deltaY)*.01,.01,1);dirty=true}}
$('power').oninput=e=>{if(stable()){shot.power=+e.target.value/100;dirty=true}}
$('advance').onclick=()=>phase==='complete'?scores():walker?leaveWalk():advance()
$('swing').onclick=swing;$('menu').onclick=$('brand').onclick=()=>menu();$('setup').onclick=()=>setup()
$('score').onclick=()=>scores();$('ball').onclick=()=>chooseBall();$('club').onclick=()=>chooseClub();$('spin').onclick=()=>shape()
$('map').onclick=()=>keyAction(keys.map);$('cam').onclick=cycleCamera
$('audio').onclick=()=>{opts.muted=!opts.muted;mute(opts.muted);$('audio').innerHTML=icon(opts.muted?'mute':'sound');prefs()}
let buttons=[]
function pollPad(dt){
 const pad=navigator.getGamepads?.()[0];if(!pad)return
 if(paused){
  const items=[...$('panel').querySelectorAll('button:not(:disabled),select,input')]
  const move=pad.buttons[12]?.pressed&&!buttons[12]?-1:pad.buttons[13]?.pressed&&!buttons[13]?1:0
  if(move)items[(items.indexOf(document.activeElement)+items.length+move)%items.length].focus()
  if(pad.buttons[0]?.pressed&&!buttons[0]&&items.includes(document.activeElement))document.activeElement.click()
  if(pad.buttons[1]?.pressed&&!buttons[1]||pad.buttons[9]?.pressed&&!buttons[9])dismiss()
  buttons=pad.buttons.map(b=>b.pressed);return
 }
 const binding=[keys.swing,keys.pause,keys.ball,keys.cam,keys.prev,keys.next,null,null,keys.score,keys.pause,null,null,keys.forward,keys.back,keys.left,keys.right]
 pad.buttons.forEach((b,i)=>{
  if(b.pressed&&!buttons[i]&&binding[i])keyAction(binding[i])
  if(i>=12&&i<=15&&b.pressed)held.add(binding[i]);else if(i>=12&&i<=15&&buttons[i])held.delete(binding[i])
  buttons[i]=b.pressed
 })
 if(stable()&&Math.abs(pad.axes[0])>.14){shot.angle+=dt*.68*pad.axes[0];dirty=true}
 if(stable()&&Math.abs(pad.axes[1])>.14){shot.power=clamp(shot.power-dt*.4*pad.axes[1],.01,1);dirty=true}
}
function closePanel(){
 paused=false;currentMenu='';$('veil').hidden=true;held.clear();rebind=null
 if(phase==='complete'&&!replay){$('playback').hidden=false;readout('Hole complete','Open scorecard to continue');$('advance').textContent='Scorecard'}
}
async function init(){
 try{
  const [settings,records,bindings,courses]=await Promise.all(['prefs','stats','keys','courses'].map(k=>vault(k)))
  Object.assign(opts,settings);Object.assign(stats,records);Object.assign(keys,bindings);saved=courses||[]
 }catch{message('Local saves unavailable')}
 keyHints();screen=setupScreen()
 begin(opts);requestAnimationFrame(loop)
}
init().catch(e=>{$('loadnote').textContent='Unable to load · '+e.message;console.error(e)})

// Menus use the same state as keyboard and gamepad input.
function panel(title,html,actions=[],wide=false,id='menu'){
 paused=true;held.clear();currentMenu=id;$('veil').hidden=false;$('heading').textContent=title
 $('panel').classList.toggle('wide',wide);$('content').innerHTML=html;$('content').scrollTop=0
 $('footer').replaceChildren()
 for(const [label,fn,primary] of actions){
  let btn=document.createElement('button');btn.textContent=label;btn.onclick=fn
  if(primary)btn.className='lime'
  $('footer').appendChild(btn)
 }
}
function dismiss(){
 if(phase==='complete'&&!replay&&currentMenu!=='score')scores()
 else closePanel()
}
$('close').onclick=dismiss
$('veil').onpointerdown=e=>{if(e.target===$('veil'))dismiss()}
const cols=(a,n=2)=>'<div class="cols '+(n===3?'three':'')+'">'+a.join('')+'</div>'
const option=(key,title,desc='',pic='',active=false)=>'<button class="option '+(active?'selected':'')+'" data-key="'+key+'">'+pic+'<div><strong>'+safe(title)+'</strong><em>'+safe(desc)+'</em></div></button>'
const bindOptions=fn=>document.querySelectorAll('#content [data-key]').forEach(b=>b.onclick=()=>fn(b.dataset.key))
function select(k,label,arr,chosen,indices=false){
 return '<label>'+label+'<select id="s_'+k+'">'+arr.map((v,i)=>{
  const val=indices?i:Array.isArray(v)?v[0]:v
  return '<option value="'+safe(val)+'" '+(val===chosen?'selected':'')+'>'+safe(Array.isArray(v)?v[1]:v)+'</option>'
 }).join('')+'</select></label>'
}
const toggle=(k,label,checked)=>'<label class="toggle"><input type="checkbox" id="s_'+k+'" '+(checked?'checked':'')+'>'+label+'</label>'
const get=k=>$('s_'+k).value
const menuBack=['Back',()=>menu()]
function menu(){
 if(replay){stopReplay();return}
 const atBall=phase==='aim'&&!walker
 let items=[
  ['setup','New round','Modes, players and courses','flag',()=>setup()],
  ['score','Scorecard',modes[opts.mode][0],'score',scores],
  ['settings','Game settings','Graphics, cameras and guides','gear',settings],
  ['stats','Career records',stats.holes+' holes finished','trophy',records],
  ['keys','Controls & tips','How to play and rebind keys','help',controls],
  ['load','Saved courses',saved.length+' modified layouts','map',listCourses]
 ]
 if(atBall)items.push(['walk','Explore','Walk or drive a cart','walk',()=>{closePanel();walk()}])
 if(highlights.length&&(atBall||phase==='complete'||phase==='result'))items.push(['replay','Shot replays','Scrub, orbit or record','replay',showReplays])
 if(atBall||phase==='complete'||phase==='result')items.push(['save','Save this layout','Keep terrain and scenery changes','save',()=>storeCourse(courseSeed+' · '+themes[opts.theme])])
 if(atBall&&opts.recovery)items.push(['drop','Take relief','Drop on the fairway · +1 stroke','target',()=>{
  closePanel();safeDrop(me);me.strokes++;undo=null;ready(me);message('Relief taken · +1')
 }])
 if(atBall&&undo&&me.i===undo.player&&opts.mulligans&&turnID===undo.turnID+1)items.push(['undo','Mulligan','Restore your previous lie and course','replay',()=>{
  closePanel();restore(undo.state);stats=undo.stats;save('stats',stats);turnID=undo.turnID
  players.forEach((p,i)=>Object.assign(p,undo.roster[i]));ready(players[undo.player]);Object.assign(shot,undo.shot);undo=null;highlights.pop();predict();message('Last shot undone')
 }])
 if(opts.mode==='sandbox'&&atBall)items.unshift(['edit','Course editor','Weather, gravity and objects','plus',sandbox])
 panel('Round menu','<p>'+safe(themes[opts.theme])+' · Seed <b>'+safe(courseSeed)+'</b> · '+safe(opts.weather)+'</p><hr>'+cols(items.map(([k,t,d,ico])=>option(k,t,d,icon(ico)))),[['Resume',dismiss,true]],true)
 bindOptions(k=>items.find(t=>t[0]===k)[4]())
}
function setup(d={...opts,seed:seed(),roster:[...opts.roster]}){
 const m=d.mode,cpu=m!=='sandbox',race=m==='race',teams=cpu&&!race,unlimited=m==='sandbox',destructive=m!=='traditional'
 if(m==='championship'&&![9,18].includes(d.holes))d.holes=9
 if(m!=='endless'&&d.holes===Infinity)d.holes=1
 if(!teams)d.humans=1
 if(!cpu)d.cpu=0
 if(race)d.cpu=Math.max(1,d.cpu)
 let top=[
 select('mode','Game mode',Object.entries(modes).map(([k,v])=>[k,v[0]]),m),
 select('theme','Course',themes,d.theme,true),
 select('weather','Weather',weathers,d.weather),
 select('quality','Graphics',qualityNames,d.quality,true),
 '<label>Course seed<input id="s_seed" type="text" maxlength="44" value="'+safe(d.seed)+'" spellcheck="false"></label>'
 ]
 if(!race&&m!=='endless')top.push(select('holes','Holes',m==='championship'?[9,18]:[1,3,6,9,18],d.holes))
 if(race)top.push(select('penalty','Seconds per stroke over par',[0,2,4,6,10],d.penalty))
 const people=[]
 if(teams)people.push(select('humans','Local players',[1,2,3,4],d.humans))
 if(cpu)people.push(select('cpu','AI competitors',race?[1,2,3,4,5,6,7,8]:[0,1,2,3,4,5,6,7,8],d.cpu))
 if(cpu&&d.cpu)people.push(select('difficulty','AI skill',difficulties,d.difficulty,true),select('person','AI strategy',[[-1,'Mixed'],...personalities.map((v,i)=>[i,v])],d.person))
 if(teams&&d.humans+d.cpu>1)people.push(select('format','Scoring',['Stroke play','Match play','Teams'],d.format))
 const rules=[select('assisted','Swing timing',[[true,'Assisted'],[false,'Advanced']],d.assisted)]
 if(destructive&&!unlimited)rules.push(select('abilities','Special balls',['Limited','Points','Earned','Milestones','Unlimited','Off'],d.abilities),select('inventory',m==='championship'?'Specials per round':'Specials per hole',[1,2,3,4,6,8,12,18,36],d.inventory))
 if(destructive)rules.push(select('radius','Crater radius (m)',[3,5,8,10,14,18,22],d.radius),select('intensity','Terrain intensity',[[.55,'Light'],[1,'Normal'],[1.45,'Extreme']],d.intensity))
 if(m!=='king'&&!unlimited&&destructive)rules.push(toggle('protect','Protect the green',d.protect))
 if(cpu&&destructive)rules.push(toggle('direct','Direct interference',d.direct))
 if(!unlimited)rules.push(toggle('recovery','Recovery assistance',d.recovery))
 if(destructive)rules.push(toggle('preserve','Save damage after each hole',d.preserve))
 if(!race)rules.push(toggle('mulligans','Allow mulligans',d.mulligans))
 rules.push(toggle('evolving','Change weather during play',d.evolving))
 const golfersList=Array.from({length:d.humans},(_,i)=>{
  const j=d.roster[i],g=golfers[j]
  return option(i,'P'+(i+1)+' · '+g.name,g.style+' · '+(g.hand==='R'?'Right':'Left')+' handed',portrait(j))
 })
 panel('New round',cols(top,3)+'<div class="info">'+modes[m][1]+'</div><h3>Players</h3>'+cols(people,3)+cols(golfersList)+'<h3>Round rules</h3>'+cols(rules,3)+'<p class="info">Limited shares a supply per golfer. Points doubles the supply and charges 1–2 per special. Earned starts with one and adds a charge for halving the distance. Milestones grants extra charges after 1, 3 and 6 career holes. Teams alternate A and B in roster order. Starting replaces the current round.</p>',[
 ['Shuffle seed',()=>{$('s_seed').value=seed()}],['Tee off',()=>{
  collect();if(!d.seed)d.seed=seed();if(d.humans+d.cpu<2||race)d.format='Stroke play'
  d.gravity=0;delete d.layoutMode;begin(d);prefs()
 },true]],true,'setup')
 function collect(){
  for(let k of Object.keys(d)){
   const el=$('s_'+k);if(!el)continue
   d[k]=el.type==='checkbox'?el.checked:k==='assisted'?el.value==='true':typeof d[k]==='number'?Number(el.value):el.value.trim()
  }
 }
 $('s_mode').onchange=()=>{
  collect();d.abilities='Limited';d.protect=!['battle','king','sandbox'].includes(d.mode);d.direct=d.mode==='battle';d.holes=d.mode==='championship'?9:1;d.inventory=d.mode==='championship'?12:4
  if(['king','battle','race'].includes(d.mode)&&d.humans===1&&!d.cpu)d.cpu=1
  setup(d)
 }
 for(let k of ['humans','cpu'])if($('s_'+k))$('s_'+k).onchange=()=>{collect();setup(d)}
 bindOptions(i=>{collect();roster(d,+i)})
}
const portrait=i=>'<span class="headshot" style="background-position:'+(100*(i%4)/3)+'% '+(100*Math.floor(i/4)/3)+'%"></span>'
function roster(d,i){
 panel('Player '+(i+1)+' · Choose golfer',cols(golfers.map((g,j)=>option(j,g.name,g.style+' · '+g.hand+' · '+Math.round(g.power*100)+'% power · '+Math.round(g.control*100)+'% control',portrait(j),d.roster[i]===j)),3),[['Back',()=>setup(d)]],true)
 bindOptions(j=>{d.roster[i]=+j;setup(d)})
}
function chooseClub(){
 if(!stable())return
 if(env.mini){message('Miniature golf uses the putter');return}
 panel('Choose club','<p>Typical full shot on level ground in calm weather</p><hr>'+cols(clubs.map((m,i)=>option(i,m.name,yards(m.range)+' yd · '+m.angle+'° launch',clubIcon(i),i===shot.club)),3))
 bindOptions(k=>{closePanel();setClub(+k)})
}
function chooseBall(){
 if(!stable()||opts.mode==='traditional')return
 let stock=me.charges===Infinity?'Unlimited specials':me.charges+(opts.abilities==='Points'?' points left':' specials left')+(opts.mode==='championship'?' this round':'')
 panel('Choose ball','<p>'+stock+' · '+(opts.protect?'Green protected':'Open green')+' · '+opts.radius+' m crater radius</p><hr>'+cols(Object.entries(balls).map(([k,[name,desc]])=>option(k,name+(opts.abilities==='Points'&&cost(k)?' · '+cost(k)+' pt':''),desc,orb(k),k===(shot.pick||shot.type))),3),[],true)
 bindOptions(k=>{closePanel();setBall(k)})
 document.querySelectorAll('#content .option').forEach(e=>e.disabled=me.charges<cost(e.dataset.key))
}
const slider=(k,label,min,max,value,step=1,unit='')=>'<div class="row"><label for="s_'+k+'">'+label+'</label><input type="range" id="s_'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"><output>'+value+unit+'</output></div>'
function shape(){
 if(!stable())return
 if(shot.club===15){message('Putts use aim, slope and power');return}
 const base=clubs[shot.club].angle
 panel('Shot shape',slider('loft','Launch angle',Math.max(3,base-12),Math.max(base+18,Math.ceil(base+shot.loft)),Math.round(base+shot.loft),1,'°')+slider('side','Draw  /  Fade',-100,100,Math.round(shot.side*100))+slider('spin','Topspin  /  Backspin',-100,100,Math.round(shot.spin*100))+'<p class="info">Negative sidespin bends left. Backspin adds lift and checks the ball on impact. Changes appear in the flight guide when applied.</p>',[
 ['Reset',()=>{shot.loft=shot.side=shot.spin=0;closePanel();predict()}],['Apply',()=>{shot.loft=+get('loft')-base;shot.side=+get('side')/100;shot.spin=+get('spin')/100;closePanel();predict()},true]])
 trackSliders()
}
function trackSliders(){document.querySelectorAll('#content input[type=range]').forEach(e=>e.oninput=()=>e.nextElementSibling.textContent=e.value)}
function settings(){
 const trails=['White'];if(stats.holes>=1)trails.push('Lime');if(stats.holes>=3)trails.push('Coral');if(stats.holes>=6)trails.push('Ice')
 panel('Settings',cols([
 select('quality','Graphics preset',qualityNames,opts.quality,true),select('travel','Travel after a shot',['Instant','Walk'],opts.travel),
 select('kit','Outfit, club and cart finish',['Original',...trails.slice(1)],opts.kit),select('trail','Shot trail',trails,opts.trail),select('assisted','Timing',[[true,'Assisted'],[false,'Advanced']],opts.assisted),
 ...[['grid','Putting grid'],['guide','Flight prediction'],['cinematic','Impact slow motion'],['muted','Mute audio'],['blur','Motion blur on High and above']].map(([k,l])=>toggle(k,l,opts[k]))
 ])+'<div class="info">Low reduces resolution and shadows. Medium is the starting preset. All presets use the same physics. Finish 1, 3 and 6 holes to unlock matching outfits, club shafts, carts and shot trails.</div>',[menuBack,['Apply',()=>{
  for(let k of ['guide','grid','cinematic','muted','blur'])opts[k]=$('s_'+k).checked
  opts.assisted=get('assisted')==='true';env.advanced=!opts.assisted;opts.travel=get('travel');opts.trail=get('trail')
  mute(opts.muted);$('audio').innerHTML=icon(opts.muted?'mute':'sound')
  const q=+get('quality')
  if(q!==opts.quality||get('kit')!==opts.kit){
   opts.kit=get('kit')
   const state=snapshot()
   opts.quality=q;v.dispose();s.dispose();c.dispose();scene.clear()
   const config={...opts,seed:courseSeed,mode:opts.layoutMode||opts.mode}
   c=createCourse(scene,config);s=createScenery(scene,c,config);env.c=c;env.s=s
   v=view(screen,scene,env,opts);map=makeMap(c,s);restore(state)
  }
  prefs();closePanel();predict();status()
 },true]])
}
function controls(){
 const bindings={swing:'Swing / strike',prev:'Previous club',next:'Next club',ball:'Choose ball',spin:'Shot shape',cam:'Camera',map:'Overview',score:'Scorecard',interact:'Explore / cart',forward:'Forward',left:'Turn left',back:'Reverse',right:'Turn right',sprint:'Sprint',pause:'Menu',replay:'Replays',grid:'Putting grid'}
 panel('Controls & tips','<p>Drag left or right to aim. Use the arrow keys for fine adjustments, or drag the power meter. Press Space once to start, then again in the center. The guide shows the flight before terrain changes.</p><p>Press F to walk and again to drive. Return to your ball with Space. In drone view or a replay, drag to orbit and scroll to zoom. On a green, dots flow downhill. Use a slow putt to avoid a lip out.</p><p>For a gamepad, use the left stick for aim and power, A to swing, X for balls, Y for cameras and the shoulder buttons for clubs.</p><h3>Choose an action to rebind</h3>'+cols(Object.entries(bindings).map(([k,l])=>option(k,l,rebind===k?'Press a key…':keys[k].replace('Key',''),'',rebind===k)),3),[menuBack,['Restore defaults',()=>{keys={...keyDefaults};save('keys',keys);keyHints();controls()}]],true)
 bindOptions(k=>{rebind=k;controls()})
}
function scores(){
 const end=phase==='complete',last=holeNo>=opts.holes,rank=ranking()
 const title=end?(last?'Round complete':'Hole '+holeNo+' complete'):'Scorecard'
 let html='<p>'+safe(modes[opts.mode][0])+' · '+safe(themes[opts.theme])+' · Seed '+safe(courseSeed)+'</p>'
 if(end){
  const first=rank[0],winner=rank.length===1?(players[0].last?.holed?scoreName(players[0]):'Hole finished'):first.value===rank[1].value?'Tie':first.name+(last?(first.name==='You'?' win':' wins'):' in front')
  html+='<h3>'+safe(winner)+'</h3>'
 }
 html+='<div style="overflow:auto"><table><thead><tr><th>Hole</th><th>Par</th>'+players.map(p=>'<th>'+safe(p.name)+(opts.format==='Teams'?' · '+(p.i%2?'B':'A'):'')+'</th>').join('')+'</tr></thead><tbody>'
 for(let i=0;i<parLog.length;i++){
  html+='<tr><td>'+(i+1)+'</td><td>'+parLog[i]+'</td>'+players.map(p=>'<td>'+(p.scores[i]??(p.strokes||'–'))+'</td>').join('')+'</tr>'
 }
 const row=(name,fn)=>'<tr><td>'+name+'</td><td></td>'+players.map(p=>'<td>'+fn(p)+'</td>').join('')+'</tr>'
 html+='</tbody><tfoot><tr><th>Total</th><th>'+sum(parLog)+'</th>'+players.map(p=>'<th>'+(sum(p.scores)+(end?0:p.strokes))+'</th>').join('')+'</tr>'+row('Specials used',p=>p.uses)+row(opts.abilities==='Points'?'Points left':'In bag',p=>p.charges===Infinity?'∞':p.charges)
 if(opts.mode==='demolition')html+=row('Targets this hole',p=>p.targets)
 if(opts.mode==='trick')html+=row('Tricks this hole',p=>p.tricks)
 if(opts.mode==='race')html+=row('Finish time',p=>p.finished?round(p.finishTime)+' s':end?'DNF':'Racing')
 if(opts.format==='Match play')html+=row('Holes won',p=>p.wins)
 if(opts.mode==='king')html+=row('To pin',p=>fmt(dist(p,pin)))
 html+='</tfoot></table></div><div class="info">'+safe(modes[opts.mode][1])+'</div>'
 if(end&&rank.length>1)html+=rank.map((r,i)=>'<div class="row"><b>'+(i+1)+' · '+safe(r.name)+'</b><span>'+(opts.format==='Match play'?-r.value+' wins':round(r.value)+(opts.mode==='king'?' m':opts.racing?' s':' net'))+'</span></div>').join('')
 const actions=[]
 if(highlights.length&&['aim','complete','result'].includes(phase))actions.push(['Replays',showReplays])
 if(end){
  if(opts.mode==='endless')actions.push(['End round',()=>{opts.holes=holeNo;saveRound();scores()}])
  if(last)actions.push(['Play again',()=>begin({...opts})],['New round',()=>setup(),true])
  else actions.push(['Next hole',()=>{closePanel();holeNo++;newHole()},true])
 }else actions.push(['Back to play',closePanel,true])
 panel(title,html,actions,true,'score')
}
function records(){
 const favorite=Object.keys(stats.usage).sort((a,b)=>stats.usage[b]-stats.usage[a])[0]
 const list={'Holes finished':stats.holes,'Lowest round vs par':stats.lowest==null?'–':relative(stats.lowest),'Lowest hole':stats.best??'–','Longest drive':fmt(stats.drive),'Holes in one':stats.aces,'Longest putt':fmt(stats.putt),'Birdies':stats.birdies,'Eagles':stats.eagles,'Largest crater':round(stats.crater)+' m across','Terrain edited':stats.area.toLocaleString()+' m²','Longest trick':fmt(stats.trick),'Matches won':stats.wins,'Favorite ball':balls[favorite]?.[0]||'–'}
 const stat=([k,v])=>'<div class="row"><span>'+safe(k)+'</span><b>'+safe(v)+'</b></div>'
 panel('Career records',cols(Object.entries(list).map(stat))+'<h3>Best holes by course</h3>'+cols(Object.entries(stats.themes).map(([k,v])=>stat([k,relative(v)])))+'<h3>Recent rounds</h3>'+stats.history.slice(0,12).map(h=>stat([h.title+' · '+h.holes+'H · '+h.seed,h.total+' ('+relative(h.delta)+') · '+h.winner])).join('')+'<p>Stored on this device. Edited area is cumulative and includes overlapping changes.</p>',[menuBack],true)
}
function storeCourse(name,alert=true){
 const layout={name,seed:courseSeed,mode:opts.layoutMode||opts.mode,theme:opts.theme,weather:opts.weather,state:snapshot(),gravity:opts.gravity}
 saved.unshift(layout)
 if(saved.length>72)saved.pop()
 vault('courses',saved).then(()=>{if(alert)message('Layout saved on this device')}).catch(()=>message('Could not save the layout'))
 if(alert)closePanel()
}
function listCourses(){
 panel('Saved courses','<p>Open a saved layout in Creative Sandbox. Each keeps its original routing and obstacles. Up to 72 layouts are kept on this device.</p><hr>'+cols(saved.map((l,i)=>option(i,l.name,l.weather+' · '+l.state.ground.edits.length+' terrain stamps',icon('map')))),[menuBack])
 bindOptions(i=>{
  const l=saved[+i]
  begin({...opts,mode:'sandbox',layoutMode:l.mode,seed:l.seed,theme:l.theme,weather:l.weather,gravity:l.gravity,holes:1},l)
 })
}
function sandbox(){
 const target=preview.first||preview
 panel('Course editor','<p>Aim and set power before opening the editor. Objects appear at the predicted landing point, '+fmt(dist(me,target))+' away.</p><hr>'+cols([
 select('weather','Weather',weathers,opts.weather),
 select('gravity','Gravity (m/s²)',[[0,'Course default'],[1.62,'1.62 · Moon'],[3.71,'3.71 · Mars'],[6,'6.00'],[9.81,'9.81 · Earth'],[15,'15.00'],[24.8,'24.80 · Jupiter']],opts.gravity),
 select('item','Place an obstacle',['None','Tree','Rock','Boulder','Fence','Cart','Bench','Shelter','Target','Ramp','Foam','Seed'],'None')
 ]),[menuBack,['Save layout',()=>storeCourse(courseSeed+' · '+themes[opts.theme])],['Apply',()=>{
  opts.gravity=+get('gravity');setWeather(get('weather'))
  const item=get('item').toLowerCase()
  if(item!=='none'){
   if(c.inside(target.x,target.z)&&dist(target,pin)>1.5){
    if(item==='ramp')c.deform('ramp',target.x,target.z,shot.angle,opts.radius,opts.intensity)
    else s.add(item,target.x,target.z,shot.angle)
   }else message('Aim inside the course, away from the cup')
  }
  closePanel();map.draw();predict()
 },true]])
}
function showReplays(){
 if(!highlights.length||!['aim','result','complete'].includes(phase)){if(!paused)message('Replays are available between shots outside racing');return}
 panel('Shot replays','<p>Drag to orbit the ball and scroll to zoom. Use Before and After to compare the terrain. The last 12 shots on this hole are available.</p><hr>'+cols(highlights.map((clip,i)=>option(i,clip.title,balls[clip.shot.type][0]+' · '+round(clip.trace.at(-1).t)+' s',icon('replay'))).reverse()),[['Back',dismiss]])
 bindOptions(k=>{
  const clip=highlights[k]
  replay={clip,pos:clip.trace[0],time:0,speed:1,playing:true,prior:snapshot(),liveOrbit:orbit,comparison:0,end:clip.trace.at(-1).t||.01}
  orbit={yaw:clip.shot.angle+.48,pitch:.35,r:clip.shot.club===15?3:12}
  closePanel();$('rate').textContent='1×';$('compare').textContent='Before';status();replayTick(0)
 })
}
function replayTick(dt){
 const r=replay
 if(r.playing)r.time=Math.min(r.end,r.time+dt*r.speed)
 if(r.time>=r.end)r.playing=false
 const trace=r.clip.trace,i=clamp(Math.floor(r.time/.04),0,trace.length-1),a=trace[i],b=trace[i+1]||a,f=clamp((r.time-a.t)/(b.t-a.t||1),0,1)
 r.pos={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f}
 const sceneKey=r.comparison===1?'before':r.comparison===2?'after':r.time<r.clip.impact?'before':'after'
 if(sceneKey!==r.sceneKey){restore(r.clip[sceneKey]);r.sceneKey=sceneKey}
 $('timeline').value=r.time/r.end*1000
 if(r.wasPlaying!==r.playing){$('play').innerHTML=icon(r.playing?'pause':'play');r.wasPlaying=r.playing}
}
function stopReplay(returnToScore=true){
 if(!replay)return
 if(recorder?.state==='recording')recorder.stop()
 restore(replay.prior);orbit=replay.liveOrbit;replay=null;status();predict()
 if(phase==='complete'&&returnToScore)scores()
}
$('timeline').oninput=e=>{replay.time=replay.end*e.target.value/1000;replay.playing=false;replayTick(0)}
$('play').onclick=()=>{if(replay.time>=replay.end)replay.time=0;replay.playing=!replay.playing}
$('rate').onclick=()=>{replay.speed=replay.speed===1?.25:replay.speed===.25?.5:1;$('rate').textContent=replay.speed+'×'}
$('compare').onclick=()=>{replay.comparison=(replay.comparison+1)%3;$('compare').textContent=['Before','After','Auto'][replay.comparison];replayTick(0)}
$('leaveReplay').onclick=()=>stopReplay()
function download(blob,ext){
 const a=document.createElement('a');a.download='Crater-Golf-'+courseSeed+'.'+ext;a.href=URL.createObjectURL(blob);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
$('snap').onclick=()=>{draw(0);$('game').toBlob(b=>{if(b)download(b,'png')})}
let recorder
$('record').hidden=!window.MediaRecorder||!$('game').captureStream
$('record').onclick=()=>{
 if(recorder?.state==='recording'){recorder.stop();return}
 const stream=$('game').captureStream(30),chunks=[]
 recorder=new MediaRecorder(stream,{mimeType:'video/webm'})
 recorder.ondataavailable=e=>chunks.push(e.data)
 recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());download(new Blob(chunks,{type:'video/webm'}),'webm');$('record').textContent='Record'}
 recorder.start();$('record').textContent='Stop';replay.time=0;replay.playing=true
}
