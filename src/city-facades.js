import * as T from 'three'
import { glazing, streetsideLight } from './hd-glazing.js'

// Each glazed triangle spans one modeled opening. Use that exact vertical
// extent for the room projection, including on curved hotel façades.
// The 1/128-floor coordinate fits in a short. Low balcony rails get -1
// so they reflect the city without miniature rooms or artificial lights.
function floorCoordinates(geometry) {
  const { glazing, position } = geometry.attributes
  if (!glazing) return
  const v = new Int16Array(position.count)
  for (let i = 0; i < position.count; i += 3) {
    if (!glazing.getX(i)) continue
    const a = position.getY(i),
      b = position.getY(i + 1),
      c = position.getY(i + 2)
    const lo = Math.min(a, b, c),
      span = Math.max(a, b, c) - lo
    if (span < 2.04) {
      v.fill(-1, i, i + 3)
      continue
    }
    const start = Math.max(0, Math.round(lo / 4.35)) * 128
    const end = start + 128 * Math.max(1, Math.round(span / 4.35))
    for (let j = i; j < i + 3; j++)
      v[j] = start + 1 + Math.round(((position.getY(j) - lo) * (end - start - 2)) / span)
  }
  geometry.setAttribute('glazingV', new T.Int16BufferAttribute(v, 1))
}

// Campuses and night windows can be tens of kilometres apart. Only submit
// districts inside the camera. Each slice shares the original typed arrays,
// including the curved normals, and inherits the parent's lighting switch.
export function splitDistricts(mesh, breaks) {
  floorCoordinates(mesh.geometry)
  const { attributes } = mesh.geometry
  const count = attributes.position.count
  if (count < 3000 || !breaks.some((i) => i > 0 && i < count)) return
  let first = 0
  for (const end of [...breaks, count]) {
    if (end === first) continue
    const g = new T.BufferGeometry()
    for (const [name, attr] of Object.entries(attributes)) {
      const size = attr.itemSize
      const data = attr.array.subarray(first * size, end * size)
      g.setAttribute(name, new T.BufferAttribute(data, size, attr.normalized))
    }
    if (!first) mesh.geometry = g
    else {
      const part = new T.Mesh(g, mesh.material)
      part.name = mesh.name
      part.castShadow = mesh.castShadow
      part.receiveShadow = mesh.receiveShadow
      mesh.add(part)
    }
    first = end
  }
}

// One pre-rendered panorama shared by the street fleet and both architecture
// batches. The compatible map needs neither a new camera nor a new asset.
export function cityMaterials(scene, onReady) {
  const night = (scene.userData.windowLight = { value: 0 })
  const available = { value: 0 }
  const city = new T.TextureLoader().load('/city-reflection.webp', () => {
    available.value = 1
    onReady?.()
  })
  city.colorSpace = T.SRGBColorSpace
  city.wrapS = T.RepeatWrapping
  city.mapping = T.EquirectangularReflectionMapping
  scene.userData.cityReflection = city
  const interiors = { value: null },
    loaded = { value: 0 }
  // The regular planning view never requests this asset.
  scene.userData.loadOfficeInteriors = () => {
    if (interiors.value) return
    interiors.value = new T.TextureLoader().load('/hd-offices.webp', () => {
      loaded.value = 1
      onReady?.()
    })
    interiors.value.colorSpace = T.SRGBColorSpace
  }

  function finish(material, landmark) {
    material.customProgramCacheKey = () => (landmark ? 'landmarkGlass' : 'cityFrontage')
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWindowLight = night
      shader.uniforms.uReflection = { value: city }
      shader.uniforms.uReflectionReady = available
      shader.uniforms.uRooms = interiors
      shader.uniforms.uRoomsReady = loaded
      shader.uniforms.facadeSun = streetsideLight(scene)
      const varying = 'varying vec4 vBuilding;\n'
      shader.vertexShader =
        (landmark ? 'attribute float glazing, glazingU, glazingV;\n' : '') +
        varying +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vBuilding = ${landmark ? 'vec4(glazingU,position.y,glazingV/128.,glazing)' : 'vec4(uv,step(.5,uv.y),position.y)'};`,
        )
      shader.fragmentShader =
        varying +
        shader.fragmentShader.replace('void main() {', glazing + glass + '\nvoid main() {').replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
        ${landmark ? curtainWall : frontage}`,
        )
    }
    return material
  }
  return {
    landmark: (material) => finish(material, true),
    // The orthographic camera is kilometres away. Use the actual surface
    // normals on glass to avoid precision noise in position derivatives.
    facade: finish(new T.MeshLambertMaterial({ vertexColors: true, shadowSide: T.DoubleSide }), false),
  }
}

// The ordinary camera sits 11 km from its subject regardless of zoom.
// Use the projected pane width, not camera distance, to fade fine details.
// The compressed vertical ray keeps the sky/river boundary within a tall
// building in the angled planning view. River view is a perspective lens.
const glass = /* glsl */ `
  uniform float uWindowLight, uReflectionReady, uRoomsReady;
  uniform sampler2D uReflection, uRooms;

  float office(vec2 id) {
    vec2 p=fract(id*vec2(.1031,.11369));
    p+=dot(p,p.yx+19.19);
    return fract(p.x*p.y);
  }

  // Ceiling light troughs, dark partitions and roller shades sit at
  // different depths. Keep the reflected light separate from Lambert
  // diffuse so the skyline remains visible on the shady side of a block.
  vec3 officeWindow(vec3 tint,vec3 n,vec3 eye,vec2 uv,float level,float h,float detail,float px,
                    out vec3 light,out float transmission) {
    vec3 view=inverseTransformDirection(eye,viewMatrix);
    vec3 room=roomHit(n,view,uv,vec2(1.28,.88));
    float endWall=smoothstep(.94,1.,room.z);
    float ceiling=smoothstep(.46,.50,room.y);
    float floorEdge=1.-smoothstep(-.48,-.22,room.y);
    float reveal=.50+.50*smoothstep(.0,.091+px,.5-max(abs(uv.x),abs(uv.y)));
    float screenEdge=1.-smoothstep(.025,.049+px,abs(abs(room.x)-.278));
    float blindHeight=fract(level*13.75);
    float shade=step(.59,blindHeight)*smoothstep(.19-px,.205+px,uv.y+(blindHeight-.68)*1.73);
    float louvre=cos(uv.y*139.)*(1.-smoothstep(.014,.059,px));
    float panel=(1.-smoothstep(.227,.259+px,abs(room.x)))*
      (1.-smoothstep(.046,.070+px,abs(room.z-.59)))*ceiling;
    vec3 film=tint*(.22+.18*level);
    float depth=.54+.20*endWall-.20*floorEdge-.18*screenEdge*endWall+.26*ceiling;
    vec3 interior=mix(film*depth,vec3(.17,.18,.176)*(.9+.10*louvre),shade);
    float night=uWindowLight*uWindowLight;
    vec3 reflection=glassImage(uReflection,n,view,uv,level,h,detail,night);
    vec3 bulb=mix(vec3(.94,.79,.54),vec3(.71,.85,1.),step(.87,level));
    transmission=mix(depth,.39+.095*louvre,shade)*reveal;
    light=reflection*(.76+.24*reveal)+bulb*panel*(1.-shade)*(.095+night*.47)*step(.44,level);
    if(uRoomsReady>.5 && px<.14 && shade<.999){
      // Quaternius' projected interior plates put the rear wall between
      // pixels 106 and 406 of 512. Undo that perspective at the ray hit.
      float tile=step(.43,level)*(1.+step(.5,fract(level*8.5)));
      vec2 st=room.xy/(1.+.707*room.z);
      st.x*=fract(level*5.4)>.5 ? -1. : 1.;
      float pad=max(.006,px*.72);
      vec2 lookup=vec2(tile,0.)+clamp(st+.5,vec2(pad),vec2(1.-pad));
      float lod=clamp(log2(max(1.,px*234.)),.0,4.);
      vec3 contents=textureLod(uRooms,lookup/vec2(3.,1.),lod).rgb;
      float fine=(1.-smoothstep(.055,.14,px))*(1.-shade);
      // Leave the window occupancy schedule intact. Only the light that
      // passes through its walls, furnishings and blinds changes in HD.
      float lum=dot(contents,vec3(.24,.65,.11));
      transmission=mix(transmission,(.078+1.76*lum)*reveal,fine);
      vec3 roomLight=contents*mix(vec3(.23,.25,.27),vec3(.26,.24,.19),facadeSun.w);
      light=mix(light,reflection*(.76+.24*reveal)+roomLight*(1.-night)*reveal,fine);
    }
    return mix(tint,interior*reveal,detail);
  }

  vec3 windowFinish(vec3 tint, vec3 n, vec3 eye, vec2 local, float level, float height, float across, float detail) {
    vec3 ray=inverseTransformDirection(reflect(-eye,n),viewMatrix);
    float edge=1.-saturate(dot(n,eye));
    float grazing=edge*edge;
    float bend=.017*(level-.5)+.012*local.x*(1.-local.y*local.y)+.16*sin(across*.026);
    ray.xz+=vec2(ray.z,-ray.x)*bend;
    ray.y=ray.y*(isOrthographic ? .104 : .65)+min(height*.0038,.55)+.052+.011*local.y;
    vec3 r=normalize(ray);
    vec3 river=textureLod(uReflection,equirectUv(r),2.75-2.45*detail).rgb;
    vec3 lens=vec3(.54,.77,.94);
    float warm=smoothstep(.52,.90,uWindowLight);
    float shine=pow(saturate(dot(r,normalize(vec3(-.80,.17,.57)))),128.);
    float blinds=step(.69,level)*smoothstep(.1,.13,local.y+level*.52-.32);
    vec3 slat=vec3(.27,.31,.32)*(.80+.2*smoothstep(.2,.6,fract(local.y*16.)));
    vec3 interior=mix(tint*(.24+.31*level),slat,blinds*detail);
    vec3 glint=(.31+.48*grazing)*lens*river+shine*vec3(.92,.73,.44);
    return mix(tint,interior+glint*(1.-.86*warm),detail*uReflectionReady);
  }
`

// Custom landmarks already model floor slabs and columns. Keep the painted
// trim and signs, wrapping reflections only around the actual glazed faces.
const curtainWall = /* glsl */ `
  if (vBuilding.w>.5) {
    vec3 wall=inverseTransformDirection(normal,viewMatrix);
    vec2 p=vBuilding.xy*vec2(.41,.23);
    if(facadeSun.w>=0. && vBuilding.z>=0.) p.y=vBuilding.z;
    vec2 width=max(fwidth(p),vec2(.001));
    float detail=1.-smoothstep(.065,.49,max(width.x,width.y));
    if (detail>0. && abs(wall.y)<.55) {
      vec2 local=fract(p)-.5;
      vec3 eye=isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      vec3 tint=diffuseColor.rgb;
      float level=office(floor(p));
      float mullion=1.-smoothstep(.481-width.x*.48,.481+width.x*.48,abs(local.x));
      if(facadeSun.w>=0. && vBuilding.z<0.) {
        vec3 view=inverseTransformDirection(eye,viewMatrix);
        float strength=detail*uReflectionReady;
        diffuseColor.rgb*=1.-.61*strength;
        totalEmissiveRadiance+=glassImage(uReflection,wall,view,local,level,vBuilding.y,detail,
                                      uWindowLight*uWindowLight)*strength*.71;
      } else if(facadeSun.w>=0.){
        vec3 light;
        float trans;
        float pane=detail*uReflectionReady;
        // The landmark kit measures U around the building clockwise,
        // opposite to the outward-facing storefront tangent.
        diffuseColor.rgb=officeWindow(tint,wall,eye,vec2(-local.x,local.y),level,vBuilding.y,pane,max(width.x,width.y),light,trans);
        float bar=smoothstep(.470-width.y*.48,.470+width.y*.48,abs(local.y));
        mullion*=1.-bar;
        totalEmissiveRadiance+=pane*mullion*(light+uWindowLight*uWindowLight*trans*
          step(.78,level)*vec3(.30,.208,.104));
      } else diffuseColor.rgb=windowFinish(tint,normal,eye,local,level,vBuilding.y,vBuilding.x,detail);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.195,.25,.27),.69*(1.-mullion)*detail);
    }
  }`

const frontage = /* glsl */ `
  if (vBuilding.y>=0.) {
    vec2 p=abs(vBuilding.xy);
    vec2 f=max(fwidth(p),vec2(.001));
    float pixel=max(f.x,f.y);
    float detail=1.-smoothstep(.054,.32,pixel);
    bool ribbon=vBuilding.x<0.;
    vec2 halfPane=ribbon ? vec2(.48,.359) : vec2(.291,.313);
    vec2 local=fract(p)-.5;
    vec3 stone=diffuseColor.rgb;
    float unit=office(floor(p)+stone.rg*29.);
    // Ground-floor storefronts and recessed entrances below upper floors.
    bool entry=p.y<1. && mod(floor(p.x),7.)==1.;
    if (entry) {
      local.y+=.114;
      halfPane=vec2(.315,.385);
    }
    vec2 dist=abs(local)-halfPane;
    vec2 pane=1.-smoothstep(-.48*f,.48*f,dist);
    float windows=mix(pane.x*pane.y,4.*halfPane.x*halfPane.y,smoothstep(.38,1.,pixel));
    vec3 tint=mix(vec3(.012,.035,.061),ribbon ? vec3(.07,.24,.298) : vec3(.06,.16,.21),
                  vBuilding.z*(.70+.30*unit));
    float transmission=1.;
    if(detail>0.) {
      vec3 eye=isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      float divider=1.-smoothstep(.009,.009+f.x,abs(local.x));
      if(facadeSun.w>=0.) {
        if (windows>.001) {
          vec3 light;
          float trans;
          vec2 uv=clamp(.5*local/halfPane,vec2(-.5),vec2(.5));
          float paneDetail=detail*uReflectionReady;
          tint=officeWindow(tint,inverseTransformDirection(normal,viewMatrix),eye,uv,unit,
                            vBuilding.w,paneDetail,pixel,light,trans);
          float rail=1.-smoothstep(.009,.016+f.y,abs(uv.y-.255));
          divider=max(divider,rail);
          float mask=(1.-divider)*paneDetail;
          totalEmissiveRadiance+=windows*mask*light;
          transmission=mix(1.,(1.-divider)*trans,paneDetail);
        }
        if(stone.r-stone.g<=.24 && pixel<.09){
          vec2 slab=p*vec2(2.,5.);
          vec2 seam=abs(fract(slab)-.5);
          vec2 joint=smoothstep(vec2(.477,.463),vec2(.5),seam);
          float stain=office(floor(slab))-.5;
          stone*=1.+(.078*stain-.18*max(joint.x,joint.y))*(1.-smoothstep(.019,.09,pixel));
        }
      } else tint=windowFinish(tint,normal,eye,local,unit,vBuilding.w,p.x*5.5,detail);
      // A running bond on terracotta walls and a coursed base under stucco.
      if (stone.r-stone.g>.24 && pixel<.09) {
        vec2 brick=p*vec2(9.,24.);
        brick.x+=mod(floor(brick.y),2.)*.5;
        vec2 edge=abs(fract(brick)-.5);
        vec2 joint=smoothstep(vec2(.422,.34),vec2(.5),edge);
        float brickLight=office(floor(brick));
        stone*=1.+(.24*brickLight-.175+.20*max(joint.x,joint.y))*(1.-smoothstep(.018,.09,pixel));
      }
      float lintel=1.-smoothstep(.0,.066,halfPane.y-local.y);
      vec2 frame=1.-smoothstep(vec2(.0),vec2(.026)+f,dist);
      float sill=(1.-smoothstep(.018,.018+f.y,abs(local.y+halfPane.y+.022)))*
                 (1.-smoothstep(.02,.056,dist.x));
      vec3 rim=mix(stone*.31,vec3(.65,.656,.6),sill);
      stone=mix(stone,rim,detail*max(frame.x*frame.y,sill));
      stone*=1.-detail*.13*(1.-smoothstep(.004,.02+f.y,abs(local.y+.475)));
      tint*=1.-detail*.52*lintel;
      tint=mix(tint,entry ? vec3(.029,.042,.053) : vec3(.22,.237,.24),detail*.84*divider);
      if(entry){
        float kick=1.-smoothstep(.035,.046,p.y);
        float bar=1.-smoothstep(.012,.028,abs(local.y-.215));
        float handle=(1.-smoothstep(.009,.019,abs(abs(local.x)-.046)))*(1.-smoothstep(.066,.073,abs(local.y+.10)));
        tint=mix(tint*.61,vec3(.095,.12,.125),max(kick,bar));
        tint+=handle*vec3(.56,.49,.29);
      }
      stone=mix(stone,stone*.69,1.-smoothstep(.055,.065,p.y));
    }
    float cornice=smoothstep(.966,.995,vBuilding.z);
    stone=mix(stone,vec3(.91,.855,.725),cornice*.85);
    diffuseColor.rgb=mix(stone,tint,windows)*(.67+.33*smoothstep(0.,12.,vBuilding.w));
    if (uWindowLight>.01) {
      float on=mix(step(.66,unit),.22,smoothstep(.24,.94,pixel));
      totalEmissiveRadiance+=uWindowLight*uWindowLight*windows*on*transmission*mix(vec3(.79,.50,.23),vec3(.44,.65,.74),step(.9,unit));
    }
  } else if (vBuilding.x>=0.) {
    // Courses on sloped roofs. A ridge is stored in the spare negative V range.
    normal=normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    float course=-vBuilding.y*2.8;
    float f=max(.001,fwidth(course));
    float groove=1.-smoothstep(.04,.04+f,abs(fract(course)-.5));
    diffuseColor.rgb*=1.-.24*groove*(1.-smoothstep(.08,.46,f));
  }`
