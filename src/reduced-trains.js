import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { deployCoaches, fitCoach } from './hd-trains.js'
import { fanSeats } from './hd-fan-seats.js'
import { cabDecals, cabTexture, waterfront, wrapCoordinates } from './showcase-train.js'

// Merge the Blender pieces once. Keep a slide direction on the moving
// vertices so a single draw can still open just the platform-side doors.
function coachGeometry(scene) {
  const solid = [], windows = []
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { name, geometry } = mesh
    const leaf = /^Panel?(-?1)(-?1)$/.exec(name)
    const wrap = name === 'Wrap' || name.startsWith('Panel')
    const glass = name === 'Windows' || name === 'Shield' || (leaf && !wrap)
    const kind = wrap ? 1 : name === 'Enamel' ? 2 : name === 'Cabin' ? 3 :
      name === 'Lamps' ? 4 : name === 'Shield' ? 5 : 0
    const n = geometry.attributes.position.count
    const trim = new T.Int8BufferAttribute(new Int8Array(n * 2), 2)
    for (let i = 0; i < n; i++) trim.setXY(i, kind, leaf ? Number(leaf[2]) : 0)
    geometry.setAttribute('trim', trim)
    geometry.setAttribute('uv', wrap ? wrapCoordinates(geometry, name) :
      new T.Float32BufferAttribute(new Float32Array(n * 2), 2))
    fitCoach(geometry)
    if (glass) {
      geometry.deleteAttribute('color')
      windows.push(geometry)
    } else solid.push(mesh)
    mesh.material.dispose()
  })
  const merge = (parts) => mergeGeometries(parts.map((mesh) => mesh.geometry))
  const normal = merge(solid)
  fanSeats(scene, true)
  const folded = merge(solid)
  for (const name of ['trim', 'color', 'uv']) folded.setAttribute(name, normal.getAttribute(name))
  folded.setIndex(normal.index)
  // Draw the number and emblem last in the same pass as the windscreen.
  // Swapping a service only needs a different texture on the pooled coach.
  const decals = cabDecals()
  fitCoach(decals)
  decals.computeVertexNormals()
  const trim = new T.Int8BufferAttribute(new Int8Array(decals.attributes.position.count * 2), 2)
  for (let i = 0; i < trim.count; i++) trim.setX(i, 6)
  decals.setAttribute('trim', trim)
  return { normal, folded, windows: mergeGeometries([...windows, decals]) }
}

// Only glass, paint and vinyl sample the street fleet's skyline. For the
// rest of the coach we can skip the reflection math and pass local space
// through the same interpolator for the interior lighting.
const varyings = `
  varying vec3 coachSample;
  flat varying float coachKind;
  varying float coachEdge;
  varying float coachHeight;
`
const vertex = `
  float side = sign(position.z);
  if (trim.y != 0. && side * opening > 0.) {
    transformed.x += trim.y * abs(opening);
    transformed.z += side * min(abs(opening) * 4.,1.) * .04;
  }
  coachSample = transformed;
  coachKind = trim.x;
  coachEdge = 0.;
  coachHeight = transformed.y;
  #ifdef COACH_BODY
  if (trim.x == 1. || trim.x == 2.)
  #else
  if (trim.x == 6.) coachSample = vec3(uv, 0.);
  else
  #endif
  {
    vec3 n = normalize(normalMatrix * normal);
    vec3 eye = isOrthographic ? vec3(0.,0.,1.) : -normalize((modelViewMatrix * vec4(transformed,1.)).xyz);
    vec3 ray = inverseTransformDirection(reflect(-eye, n), viewMatrix);
    vec2 offset = (mat3(modelMatrix) * transformed).xz;
    vec2 hit = modelMatrix[3].xz + offset;
    ray.xz += .085 * vec2(ray.z,-ray.x) * sin(dot(hit,vec2(.024,.032)));
    // Flat glazing seen through the orthographic lens would otherwise
    // reflect a single texel across an entire bank of windows.
    coachSample = ray + vec3(offset.x,0.,offset.y) * .018;
    coachEdge = 1.-abs(dot(n,eye));
  }
`
const reflection = `
  uniform sampler2D coachCity;
  uniform vec3 coachSun;
  uniform float coachNight;
  vec3 finishLight(float blur, float pane) {
    vec3 ray = normalize(coachSample);
    float glint = clamp(dot(ray,coachSun),0.,1.);
    // Place the horizon at eye level, with cooler sky at the top of
    // each window. The reflection travels with the sliding door glass.
    ray.y = mix(ray.y,ray.y*.14+.077+.15*(coachHeight-2.48),pane);
    vec3 image = textureLod(coachCity,equirectUv(normalize(ray)),blur).rgb;
    return (image*vec3(.74,.89,1.) + vec3(1.,.89,.68)*pow(glint,62.)) *
           (1. - .94*coachNight*coachNight);
  }
`
const paint = `
  float kind = coachKind;
  if(kind == 1. || kind == 2.) {
    float edge = coachEdge;
    if(kind == 1.) outgoingLight *= gl_FrontFacing ? texture2D(coachWrap,vUv).rgb : vec3(.075,.108,.18);
    outgoingLight += finishLight(2.4,0.) * (.08+.29*edge*edge) * vec3(.54,.84,1.);
  } else if(kind == 3.) {
    // The roof screens direct sun. Keep the aisle brighter than the
    // strips under the seats, opening up the shade at the two doorways.
    outgoingLight *= .55;
    outgoingLight += diffuseColor.rgb * vec3(.86,.79,.68) * (.28+.72*coachNight);
    if (coachSample.y < .72) {
      float door = 1.-smoothstep(.6,1.45,abs(abs(coachSample.x)-4.79));
      float edge = smoothstep(.3,1.73,abs(coachSample.z));
      outgoingLight *= .98 - edge*(.72-.86*door);
    }
  } else if(kind == 4.) {
    outgoingLight = diffuseColor.rgb * 2.;
  }
`
const glass = `
  float edge = coachEdge;
  float cab = step(4.5,coachKind);
  float daylight = 1.-coachNight;
  outgoingLight = vec3(.012,.044,.085)*daylight + vec3(.046,.039,.037)*coachNight;
  if (coachKind > 5.5) {
    vec4 signColor = texture2D(coachSign, coachSample.xy);
    outgoingLight = signColor.rgb;
    diffuseColor.a = gl_FrontFacing ? signColor.a : 0.;
  } else if (gl_FrontFacing) {
    vec3 reflected = finishLight(1.15,1.);
    outgoingLight += reflected * vec3(.57,.79,1.) * (.41+.47*edge) / (1.+reflected);
    diffuseColor.a = mix(glassTint,.62,cab)+.2*edge*edge;
  } else {
    diffuseColor.a = .5;
  }
`

function finish(material, uniforms, isGlass) {
  if (!isGlass) material.defines = { USE_UV: '', COACH_BODY: '' }
  material.customProgramCacheKey = () => isGlass ? 'compactGlass' : 'compactEnamel'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = varyings + 'attribute vec2 trim; uniform float opening;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex)
    shader.fragmentShader = varyings + 'uniform sampler2D coachWrap, coachSign; uniform float glassTint;\n' +
      shader.fragmentShader.replace('void main() {', reflection + '\nvoid main() {')
        .replace('#include <opaque_fragment>', (isGlass ? glass : paint) + '\n#include <opaque_fragment>')
  }
  return material
}

export async function reducedTrains(world) {
  const { scene } = await new GLTFLoader().loadAsync('/skyway-compact.glb')
  const geometry = coachGeometry(scene)
  const { windowLight, cityReflection } = world.scene.userData
  const wrap = waterfront(.5)
  wrap.anisotropy = 2
  const direction = new T.Vector3()
  const fleet = [], signs = new Map()
  function vehicle() {
    const model = new T.Group()
    model.name = 'Compact Skyway coach'
    const uniforms = {
      coachCity: { value: cityReflection },
      coachSign: { value: null },
      coachWrap: { value: wrap },
      coachNight: windowLight,
      coachSun: { value: direction },
      opening: { value: 0 },
      glassTint: { value: .3 },
    }
    const body = new T.Mesh(geometry.normal, finish(new T.MeshLambertMaterial({
      vertexColors: true, side: T.DoubleSide,
    }), uniforms, false))
    body.receiveShadow = true
    const panes = new T.Mesh(geometry.windows, finish(new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    }), uniforms, true))
    model.add(body, panes)
    model.userData.doors = (fraction, side) => { uniforms.opening.value = side * fraction }
    return {
      model,
      number(texture) {
        uniforms.coachSign.value = texture
      },
      finish(fans, occupied) {
        body.geometry = fans && occupied ? geometry.folded : geometry.normal
        uniforms.glassTint.value = fans ? .24 : occupied ? .39 : .55
      },
      release() {
        fleet.push(this)
      },
    }
  }
  const update = deployCoaches(world, (number) => {
    const coach = fleet.pop() ?? vehicle()
    if (!signs.has(number)) signs.set(number, cabTexture(number, .5))
    coach.number(signs.get(number))
    return coach
  }, true)
  return (camera) => {
    if (camera) direction.subVectors(world.sun.position, world.sun.target.position).normalize()
    update(camera)
  }
}
