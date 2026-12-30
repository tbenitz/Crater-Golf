// Optional regression tests. The playable site needs no build or installation.
import {strict as assert} from 'node:assert'
import * as T from '../vendor/three.js'
import {createCourse,themes} from '../course.js'
import {createScenery} from '../scenery.js'
import {plan,simulate,launch,step,dist,random,clubs,balls} from '../physics.js'
import {golfers,makeGolfer} from '../golfer.js'
assert.equal(themes.length,12)
assert.equal(golfers.length,16)
assert.equal(Object.keys(balls).length,32)
const flat={height:()=>0,surface:()=> 'green',inside:()=>true,length:4}
const env={c:flat,g:9.81,wet:0,wind:{x:0,z:0}},tee={x:0,z:0}
assert.equal(simulate(env,tee,{angle:0,club:15,power:.385}).holed,true)
assert.equal(simulate(env,tee,{angle:0,club:15,power:1}).lip,true)
flat.length=500
const right=simulate(env,tee,{angle:0,club:1,side:.9})
assert(right.x>10)
assert(simulate(env,tee,{angle:0,club:1,side:-.9}).x< -10)
for(let i=0;i<golfers.length;i++){
 const a=makeGolfer(i,i===2?['b3d939','222f31','fdfdf0','d4fb52']:null)
 for(const {name} of clubs)for(let j of [0,.35,.6,.78,1]){
  a.pose('swing',j,name,.93,'fairway')
  a.root.updateMatrixWorld(true)
  a.root.traverse(m=>assert(m.matrixWorld.elements.every(Number.isFinite)))
 }
 a.dispose()
}
let finished=0
for(let theme=0;theme<12;theme++){
 const scene=new T.Scene(),seed='Perfect-4',r=random(seed)
 const c=createCourse(scene,{theme,seed}),s=createScenery(scene,c,{theme,seed})
 const env={c,s,g:theme===11?1.62:9.81,wind:{x:.5,z:.7},wet:0}
 for(const type of Object.keys(balls)){
  const b=simulate(env,tee,{angle:0,club:0,type})
  assert(b.done&&Number.isFinite(b.x+b.y+b.z))
 }
 const p={x:0,z:0},pin={x:0,z:-c.length}
 for(let i=1;i<=11;i++){
  const shot=plan(env,p,1,{type:'standard',person:0,rand:r,difficulty:1})
  const preview=simulate(env,p,shot),b=launch(env,p,shot)
  for(let ticks=0;!b.done&&ticks<2800;ticks++)step(b,env)
  assert(b.done&&dist(b,preview)<1e-6)
  if(!b.penalty){p.x=b.x;p.z=b.z}
  if(b.holed){finished++;console.log(themes[theme],i,'strokes');break}
 }
 const before=s.snapshot(),tree=s.add('tree',2,-7,0)
 assert(s.collide(tree.x,tree.y+1,tree.z,.06))
 s.impact('shockwave',2,-7,4,0)
 assert(tree.fall!=null)
 s.restore(before)
 s.dispose();c.dispose()
}
assert.equal(finished,themes.length)
console.log('Flight, putting, rig, scenery and AI regression checks passed.')
