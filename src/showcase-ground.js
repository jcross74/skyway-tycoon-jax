import { DataTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { roadWidths } from './road-widths.js'

// Keep the shoreline cutout, surveyed blocks and tree positions intact.
// Draw aprons and paths on the same canvas the planting pass sampled.
function entrances(land, buildings, roads) {
  const canvas = land.material.map.image
  const ctx = canvas.getContext('2d')
  const cells = new Map()
  const key = (x, z) => Math.floor(x / 80) * 2000 + Math.floor(z / 80)
  for (const [kind, elevated, line] of roads) {
    if (elevated || kind === 'trunk' || kind === 'motorway' || kind === 'rail') continue
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i]
      const dx = u - x,
        dz = v - z,
        len = Math.hypot(dx, dz)
      if (!len) continue
      const steps = Math.ceil(len / 64)
      const edge = { x, z, dx, dz, lengthSq: len * len, border: roadWidths[kind] / 2 + 3 }
      for (let j = 0; j <= steps; j++) {
        const k = key(x + (dx * j) / steps, z + (dz * j) / steps)
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(edge)
      }
    }
  }

  // Walk from a street-facing wall midpoint to its nearest sidewalk.
  function access(ring) {
    let distance = 37,
      best
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = ring[i],
        [c, d] = ring[(i + 1) % ring.length]
      if (Math.hypot(a - c, b - d) < 6) continue
      const x = (a + c) / 2,
        z = (b + d) / 2
      const cell = key(x, z)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const edges = cells.get(cell + j * 2000 + k)
          if (!edges) continue
          for (const e of edges) {
            const t = Math.min(1, Math.max(0, ((x - e.x) * e.dx + (z - e.z) * e.dz) / e.lengthSq))
            const dx = e.x + t * e.dx - x,
              dz = e.z + t * e.dz - z
            const len = Math.hypot(dx, dz)
            if (len - e.border >= distance || len <= e.border + 2) continue
            distance = len - e.border
            best = [x, z, x + (dx * distance) / len, z + (dz * distance) / len]
          }
        }
    }
    if (best) {
      ctx.beginPath()
      ctx.moveTo(best[0], best[1])
      ctx.lineTo(best[2], best[3])
      ctx.lineWidth = 3.5
      ctx.strokeStyle = '#aaa79c'
      ctx.stroke()
    }
  }

  const { width, height } = land.geometry.parameters
  ctx.save()
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  ctx.translate(width / 2 - land.position.x, height / 2 - land.position.z)
  ctx.globalCompositeOperation = 'source-atop'
  ctx.lineJoin = 'round'
  for (const [, ring] of buildings) {
    if (ring.length < 3) continue
    const [x, z] = ring[0]
    if (Math.abs(x + 280) > 1270 || Math.abs(z - 300) > 1170) continue
    let area = 0
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = ring[i],
        [c, d] = ring[(i + 1) % ring.length]
      area += a * d - b * c
    }
    area = Math.abs(area) * 0.5
    if (area < 65) continue
    if (area > 280) access(ring)
    ctx.beginPath()
    ctx.moveTo(x, z)
    for (let i = 1; i < ring.length; i++) ctx.lineTo(...ring[i])
    ctx.closePath()
    ctx.lineWidth = area > 1150 ? 13 : area > 280 ? 7 : 3
    ctx.fillStyle = ctx.strokeStyle = ['#9e9b91', '#ada89e', '#9d9487'][Math.floor(area) % 3]
    ctx.fill()
    ctx.stroke()
    for (const w of [7, 4, 2]) {
      ctx.lineWidth = w
      ctx.strokeStyle = 'rgba(24,24,29,.20)'
      ctx.stroke()
    }
  }
  ctx.restore()
  land.material.map.needsUpdate = true
}

// R and G hold independent, seamless value noise at two wavelengths.
// B is fine aggregate. Its mipmaps average to neutral at a distance.
function weather() {
  const n = 256,
    values = new Uint8Array(n * n * 4)
  let seed = 217
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24
  const lerp = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t)
  for (const [channel, size] of [
    [0, 8],
    [1, 64],
  ]) {
    const samples = Uint8Array.from({ length: size * size }, next)
    const get = (i, j) => samples[(j % size) * size + (i % size)]
    for (let i = 0; i < n * n; i++) {
      const x = ((i % n) * size) / n,
        y = (Math.floor(i / n) * size) / n
      const u = Math.floor(x),
        v = Math.floor(y)
      values[i * 4 + channel] = lerp(
        lerp(get(u, v), get(u + 1, v), x - u),
        lerp(get(u, v + 1), get(u + 1, v + 1), x - u),
        y - v,
      )
    }
  }
  for (let i = 0; i < n * n; i++) {
    values[i * 4 + 2] = next()
    values[i * 4 + 3] = 255
  }
  const tile = new DataTexture(values, n, n)
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.magFilter = LinearFilter
  tile.minFilter = LinearMipmapLinearFilter
  tile.generateMipmaps = tile.needsUpdate = true
  return tile
}

const surface = /* glsl */ `
  uniform sampler2D weatherMap;
  varying vec2 streetPoint;
  vec3 groundSample(vec2 p) {
    return texture2D(weatherMap, p).rgb - .5;
  }
  // Fade expansion joints instead of shimmering at grazing angles.
  float joint(vec2 p, float period, float gap) {
    vec2 px = max(vec2(.001),fwidth(p));
    vec2 d = abs(mod(p+.5*period,period)-.5*period);
    vec2 marks = clamp((.5*(px+gap)-d)/px,vec2(0.),min(vec2(1.),gap/px));
    marks *= 1. - smoothstep(vec2(.25),vec2(.75),px/period);
    return max(marks.x,marks.y);
  }
`

const landCover = /* glsl */ `
  vec3 lot = diffuseColor.rgb;
  vec3 climate = groundSample(streetPoint/387.);
  vec3 patchiness = groundSample(streetPoint.yx/53.7);
  vec3 grit = groundSample(streetPoint/10.3);
  float turf = smoothstep(.006,.038, lot.g-lot.r + .25*(lot.g-lot.b));
  float dryness = .55*climate.x+.39*climate.y+.32*patchiness.x+.23*patchiness.y+.16*grit.x;
  vec3 lawn = lot*vec3(.65,.89,.61) * (1. + .66*dryness + .48*grit.y + .94*grit.z);
  lawn += lot*vec3(.38,.15,.24)*smoothstep(-.17,.32,dryness);
  // Broad swaths follow the angle of the downtown blocks.
  float stripePos = dot(streetPoint,vec2(.963,.27))*.94;
  lawn *= 1. + .054*sin(stripePos)*(1.-smoothstep(.9,2.8,fwidth(stripePos)));
  float slab = joint(mat2(.963,.27,-.27,.963)*streetPoint,2.7,.047);
  vec3 paving = lot*(.94 + .15*patchiness.x + .1*patchiness.y + .14*grit.y + .45*grit.z - .34*slab);
  diffuseColor.rgb = max(vec3(0.),mix(paving,lawn,turf));
`

// Read the normal street pass's anti-aliased paint coverage, so pedestrian
// crossings, divided highways and rounded intersections stay in register.
const paving = /* glsl */ `
  vec3 original = paintStreet();
  vec3 large = groundSample(streetPoint/71.3);
  vec3 grain = groundSample(streetPoint.yx/9.8);
  float d = lane.x + road.w;
  float widthM = road.y;
  float edge = widthM - abs(lane.y);
  bool highway = road.z == 1. || road.z == 2.;
  float joints = joint(vec2(d,edge),2.14,.054);
  float wear = .15*large.x + .22*large.y + .19*grain.x + .23*grain.y + .67*grain.z;
  if (pavement == 0.) {
    float curb = 1. - smoothstep(.16,.43,abs(edge));
    vec3 walk = vec3(.45,.43,.39) * (1.-joints*.41 + .69*wear + curb*.27);
    diffuseColor.rgb = walk;
  } else {
    float base = highway ? .159 : .2747;
    float coverage = clamp((original.r-base)/(1.-base),0.,1.);
    float amber = clamp((original.r-original.b-.29)*1.60,0.,1.);
    vec3 marking = mix(vec3(.83,.81,.73),vec3(.94,.54,.064),amber);
    float laneWidth = highway ? 2.*(widthM-1.)/(road.z==1.?4.:3.) : widthM;
    float offset = mod(lane.y+laneWidth*(highway && road.z==2.?.5:0.),laneWidth);
    float track = abs(abs(offset-laneWidth*.5)-.81);
    float rut = (1.-smoothstep(.03,.52,track))*(1.-smoothstep(.25,.94,fwidth(offset)));
    float gutter = 1.-smoothstep(.0,.31,edge);
    vec3 asphalt = vec3(.125,.14,.16) * (1. + wear - .132*rut - .33*gutter);
    diffuseColor.rgb = mix(asphalt,marking*(.89+.42*wear),coverage);
  }
`

function textureSurface(material, tile, road) {
  const original = material.onBeforeCompile
  // Direct material property lets the showcase dispose this shared map once.
  material.weatherMap = tile
  material.customProgramCacheKey = () => (road ? 'acosta-street' : 'acosta-bank')
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer)
    shader.uniforms.weatherMap = { value: tile }
    shader.vertexShader =
      'varying vec2 streetPoint;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        'streetPoint=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>',
      )
    shader.fragmentShader =
      surface +
      shader.fragmentShader.replace(
        road ? 'diffuseColor.rgb = paintStreet();' : '#include <map_fragment>',
        road ? paving : '#include <map_fragment>\n' + landCover,
      )
  }
}

export function finishGround(land, streetGroup, { geo, roads }) {
  entrances(land, geo.buildings, roads)
  const tile = weather()
  textureSurface(land.material, tile, false)
  // The road batches use Lambert shading. Account for diffuse skylight
  // under the overpasses where they receive no direct afternoon sun.
  if (streetGroup?.children.length) {
    const road = streetGroup.children[0].material
    road.emissive.setHex(0x202428)
    textureSurface(road, tile, true)
  }
}
