// High presets only. Resolve edges and use the scene depth for a gentle
// focus falloff in flight. No history buffers or external compositor needed.
import * as T from './vendor/three.js'
export function makeOptics(renderer,quality){
 const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const target=new T.WebGLRenderTarget(1,1,{depthTexture,type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
 const film=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={colorTex:{value:target.texture},depthTex:{value:depthTexture},pixel:{value:new T.Vector2()},motion:{value:0},focus:{value:0},glow:{value:quality===4?.135:.07}}
 const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 st;uniform sampler2D colorTex,depthTex;uniform vec2 pixel;uniform float motion,focus,glow;
 float luma(vec3 v){return dot(v,vec3(.27,.65,.08));}
 void main(){
   vec3 color=texture2D(colorTex,st).rgb;
   vec2 du=vec2(pixel.x,0.),dv=vec2(0.,pixel.y);
   vec3 l=texture2D(colorTex,st-du).rgb,r=texture2D(colorTex,st+du).rgb;
   vec3 d=texture2D(colorTex,st-dv).rgb,t=texture2D(colorTex,st+dv).rgb;
   vec2 edge=vec2(luma(r)-luma(l),luma(t)-luma(d));
   float k=smoothstep(.06,.41,length(edge));
   vec2 tilt=normalize(vec2(-edge.y,edge.x)+vec2(.0001))*pixel*.73;
   vec3 resolved=(texture2D(colorTex,st-tilt).rgb+texture2D(colorTex,st+tilt).rgb)*.5;
   color=mix(color,resolved,.65*k);
   float z=texture2D(depthTex,st).x;
   float meters=.035/(1.-z*(1.-.035/1800.));
   float blur=focus>0.?smoothstep(.34,1.5,abs(meters-focus)/max(focus,1.)):0.;
   vec3 soft=vec3(0.),halo=vec3(0.);
   for(int i=0;i<6;i++){
     float a=float(i)*1.04719755;
     vec2 dir=vec2(cos(a),sin(a));
     vec2 tap=dir*pixel*(1.4+blur*1.9)+(st-.5)*motion*(float(i)-2.5);
     vec3 sampleColor=texture2D(colorTex,st+tap).rgb;
     soft+=sampleColor;
     halo+=max(sampleColor-vec3(.84),vec3(0.));
   }
   color=mix(color,soft/6.,max(blur*.46,motion*72.))+glow*halo/6.;
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);quad.frustumCulled=false;film.add(quad)
 return {
  render(scene,camera,focus,motion){
   const {width:w,height:h}=renderer.domElement
   if(target.width!==w||target.height!==h){target.setSize(w,h);u.pixel.value.set(1/w,1/h)}
   u.focus.value=quality>=3?focus:0;u.motion.value=motion
   renderer.setRenderTarget(target);renderer.render(scene,camera)
   renderer.setRenderTarget(null);renderer.render(film,cam)
  },
  dispose(){target.dispose();material.dispose();quad.geometry.dispose()}
 }
}
