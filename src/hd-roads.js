import { Color, Vector3 } from 'three'
import { aggregateFor } from './hd-roads-grain.js'

// Both the surveyed streets and the modeled bridges use the original mesh,
// lighting, lane paint, crossings and draw order. Only their finish changes.
const shared = /* glsl */ `
  uniform sampler2D tAggregate, tRoadSky, tAsphalt;
  uniform float roadNight;
  uniform vec3 roadSun;
  varying vec3 roadPoint;

  // Coordinates are in metres. The full-resolution sample is about 8 mm
  // across. Aggregate and surface repairs stay fixed as the camera moves.
  vec3 pavingGlint = vec3(0.);
  vec3 bitumen(vec3 paint, float marking, vec2 stripUV, float laneCentre, float edge, float px) {
    vec2 p = roadPoint.xz;
    vec4 grain = texture2D(tAggregate,p*.245);
    vec3 scan = texture2D(tAsphalt,p*.181).rgb;
    vec4 aged = texture2D(tAggregate,p*.049);
    vec4 mottling = texture2D(tAggregate,mat2(.022,.015,-.015,.022)*p);
    float dust = .32*(grain.r-.5)+.91*(scan.g-.5);
    float wear = aged.g-.5;
    float along = stripUV.x, side = stripUV.y;
    float tracks = abs(abs(side-laneCentre+.16*wear)-1.14);
    float rubber = 1.-smoothstep(.13,.7+px,tracks);
    float gutter = 1.-smoothstep(.0,.62+px,edge);
    vec3 tar = vec3(.093,.10,.11)*(1.+1.15*(scan.g-.5));
    tar *= 1.+dust*.76+wear*.54+(mottling.g-.5)*.71+(grain.g-.5)*.39;
    tar *= 1.-.155*rubber-.25*gutter;
    float oil = aged.a*smoothstep(.35,.62,mottling.g);
    float seam = aged.b*smoothstep(.27,.6,grain.g);
    tar *= 1.-.65*seam-.30*oil;
    // Narrow matte patches left by utility trench reinstatement.
    vec2 patchUV = vec2(mod(along+17.,53.)-26.5,side-laneCentre+1.1);
    float cut = max(abs(patchUV.x)-2.4,abs(patchUV.y)-.84) + .11*(grain.g-.5);
    tar *= 1.-.23*(1.-smoothstep(-.01,.038+px,cut))-.21*(1.-smoothstep(.0,.042+px,abs(cut)));
    vec3 eye = isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) : normalize(cameraPosition-roadPoint);
    vec3 n = normalize(vec3(.052*dust+.026*wear+.16*(scan.r-scan.g),1.,.061*(grain.g-.5)+.025*(aged.r-.5)-.16*(scan.b-scan.g)));
    vec3 ray = reflect(-eye,n);
    float grazing = pow(1.-clamp(eye.y,0.,1.),3.);
    float highlight = pow(max(0.,dot(ray,roadSun)),28.);
    vec3 sky = texture2D(tRoadSky,equirectUv(ray),2.75).rgb;
    // The diffuse road stays dry. Only polished wheel paths and small
    // patches of binder show the sky at low angles.
    float sheen = (.58+.34*rubber+.52*oil+.21*dust)*(1.-.69*marking);
    pavingGlint = sheen*(mix(vec3(.005),vec3(.038),grazing)*sky*mix(vec3(1.),vec3(.25,.39,.62),roadNight)
      + vec3(.084,.074,.06)*highlight*(1.-roadNight));
    float loss = clamp(.09+.54*seam+.34*oil+.30*rubber-.42*wear-.41*dust,0.,.91);
    return mix(tar,paint*(.85+.16*grain.g),marking*(1.-loss));
  }
`

const localSurface = /* glsl */ `
  flat varying vec2 acrossStreet;
  vec3 walkFinish(float d, float edge, vec2 px) {
    vec4 sand=texture2D(tAggregate,roadPoint.xz*.27);
    vec4 patina=texture2D(tAggregate,roadPoint.xz*.063);
    vec3 eye=isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) : normalize(cameraPosition-roadPoint);
    // Project the exposed 14 cm curb face onto the sidewalk strip. Keeping
    // the top and reveal in one pass lets cross streets cut through both.
    float reveal=.14*clamp(-sign(lane.y)*dot(eye.xz,acrossStreet)/max(.18,eye.y),0.,3.);
    float offset=edge-reveal;
    float joint=max(repeatLine(d,.036,2.18,px.x),stripe(offset-2.35,.034,px.y));
    float trim=repeatLine(d+.04,.035,2.18,px.x);
    float age=fract(52.982*fract(.06711*floor(d/2.18)+.00584*step(2.35,offset)));
    vec3 slab=vec3(.49,.46,.413)*(1.+.19*(sand.r-.5)+.32*(patina.g-.5)+.09*(age-.5));
    slab*=1.-.32*joint+.07*trim-.15*patina.a-.23*patina.b;
    float lip=1.-smoothstep(.22,.265+px.y,offset);
    float face=1.-smoothstep(-.012,.025+px.y,offset);
    slab *= 1.+.14*lip-.47*face+.14*stripe(offset-.045,.05,px.y)
             -.42*stripe(offset-.25,.024,px.y)-.12*repeatLine(d,.034,4.36,px.x);
    return slab;
  }

  vec3 utilities(vec3 surface,float d,float gap,vec2 px) {
    float fine=1.-smoothstep(.08,.29,max(px.x,px.y));
    if(fine<=0.)return surface;
    // Close-fitting storm grates staggered on either side of the carriageway.
    vec2 g=vec2(mod(d+sign(lane.y)*8.,37.)-18.5,gap-.233);
    float drain=max(abs(g.x)-.55,abs(g.y)-.184);
    if(drain<.07){
      float opening=repeatLine(g.x,.074,.107,px.x)*(1.-stripe(g.y,.042,px.y))*
        (1.-smoothstep(-.04,-.015,drain));
      vec3 iron=mix(vec3(.13,.121,.114),vec3(.009,.012,.015),opening);
      surface=mix(surface,iron,fine*(1.-smoothstep(-.035,.015,drain)));
      surface*=1.-.48*stripe(drain,.041,px.y)*fine;
    }
    // Circular access covers. Rotate the cast tread independently of the
    // road stripe so the grid reads distinctly through the other textures.
    vec2 q=vec2(mod(d+12.,51.)-25.5,lane.y-1.72);
    float r=length(q);
    if(r<.67){
      float width=max(px.x,px.y);
      vec2 uv=mat2(.8,.6,-.6,.8)*q;
      float bars=max(repeatLine(uv.x,.022,.103,width),repeatLine(uv.y,.022,.103,width));
      float ring=stripe(r-.43,.035,width)+stripe(r-.24,.022,width);
      float picks=stripe(abs(q.x)-.335,.052,px.x)*stripe(q.y,.092,px.y);
      vec3 metal=vec3(.072,.066,.06)*(1.+.42*bars+.78*ring-.94*picks);
      surface=mix(surface,metal,fine*(1.-smoothstep(.462,.49+width,r)));
      surface*=1.-.58*stripe(r-.49,.069,width)*fine;
    }
    return surface;
  }

  vec3 streetFinish(vec3 survey) {
    if(road.z==3.)return survey;
    vec2 px=max(fwidth(lane),vec2(.001));
    float side=abs(lane.y), halfM=road.y, d=lane.x+road.w;
    float tip=max(ends.x==4.?-lane.x:0.,ends.y==4.?lane.x-road.x:0.);
    float gap=halfM-length(vec2(side,tip));
    if(pavement==0.){
      if(gap>.12)discard;
      return walkFinish(d,-gap,px);
    }
    bool highway=road.z==1.||road.z==2.;
    float roadRed=highway?.15896:.27468;
    float marking=clamp((survey.r-roadRed)/(1.-roadRed),0.,1.);
    float amber=smoothstep(.23,.73,survey.r-survey.b);
    vec3 paint=mix(vec3(.81,.805,.735),vec3(.95,.54,.067),amber);
    float centre=halfM*.46;
    if(highway) {
      float span=(halfM-1.)*(road.z==1.? .5 : 2./3.);
      centre=road.z==1.? (floor(side/span)+.5)*span : (side>span*.5 ? span : 0.);
    }
    if(road.z==4.)centre=lane.y>0.?4.14:1.6;
    vec3 surface=bitumen(paint,marking,vec2(d+(lane.y<0.?19.:0.),side),centre,gap,px.y);
    if(highway||tip>0.)return surface;
    float dist=min(ends.z>0.?lane.x-ends.z:lane.x,ends.w>0.?road.x-lane.x-ends.w:road.x-lane.x);
    float edge=smoothstep(.3,3.,dist);
    // Poured gutter, saw cut along the lip and a dark contact seam.
    float strip=1.-smoothstep(.33,.38+px.y,gap);
    surface=mix(surface,vec3(.26,.252,.23),edge*strip*(.74-.18*repeatLine(d,.044,4.36,px.x)));
    surface*=1.-edge*(.39*stripe(gap-.365,.038,px.y)+.57*(1.-smoothstep(.02,.22+px.y,gap)));
    return edge>.98?utilities(surface,d,gap,px):surface;
  }
`

const deckSurface = /* glsl */ `
  varying vec2 deckUV;
  flat varying float deckWidth;
  vec3 deckFinish(vec3 survey) {
    if(deckWidth==0.)return survey;
    float px=max(.001,fwidth(deckUV.y));
    float count=deckWidth<21.?3.:deckWidth>36.?8.:4.;
    float laneWidth=(deckWidth-4.)/count;
    float centre=(floor(deckUV.y/laneWidth+.5*count)+.5-.5*count)*laneWidth;
    float gap=.5*deckWidth-abs(deckUV.y);
    return bitumen(vec3(0.),0.,deckUV,centre,gap-1.5,px);
  }
`

function finish(source, uniforms, bridge) {
  const material = source.clone()
  material.customProgramCacheKey = () => (bridge ? 'hdRoadDeck' : 'hdStreet')
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    const varyings = bridge
      ? 'varying vec2 deckUV; flat varying float deckWidth;'
      : 'flat varying vec2 acrossStreet;'
    const asphalt = new Color(0x77999d).toArray().join(',')
    const place = bridge
      ? `
      roadPoint=(instanceMatrix*vec4(transformed,1.)).xyz;
      deckWidth=normal.y>.9 && distance(instanceColor,vec3(${asphalt}))<.001?length(instanceMatrix[0].xyz):0.;
      deckUV=vec2(position.z*length(instanceMatrix[2].xyz),position.x*deckWidth);
    `
      : `
      roadPoint=transformed;
      acrossStreet=vec2(-segment.w,segment.z);
    `
    shader.vertexShader =
      'varying vec3 roadPoint;' +
      varyings +
      '\n' +
      shader.vertexShader.replace('#include <project_vertex>', place + '\n#include <project_vertex>')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + shared + (bridge ? deckSurface : localSurface))
      .replace(
        '#include <alphamap_fragment>',
        `
        diffuseColor.rgb=${bridge ? 'deckFinish' : 'streetFinish'}(diffuseColor.rgb);
        #include <alphamap_fragment>`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        // Preserve a little skylight in the shade, but keep the sun glint
        // off the asphalt under the tracks and in building shadows.
        float directRoad=reflectedLight.directDiffuse.g/max(.008,diffuseColor.g);
        outgoingLight+=pavingGlint*(.23+.77*saturate(3.*directRoad));
        #include <opaque_fragment>`,
      )
  }
  return material
}

export function roadFinish(world, scan) {
  const { scene } = world
  const streets = scene.getObjectByName('Jacksonville streets')
  if (!streets?.children.length) return () => {}
  const uniforms = {
    tAggregate: { value: aggregateFor(scene) },
    tAsphalt: { value: scan ?? aggregateFor(scene) },
    tRoadSky: { value: scene.userData.cityReflection },
    roadNight: scene.userData.windowLight,
    roadSun: { value: new Vector3() },
  }
  const materials = []
  function prepare(meshes, bridge) {
    if (!meshes.length) return
    const original = meshes[0].material
    const high = finish(original, uniforms, bridge)
    materials.push({ meshes, original, high })
  }
  prepare(streets.children, false)
  prepare(
    [
      'Main Street lift and FEC railway',
      'Acosta road decks',
      'Fuller Warren Bridge',
      'Hart and Mathews bridges',
    ]
      .map((name) => scene.getObjectByName(name))
      .filter(Boolean),
    true,
  )
  let active = false
  return function update() {
    if (active !== world.hdActive) {
      active = world.hdActive
      for (const { meshes, original, high } of materials)
        for (const mesh of meshes) mesh.material = active ? high : original
    }
    if (active) {
      const dir = scene.userData.hdSunDirection
      if (dir) uniforms.roadSun.value.copy(dir)
      else uniforms.roadSun.value.subVectors(world.sun.position, world.sun.target.position).normalize()
    }
  }
}
