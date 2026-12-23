import * as T from 'three'
import { spill, nightPools } from './hd-night.js'
import { movingShadows } from './hd-shadows.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One full-size colour/depth pair and a downsampled light buffer. Reused
// across rides. Everything in this pass is linear until the final display.
const vertexShader = `
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`

const highlight = `
varying vec2 st;
uniform vec2 pixel;
uniform sampler2D image;
void main() {
  vec3 c=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 s=texture2D(image,st+vec2(x,y)*pixel*1.6).rgb;
    float lum=dot(s,vec3(.25,.62,.13));
    c+=min(s,vec3(6.))*smoothstep(.42,1.55,lum);
  }
  gl_FragColor=vec4(c/9.,1.);
}`

// Separable kernel. Bilinear pairs avoid a second image of each lamp.
const softGlow = `
varying vec2 st;
uniform vec2 glowPixel;
uniform sampler2D glow;
vec3 gaussian(vec2 dir){
  vec2 a=dir*1.3846154, b=dir*3.2307692;
  return texture2D(glow,st).rgb*.227027+
    (texture2D(glow,st+a).rgb+texture2D(glow,st-a).rgb)*.316216+
    (texture2D(glow,st+b).rgb+texture2D(glow,st-b).rgb)*.070270;
}`

const finish = `
varying vec2 st;
uniform sampler2D glow;
uniform sampler2D image,depth;
uniform vec2 pixel;
uniform vec3 range;
uniform float night,amber,ortho,focal;
uniform mat4 movingClip;
uniform highp sampler2DShadow movingDepth;
uniform float movingSun;
uniform vec3 sunDir,airColor;
uniform mat3 toWorld;
uniform mat4 clipToEye;
uniform float lensHeight;
${spill}

float castShadow(vec4 clip) {
  vec4 p=movingClip*clip;
  vec3 q=p.xyz*(.5/p.w)+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  if(edge>=.5||q.z<=.0||q.z>=1.)return 0.;
  q.z-=.00014;
  vec2 tap=vec2(.64,.32)/1024.;
  float light=texture(movingDepth,q+vec3(tap,0.))+texture(movingDepth,q-vec3(tap,0.));
  light+=texture(movingDepth,q+vec3(-tap.y,tap.x,0.))+texture(movingDepth,q+vec3(tap.y,-tap.x,0.));
  return (1.-light*.25)*(1.-smoothstep(.39,.5,edge))*movingSun;
}

// Low moist air catches more sunlight over the water and at street level.
// Integrate density between lens and surface, so a tall tower can emerge
// above the haze. The inverse projection includes the river lens shift.
vec3 aerial(vec3 rgb,vec4 clip) {
  vec4 eye=clipToEye*clip;
  vec3 toPoint=toWorld*(eye.xyz/eye.w);
  float dist=length(toPoint);
  vec3 ray=toPoint/max(.001,dist);
  float forwardScattering=pow(max(0.,dot(ray,sunDir)),6.);
  float layer=exp(-max(0.,lensHeight+.5*toPoint.y)*.012);
  float thickness=max(0.,dist-18.)*(.00013+.00027*layer);
  float veil=(1.-exp(-thickness))*(1.-smoothstep(.72,1.,dist/range.y));
  vec3 sky=mix(airColor*vec3(.73,.87,1.),airColor,amber);
  vec3 dust=mix(vec3(1.,.83,.61),vec3(1.,.47,.17),amber);
  sky+=dust*forwardScattering*(.32+.66*amber)*(1.-night);
  return mix(rgb,sky,veil*(1.+.31*forwardScattering));
}
float zAt(vec2 p){
  float d=texture2D(depth,p).r;
  return ortho>.5 ? d*range.z : range.x*range.y/(range.y-d*range.z);
}
// Compare opposite neighbours to reject a surface's own slope. Reject
// large depth steps too (sky and distant objects should never cast halos).
float occlusion(float z, vec2 d,float radius){
  vec2 gap=z-vec2(zAt(st+d),zAt(st-d));
  float bend=max(0.,gap.x+gap.y);
  vec2 contact=smoothstep(vec2(radius*.035),vec2(radius*.32),gap)*
    (1.-smoothstep(vec2(radius),vec2(radius*3.),gap));
  return (contact.x+contact.y)*smoothstep(.0,radius*.13,bend);
}
void main(){
  float d=texture2D(depth,st).r;
  float z=ortho>.5?d*range.z:range.x*range.y/(range.y-d*range.z);
  vec4 clip=vec4(2.*st-1.,2.*d-1.,1.);
  float metres=ortho>.5?1./focal:z/focal;
  float r=clamp(1.15/metres,3.,24.);
  // Dither the sample pattern in screen space so thin objects don't
  // stamp multiple hard silhouettes onto the pavement behind them.
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float theta=grain*1.570796;
  float sn=sin(theta), cs=cos(theta);
  mat2 tap=mat2(cs*pixel.x,sn*pixel.y,-sn*pixel.x,cs*pixel.y)*r;
  vec3 rgb=texture2D(image,st).rgb;
  float ao=0.;
  if(ortho>.5||z<210.){
    ao+=occlusion(z,tap*vec2(.26,.08),.63);
    ao+=occlusion(z,tap*vec2(-.08,.26),.63);
    ao+=occlusion(z,tap*vec2(.31,.47),1.);
    ao+=occlusion(z,tap*vec2(-.47,.31),1.);
    ao+=occlusion(z,tap*vec2(.89,-.44),1.72);
    ao+=occlusion(z,tap*vec2(.44,.89),1.72);
  }
  rgb*=exp(-vec3(.127,.119,.108)*ao);
  if(d<.999999){
    if(movingSun>0.)rgb*=1.-castShadow(clip)*vec3(1.,.89,.74);
    if(ortho<.5 && z>18.)rgb=aerial(rgb,clip);
  }
  if(localCount>0){
    vec4 eye=clipToEye*clip;
    vec3 p=eye.xyz/eye.w;
    vec3 n=cross(dFdx(p),dFdy(p));
    if(z<81.)rgb=spillLight(rgb,p,n*inversesqrt(max(1.e-19,dot(n,n))));
  }
  vec3 bloom=texture2D(glow,st).rgb;
  rgb+=bloom*(.114+.27*night+.035*amber);
  rgb*=1.-.49*dot(st-.5,st-.5);
  float lum=dot(rgb,vec3(.23,.65,.12));
  rgb=mix(vec3(lum),rgb,.952);
  rgb*=mix(vec3(.90,.978,1.08),vec3(1.052,1.,.953),smoothstep(.01,.58,lum));
  // Retain hue through the shoulder and avoid clipping sunlit surfaces.
  vec3 c=max(vec3(0.),rgb*(.88+night*.34));
  c*=mix(.88,1.11,smoothstep(.018,.45,lum));
  c=(c*(1.9*c+.288))/(c*(1.93*c+.93)+.26);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(grain-.5)*.014;
}`

export function film(w) {
  const r = w.renderer
  if (!r.extensions.has('EXT_color_buffer_float')) return () => false
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(2, r.capabilities.maxSamples),
  })
  const bright = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const halo = bright.clone()
  const moving = movingShadows(w)
  const pools = nightPools(w.scene)
  const uniforms = {
    ...moving.uniforms,
    ...pools.uniforms,
    glowPixel: { value: new T.Vector2() },
    amber: { value: 0 },
    airColor: { value: new T.Color() },
    toWorld: { value: new T.Matrix3() },
    clipToEye: { value: new T.Matrix4() },
    sunDir: { value: new T.Vector3() },
    lensHeight: { value: 0 },
    image: { value: target.texture },
    depth: { value: target.depthTexture },
    glow: { value: bright.texture },
    pixel: { value: new T.Vector2() },
    range: { value: new T.Vector3() },
    night: { value: 0 },
    ortho: { value: 0 },
    focal: { value: 0 },
  }
  function pass(fragmentShader) {
    return new FullScreenQuad(
      new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false }),
    )
  }
  const lights = pass(highlight),
    diffuse = pass(softGlow + 'void main(){gl_FragColor=vec4(gaussian(vec2(glowPixel.x,0.)),1.);}'),
    vertical = pass(softGlow + 'void main(){gl_FragColor=vec4(gaussian(vec2(0.,glowPixel.y)),1.);}'),
    composite = pass(finish),
    size = new T.Vector2()
  return (camera) => {
    r.getDrawingBufferSize(size)
    const scale = Math.min(1, Math.sqrt(2300000 / (size.x * size.y)))
    const width = Math.ceil(size.x * scale),
      height = Math.ceil(size.y * scale)
    target.setSize(width, height)
    w.waterUniforms.viewport.value.set(width, height)
    bright.setSize(Math.ceil(width / 5), Math.ceil(height / 5))
    halo.setSize(bright.width, bright.height)
    uniforms.glowPixel.value.set(1 / bright.width, 1 / bright.height)
    uniforms.pixel.value.set(1 / width, 1 / height)
    uniforms.range.value.set(camera.near, camera.far, camera.far - camera.near)
    uniforms.night.value = (w.night || 0) ** 2
    uniforms.ortho.value = camera.isOrthographicCamera ? 1 : 0
    uniforms.focal.value = camera.projectionMatrix.elements[5] * height * 0.5
    r.setRenderTarget(target)
    r.render(w.scene, camera)
    uniforms.amber.value = w.gold || 0
    uniforms.airColor.value.copy(w.hdHorizon)
    uniforms.sunDir.value.copy(w.scene.userData.hdSunDirection)
    uniforms.toWorld.value.setFromMatrix4(camera.matrixWorld)
    uniforms.clipToEye.value.copy(camera.projectionMatrixInverse)
    uniforms.lensHeight.value = camera.position.y
    moving.update(camera)
    r.setRenderTarget(bright)
    lights.render(r)
    pools.update(camera, uniforms.night.value)
    r.setRenderTarget(halo)
    uniforms.glow.value = bright.texture
    diffuse.render(r)
    r.setRenderTarget(bright)
    uniforms.glow.value = halo.texture
    vertical.render(r)
    r.setRenderTarget(null)
    uniforms.glow.value = bright.texture
    composite.render(r)
    return true
  }
}
