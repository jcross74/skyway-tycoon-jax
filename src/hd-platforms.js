import { Vector3 } from 'three'
import { aggregateFor } from './hd-roads-grain.js'
import { railScale, trackOffset } from './guideways.js'
import { treadDepth } from './platform.js'

const varying = /* glsl */ `
  varying vec3 structure, arcNormal;
  varying float acrossGuide;
`

// All repeating details are measured in local units so they follow the
// platform when it turns and follow the guide beam through its bends.
const finish = /* glsl */ `
  uniform sampler2D tStone, tStationSky;
  uniform vec3 stationSun;
  uniform float stationNight;
  float scoreLine(float v,float spacing,float width){
    float px=max(.0001,fwidth(v));
    float d=abs(mod(v+.5*spacing,spacing)-.5*spacing);
    return clamp(.5+(.5*width-d)/px,0.,min(1.,width/px))*(1.-smoothstep(.38,1.,px/spacing));
  }
  vec3 metalFlash=vec3(0.);
  vec3 finishStructure(vec3 tint,vec3 surface){
    vec3 n=inverseTransformDirection(surface,viewMatrix);
    vec3 eye=inverseTransformDirection(isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition),viewMatrix);
    vec2 uv=structure.xz+structure.y*vec2(.73,.94);
    vec4 dust=texture2D(tStone,uv*.195);
    vec4 stain=texture2D(tStone,uv*.049);
    float stone=1.+.205*(dust.r-.5)+.19*(stain.g-.5)+.074*(dust.g-.5)-.105*stain.a;
    vec3 base=tint;
    float shine=0.;
    float y=structure.y;
    #ifdef HD_PLATFORM
      float x=structure.x;
      float z=abs(structure.z)-${trackOffset};
      float t=(z-10.1)/6.17;
      bool trim=tint.r>.68 && tint.b<.24;
      if(abs(y-24.45)<.054 && n.y>.98 && z>3.88 && z<16.) {
        if(z>4.12 && z<5.4){
          // Raised yellow warning studs with an illuminated lip.
          vec2 q=vec2(x,z-4.75), pixel=fwidth(q);
          vec2 cell=mod(q+.095,.19)-.095;
          float close=1.-smoothstep(.06,.20,max(pixel.x,pixel.y));
          float stud=1.-smoothstep(.037,.074,length(cell));
          float highlight=1.-smoothstep(.012,.049,length(cell+vec2(.012,.026)));
          base*=stone*(.94+close*(.38*highlight-.25*stud)-.38*scoreLine(x,2.25,.047));
        }else{
          float panel=fract(52.98*fract(dot(floor(vec2(x/4.5,(z-9.)/3.5)),vec2(.06711,.00584))));
          float cut=max(scoreLine(x,4.5,.045),scoreLine(z-9.,3.5,.048));
          float lip=max(scoreLine(x+.041,4.5,.038),scoreLine(z-8.96,3.5,.047));
          float edge=1.-smoothstep(.3,2.,abs(z-15.7));
          // Contact shadows under the canopy columns.
          float foot=length(vec2(mod(x-44.+6.,12.)-6.,z-11.45));
          float shade=(1.-smoothstep(.16,1.19,foot))*smoothstep(z<10.?10.:8.,17.,x+sign(structure.z)*-18.+22.);
          base=mix(vec3(.51,.479,.419),tint,.22)*stone;
          base*=.967+.068*panel-.33*cut+.097*lip-.13*edge-.27*shade-.11*stain.b;
        }
      } else if(y>30.64 && n.y>.46 && abs(t)<1.015 && tint.g>tint.r*1.28 && tint.b>.075){
        // Smooth the normal across the fourteen faceted patina bands.
        // The raised transverse ribs and brass cap keep their own relief.
        n=normalize(arcNormal);
        float join=scoreLine(x-46.,6.,.32);
        float rib=scoreLine(x-46.,1.5,.048);
        float bright=scoreLine(x-45.94,1.5,.043);
        float age=texture2D(tStone,vec2(x*.064,z*.021)).g;
        base=mix(vec3(.008,.098,.127),vec3(.021,.295,.313),1.-pow(abs(t),1.4));
        base*=1.+.32*(age-.5)+.11*(dust.g-.5)-.27*join-.24*rib+.16*bright;
        shine=.38+.17*age;
      } else if(trim){
        base*=vec3(.95,.82,.65)*(.92+.16*dust.g);
        shine=.83;
      } else if(tint.r>.45 && tint.g>.29){
        base=mix(tint,vec3(.58,.539,.48),.53)*stone;
        if(n.y>.86 && z>16. && y<24.43)
          base*=1.-.28*scoreLine(x+31.,${treadDepth},.068);
      }else if(tint.r<.06 && tint.b>.04)shine=.27;
    #else
      // Across each extruded quad, preserve both the silver crown of
      // the guide rail and the dull rubber marks on its running strips.
      float u=min(acrossGuide,1.-acrossGuide);
      float feather=max(.002,fwidth(acrossGuide));
      float bevel=1.-smoothstep(.031,.073+feather,u);
      if(y>23.064 && y<23.115 && n.y>.9 && tint.r>.66){
        base=vec3(.43,.517,.571)*(.74+.26*dust.r+.22*bevel);
        shine=1.16+bevel;
      }else if(y>22.92 && y<22.99 && n.y>.9 && tint.r<.08){
        float contact=smoothstep(.08,.32+feather,u);
        base=tint*(.66+.51*contact+.19*dust.r);
        shine=.085+.105*contact;
      }else if(tint.b>tint.r || tint.r<.19){
        base*=.93+.14*dust.r;
        shine=.26+.18*bevel;
      }else if(tint.g>.25){
        float pour=scoreLine(y+.24,2.6,.026)*step(n.y,.53);
        float runoff=texture2D(tStone,vec2((structure.x+structure.z)*.143,y*.016)).g;
        base=mix(tint,vec3(.46,.469,.45),.58)*stone*(.92+.16*runoff-.21*pour);
      }
    #endif
    if(shine>0.){
      vec3 ray=reflect(-eye,n);
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
      float sparkle=pow(max(0.,dot(ray,stationSun)),45.);
      vec3 sky=texture2D(tStationSky,equirectUv(ray),1.75).rgb;
      vec3 coat=mix(vec3(1.),base,.35);
      metalFlash=coat*shine*(sky*(.23+.62*rim)+vec3(.84,.71,.48)*sparkle)*(1.-.88*stationNight);
    }
    return base;
  }
`

function surfaceMaterial(source, platform, uniforms) {
  const material = source.clone()
  material.customProgramCacheKey = () => (platform ? 'stationPatina' : 'railPatina')
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    const prepare = platform
      ? `
      structure=position;
      if(structure.y>23.)structure.y=23.+(structure.y-23.)/${railScale};
      float offset=(abs(position.z)-${trackOffset}-10.1)/6.17;
      float slope=(5.4*offset+1.76*offset*offset*offset)/6.17;
      arcNormal=mat3(modelMatrix)*vec3(0.,1.,sign(position.z)*slope);
      acrossGuide=0.;
    `
      : `
      structure=position;
      #ifdef USE_INSTANCING
        structure=(instanceMatrix*vec4(position,1.)).xyz;
      #endif
      arcNormal=vec3(0.);
      int indexInQuad=gl_VertexID%6;
      acrossGuide=indexInQuad>=1&&indexInQuad<=3?1.:0.;
    `
    shader.vertexShader =
      varying + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + prepare)
    shader.fragmentShader =
      (platform ? '#define HD_PLATFORM\n' : '') +
      varying +
      shader.fragmentShader
        .replace('void main() {', finish + '\nvoid main() {')
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
        diffuseColor.rgb=finishStructure(diffuseColor.rgb,normal);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight+=metalFlash;
        #include <opaque_fragment>`,
        )
  }
  return material
}

export function platformFinish(world, compact = false) {
  const data = world.scene.userData
  const uniforms = {
    stationNight: data.windowLight,
    stationSun: { value: new Vector3() },
    tStone: { value: aggregateFor(world.scene) },
    tStationSky: { value: data.cityReflection },
  }
  const changed = new Map()
  let current, platform, guide
  function apply(mesh, station) {
    if (!mesh?.isMesh) return
    changed.set(mesh, mesh.material)
    mesh.material = station
      ? (platform ??= surfaceMaterial(mesh.material, true, uniforms))
      : (guide ??= surfaceMaterial(mesh.material, false, uniforms))
  }
  return function update(camera) {
    const active = camera && (compact || world.hdActive) ? world.deck : null
    if (active !== current) {
      for (const [mesh, material] of changed) mesh.material = material
      changed.clear()
      current = active
      if (current) {
        for (const station of world.stations.values()) apply(station.children[0], true)
        current.traverse((mesh) => apply(mesh, false))
      }
    }
    if (active)
      uniforms.stationSun.value.subVectors(world.sun.position, world.sun.target.position).normalize()
  }
}
