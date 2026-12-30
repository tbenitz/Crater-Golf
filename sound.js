// Small synthesized Foley bank. A user gesture starts the audio context.
let ctx,bus,noise,wind,water,engine,nextBird=0,muted=false
export function unlock(){
 if(ctx){if(ctx.state==='suspended')ctx.resume();return}
 try{
  ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=muted?0:.58;bus.connect(ctx.destination)
  noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
  const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  wind=hiss(360,0,0);water=hiss(1300,0,0);engine=note(58,58,0,0,0,'triangle')
 }catch{ctx=null}
}
export function mute(value){muted=value;if(bus)bus.gain.setTargetAtTime(value?0:.58,ctx.currentTime,.03)}
function envelope(src,a,len,delay=0){
 const u=ctx.createGain(),t=ctx.currentTime+delay;src.connect(u);u.connect(bus)
 if(len){u.gain.setValueAtTime(.0001,t);u.gain.linearRampToValueAtTime(a,t+Math.min(.009,len*.18));u.gain.exponentialRampToValueAtTime(.0001,t+len)}else u.gain.value=a
 return u
}
function note(hz,to,a,len,delay=0,type='sine'){
 const o=ctx.createOscillator(),t=ctx.currentTime+delay;o.type=type;o.frequency.setValueAtTime(hz,t)
 if(len)o.frequency.exponentialRampToValueAtTime(to,t+len)
 const u=envelope(o,a,len,delay);o.start(t);if(len)o.stop(t+len+.01);return u
}
function hiss(hz,a,len,delay=0,to=0){
 const o=ctx.createBufferSource(),t=ctx.currentTime+delay;o.buffer=noise;o.loop=true
 const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(hz,t)
 if(to)f.frequency.exponentialRampToValueAtTime(to,t+len)
 o.connect(f);const u=envelope(f,a,len,delay);o.start(t,Math.random()*2);if(len)o.stop(t+len+.01);return u
}
export function ambient(theme,speed,wet,cart){
 if(!ctx||muted)return
 const t=ctx.currentTime
 wind.gain.setTargetAtTime(theme===11?0:.035+speed*.009+Math.sin(t)*.014,t,.3)
 water.gain.setTargetAtTime(([3,4,7].includes(theme)?.042:.006)+wet*.15,t,.36)
 engine.gain.setTargetAtTime(cart?.09:0,t,.07)
 if(t>nextBird&&![6,7,10,11].includes(theme)){
  nextBird=t+6+Math.random()*14
  const f=(theme===3?1100:2400)+Math.random()*800
  for(let i=0;i<3;i++){note(f,f*1.28,.021,.08,i*.19);note(f*1.28,f*.8,.015,.115,i*.19+.07)}
 }
}
export function sfx(name,k=1){
 if(!ctx||muted)return
 switch(name){
 case 'club':note(620,1300,.08,.076);hiss(780,.13,.092);break
 case 'swing':hiss(550,.47,.24,0,3800);break
 case 'strike':hiss(6100,.6,.09);note(k?2130:1530,950,.18,.13);note(435,190,.36,.097);note(k?4150:2540,2470,.095,.27,0,'triangle');break
 case 'putt':note(590,220,.31,.077);hiss(2400,.17,.044);break
 case 'step':hiss(1800,.19,.12);note(127,68,.12,.11);break
 case 'sand':hiss(4200,.48,.32,0,1100);break
 case 'bounce':note(194,90,.22*k,.097);hiss(1820,.19*k,.08);break
 case 'cup':for(let i=0;i<4;i++)note(640-i*74,350,.22,.092,i*.069);[659,831,988,1319].forEach((f,i)=>note(f,f,.128,.56,.24+i*.1));break
 case 'splash':hiss(2900,.65,.6,0,420);for(let i=0;i<10;i++)note(270+Math.random()*210,975,.076,.11,.022*i);break
 case 'break':hiss(530,.61,.42,0,137);for(let i=0;i<5;i++)note(170+Math.random()*210,70,.14,.15,.066*i,'triangle');break
 case 'boom':hiss(750,1,1.2,0,50);note(140,31,.82,.88);for(let i=0;i<9;i++)hiss(940+Math.random()*2100,.27,.12,.08*i);break
 case 'magic':note(290,1260,.19,.45);note(520,1800,.12,.47,.08);break
 case 'bad':note(283,127,.15,.46);break
 }
}
