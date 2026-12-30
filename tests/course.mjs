import * as T from '../vendor/three.js'
import {createCourse,themes} from '../course.js'
import {strict as assert} from 'node:assert'
let scene=new T.Scene(),total=performance.now()
const seeds=['Snow-4','Lake10','Canyon','13A','Other seed','Astral']
let summary=[],count=0,maxTilt=0,pars=new Set,types=new Set,elapsed=0
for(const seed of seeds)for(let theme in themes){
 const mode=seed==='13A'?'mini':seed==='Canyon'?'trick':'classic'
 const c=createCourse(scene,{theme:+theme,seed,mode})
 const describe=seed+' '+themes[theme]
 assert(c.surface(0,0)==='fairway',describe+' tee surface')
 assert(c.surface(0,-c.length)==='green',describe+' pin surface')
 pars.add(c.par)
 let bodies=0
 for(let z=-c.length;z<=0;z++){
  let x=c.center(z)
  assert(c.inside(x,z),describe+' bounds')
  let y=c.height(x,z)
  assert(Number.isFinite(y),describe+' non-finite')
  let surface=c.surface(x,z)
  if(surface==='water')bodies++
  types.add(surface)
  if(surface==='green')maxTilt=Math.max(maxTilt,Math.abs(c.height(x,z+.025)-y)*40)
 }
 const anchor=()=>[0,-c.length*.2]
 const orig=c.snapshot(),base=c.height(...anchor()),M=performance.now()
 c.deform('crater',...anchor(),0,9,1)
 let lowered=c.height(...anchor())
 assert(lowered<base-2.5,describe+' crater failure '+lowered+' vs '+base)
 const saved=c.snapshot()
 c.deform('mountain',...anchor(),0,10,1)
 assert(c.height(...anchor())>base,describe+' mountain failure')
 c.restore(saved)
 assert(Math.abs(c.height(...anchor())-lowered)<.01,describe+' restore')
 c.deform('repair',...anchor(),0,11,1)
 assert(Math.abs(c.height(...anchor())-base)<.01,describe+' repair')
 c.restore(orig)
 c.deform('ramp',...anchor(),0,8,1)
 assert(c.height(0,anchor()[1]-3)>c.height(0,anchor()[1]+3),describe+' ramp direction')
 c.restore(orig)
 for(const mat of ['ice','spring','mud','bridge','water','sand']){
  c.deform(mat,0,0,0,6,1)
  assert.equal(c.surface(0,0),mat,describe+' '+mat+' not created')
  for(let i=0;i<4;i++)c.nextTurn()
  assert.equal(c.surface(0,0),'fairway',describe+' '+mat+' not cleared')
 }
 for(let x of c.crossings){
  assert.equal(c.surface(x.x,x.z),'bridge')
  c.deform('unbridge',x.x,x.z,0,9,1)
  assert.notEqual(c.surface(x.x,x.z),'bridge')
  c.restore(orig);assert.equal(c.surface(x.x,x.z),'bridge')
 }
 for(const weather of ['Thunderstorm','Rain','Snow','Sunny','Moonlight'])c.setWeather(weather)
 elapsed+=performance.now()-M
 if(bodies>20)console.log(describe+' wet fairway '+bodies)
 c.dispose();assert.equal(scene.children.length,0)
 count++
}
console.log({count,maxTilt,pars,types,elapsed,run:performance.now()-total})
