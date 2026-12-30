import {clamp,dist} from './physics.js'
export const $=id=>document.getElementById(id)
export const icons={
 flag:'M5 22V3m0 1c6-5 9 5 16 0v10c-7 5-10-5-16-1',
 score:'M3 4h18v16H3ZM3 9h18M9 9v11M3 14h18',
 sound:'M3 9h4l5-5v16l-5-5H3Zm13-2a7 7 0 0 1 0 10m3-13a11 11 0 0 1 0 16',
 mute:'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',
 menu:'M4 6h16M4 12h16M4 18h16',close:'M5 5l14 14M19 5 5 19',expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 drag:'M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5',spin:'M20 12a8 8 0 1 1-8-8M12 1v6M9 4h6M12 12l9-9m-5 0h5v5M8 12a4 4 0 0 0 4 4',
 camera:'M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6M18.4 18.4 20 20M4 20l1.6-1.6M18.4 5.6 20 4',
 cloud:'M6 18a5 5 0 1 1 1-10A7 7 0 0 1 20 11a4 4 0 0 1-2 7z',
 rain:'M6 14a4 4 0 0 1 0-8A6 6.4 0 0 1 18 8a3 3 0 0 1 1 6M7 17l-2 4m7-4-2 4m7-4-2 4',
 moon:'M20 14A9 9 0 1 1 10 3a9 9 0 0 0 10 11',
 replay:'M4 11a8 8 0 1 1 2 7M1 7l3 4 4-4M10 9l5 3-5 3Z',play:'M6 3v18l14-9z',pause:'M8 5v14m8-14v14',
 gear:'M4 6h6m4 0h6M4 18h6m4 0h6M4 12h12m4 0h1M14 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M14 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 trophy:'M6 3h12v5q0 7-6 7T6 8zM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 15v5m-5 1h10',
 save:'M4 3h13l4 4v14H3V3zm3 0v6h9V3M7 20v-7h10v7',map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
 walk:'M13 5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3M5 12l3-4 5-1 3 5 4 1M13 7l-2 7 5 3 1 5M11 14l-3 6-4 2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3v.1',
 plus:'M12 4v16M4 12h16',target:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 1v7m0 8v7M1 12h7m8 0h7'
}
export const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);if(el.title)el.setAttribute('aria-label',el.title)})
export function clubIcon(club){
 const shape=club===15?'M4 33h27v8H4Z':club>2?'M6 32 29 28 25 41 7 44Q1 38 6 32Z':'M4 34Q2 29 12 27L26 26Q33 32 26 40Q19 47 8 43Q3 40 4 34Z'
 return '<svg viewBox="0 0 48 48"><defs><linearGradient id="silver" x2=".9" y2=".4"><stop stop-color="#778385"/><stop offset=".45" stop-color="#fff"/><stop offset=".83" stop-color="#bcc6c9"/><stop offset="1" stop-color="#606669"/></linearGradient></defs><path d="M22 33 43 3" stroke="white" stroke-width="2.5"/><path d="m36 13 7-10" stroke="#98abae" stroke-width="4"/><path d="'+shape+'" fill="url(#silver)" stroke="#cad5d6"/><path d="M8 36l14-2M9 38l12-2M10 40l10-2" stroke="#56656a"/></svg>'
}
export const orb=type=>'<span class="orb '+(['crater','drill','split','shockwave'].includes(type)?'hot':'')+'" style="--orb:'+ballColor(type)+'"></span>'
export function ballColor(type){
 if(type==='standard')return '#fff'
 if(['crater','drill','split','shockwave'].includes(type))return '#ff621c'
 if(['ice','water','bridge','hover','shield','precision'].includes(type))return '#4cddff'
 if(['earth','ramp','mountain','seed','repair','flatten'].includes(type))return '#abf653'
 if(['sand','roller','mud','spring','rubber'].includes(type))return '#ffd044'
 return '#c795ff'
}
export const yards=d=>Math.round(d*1.0936133),round=x=>Math.round(x*10)/10,relative=x=>x===0?'E':x>0?'+'+x:String(x)
export const fmt=d=>d<10?round(d*3.28084)+' ft':yards(d)+' yd'
export const safe=s=>String(s).replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
export function message(msg,time=2.6){
 clearTimeout(message.timer);$('toast').textContent=msg;message.timer=setTimeout(()=>$('toast').textContent='',time*1000)
}
export function meter(value,timing){
 $('swingbox').classList.toggle('timing',timing)
 $('bar').firstChild.style.width=value+'%';$('bar').lastChild.style.left=value+'%'
 $('power').disabled=timing
 $('meterlabel').textContent=timing?'HIT THE CENTER':'POWER'
 $('shotlabel').textContent=timing?'STRIKE':'SWING'
 $('percent').textContent=timing?(Math.abs(50-value)<6?'Perfect':'Timing'):round(value)+'%'
 if(!timing)$('power').value=value
}
const mapColors={green:'#c6ee7a',fairway:'#80b760',rough:'#335f4b',sand:'#f3d99b',water:'#4395bc',ice:'#afebfa',mud:'#7a5241',snow:'#d7e2e5',rock:'#65706b',concrete:'#9f9b85',spring:'#d97ef9',bridge:'#f5cf8f',soil:'#945a41',clay:'#b66444',gravel:'#ac8c69'}
export function makeMap(c,s){
 const w=360,h=668,base=document.createElement('canvas');base.width=w;base.height=h
 const ctx=base.getContext('2d'),scale=Math.min((h-124)/c.length,9.4)
 const px=x=>w*.5+x*scale,py=z=>h*.5+(z+c.length*.5)*scale
 function circle(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
 // Rasterize the terrain in one upload. Avoid thousands of drawing calls per edit.
 const raster=document.createElement('canvas')
 raster.width=w/3;raster.height=Math.ceil(h/3)
 const rasterCtx=raster.getContext('2d'),tiles=rasterCtx.createImageData(raster.width,raster.height)
 const shades=Object.fromEntries(Object.entries(mapColors).map(([k,v])=>[k,[1,3,5].map(i=>parseInt(v.slice(i,i+2),16))]))
 const bg=[25,59,54]
 function draw(){
  let at=0
  for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){
   let u=(x-w/2)/scale,v=(y-h*.5)/scale-c.length/2,z=clamp(v,-c.length,0)
   const d=Math.hypot(u-c.center(z),v-z),r=c.width(z),k=c.height(u,v)
   const border=d/(r*.9+Math.min(28,c.length*.28)+Math.sin(z*.23)*3+Math.sin(u*.3)*3)
   const t=c.surface(u,v),rough=['rough','snow','rock'].includes(t)
   let alpha=rough?clamp((1.12-border)*5,0,1):clamp((1.55-border)*4,0,1)
   if(t==='water')alpha=clamp((1.36-border)*5,0,1)
   const color=shades[t]||shades.rough
   const stripe=(rough&&Math.abs(k%1.75)<.14)||(t==='fairway'&&Math.sin((u+v)*.83)>0)
   for(let j=0;j<3;j++){
    const mix=bg[j]+(color[j]-bg[j])*alpha
    tiles.data[at++]=stripe?mix+(255-mix)*.084:mix
   }
   tiles.data[at++]=255
  }
  rasterCtx.putImageData(tiles,0,0)
  ctx.drawImage(raster,0,0,w,h)
  for(let o of s.objects){
   if(!o.active)continue
   let x=px(o.x),y=py(o.z)
   if(o.type==='tree'){
    let r=clamp(o.h*.55*scale,4,12);circle(ctx,x+2,y+2,r,'#0b292493');circle(ctx,x,y,r,'#28533e');circle(ctx,x-2,y-2,r*.7,'#477550')
   }else if(o.target)circle(ctx,x,y,7,'#ff6037')
   else if(o.r>.65)circle(ctx,x,y,clamp(o.r*scale,2,8),'#7d8573')
  }
  const fade=ctx.createLinearGradient(0,0,w,0);fade.addColorStop(0,'#09211fb0');fade.addColorStop(.5,'#08201e00');fade.addColorStop(1,'#09211fb0')
  ctx.fillStyle=fade;ctx.fillRect(0,0,w,h)
 }
 draw()
 return {draw,render(players,me,trajectory,canvas=$('chart')){
  const g=canvas.getContext('2d');g.drawImage(base,0,0)
  if(trajectory){
   const b=trajectory.first||trajectory,a=px(b.x),v=py(b.z)
   g.beginPath();g.moveTo(px(me.x),py(me.z));g.lineTo(a,v);g.strokeStyle='#ffffffed';g.lineWidth=3;g.setLineDash([9,7]);g.stroke();g.setLineDash([])
   circle(g,a,v,10,'#fff');circle(g,a,v,6,'#263e2f')
  }
  let u=px(0),v=py(-c.length)
  circle(g,u,v,8,'#203727');g.strokeStyle='white';g.lineWidth=4;g.beginPath();g.moveTo(u,v);g.lineTo(u,v-39);g.stroke();g.fillStyle='#ff6449';g.beginPath();g.moveTo(u+2,v-39);g.lineTo(u+33,v-30);g.lineTo(u+2,v-20);g.fill()
  for(let p of players)if(!p.finished&&p!==me){circle(g,px(p.x),py(p.z),10,'#fff');circle(g,px(p.x),py(p.z),7,p.color)}
  circle(g,px(me.x),py(me.z),21,'#e3ff5544');circle(g,px(me.x),py(me.z),13,'white');circle(g,px(me.x),py(me.z),9,'#29372b');circle(g,px(me.x),py(me.z),6,'#daff59')
 }}
}
export async function vault(key,value){
 const db=await (vault.db??=new Promise((res,rej)=>{
  const q=indexedDB.open('crater.golf',1);q.onupgradeneeded=()=>q.result.createObjectStore('vault')
  q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)
 }))
 return new Promise((res,rej)=>{
  const tr=db.transaction('vault',value===undefined?'readonly':'readwrite'),s=tr.objectStore('vault')
  const job=value===undefined?s.get(key):s.put(value,key)
  tr.oncomplete=()=>res(job.result);tr.onabort=()=>rej(tr.error)
 })
}
