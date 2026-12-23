import {
  Color, Float32BufferAttribute, Group, InstancedBufferGeometry, InstancedInterleavedBuffer,
  InterleavedBufferAttribute, Mesh, MeshLambertMaterial, Sphere, Vector3,
} from 'three'

// Each instance draws a pair of strips. All the paving sits above all the
// sidewalks, so intersecting streets never wall each other off with a curb.
// The two heights are below the wheels and the existing bridge approaches.
const local = 0, trunk = 1, motorway = 2, rail = 3, bay = 4
const kinds = {trunk, motorway, rail}
const cap = 4
const cell = 2400
const stride = 12
const key = (x, z) => x * 100000 + z

// A common offset on both sides of a bend keeps the painted lane continuous.
// Use round caps for hairpins and spans too short to fit their miters.
function join(dx, dz, length, ex, ez, other, half) {
  const denominator = length * other + dx*ex + dz*ez
  if (denominator <= 0) return cap
  const slope = (dx*ez - dz*ex) / denominator
  return Math.abs(slope) > 1.6 || Math.abs(slope) * (half + 4.5) > .48 * Math.min(length, other) ? cap : slope
}

function junctions(roads, widths) {
  const nodes = new Map()
  for (const [type, bridge, points] of roads) {
    if (bridge || type === 'motorway' || type === 'rail') continue
    for (let i = 1; i < points.length; i++) {
      const [x,z] = points[i-1], [u,v] = points[i]
      if (x === u && z === v) continue
      for (const k of [key(x,z),key(u,v)]) {
        const node = nodes.get(k) || {arms:0, offset:0}
        node.arms++
        node.offset = Math.max(node.offset, widths[type]/2 + 2.5)
        nodes.set(k,node)
      }
    }
  }
  return nodes
}

// Keep the city survey in static buffers. Three culls each district by a
// sphere enclosing the true ends of every span, including long highway links
// whose midpoints are outside the camera. No path scans or uploads on pan.
export function roadBatches(roads, widths, boulevard) {
  const nodes = junctions(roads, widths)
  const batches = new Map()
  // Match the terrain's paint order at overpasses. Keep the survey intact
  // since traffic and the construction planner use its original ordering.
  const order = Object.keys(widths)
  const ordered = roads.slice().sort((a,b) => order.indexOf(a[0]) - order.indexOf(b[0]))
  for (const [type, bridge, points] of ordered) {
    const half = widths[type] / 2
    const kind = boulevard?.lines.has(points) ? bay : kinds[type] ?? local
    const crossing = !bridge && kind === local
    let phase = 0, start = cap
    for (let i=1; i<points.length; i++) {
      const [x,z] = points[i-1], [u,v] = points[i]
      const dx = u-x, dz = v-z, length = Math.hypot(dx,dz)
      if (!length) continue
      let end = cap
      if (i+1 < points.length) {
        const ex = points[i+1][0]-u, ez = points[i+1][1]-v
        end = join(dx,dz,length,ex,ez,Math.hypot(ex,ez),half)
      }
      const a = crossing && nodes.get(key(x,z)), b = crossing && nodes.get(key(u,v))
      const id = key(Math.floor((x+u)/(2*cell)), Math.floor((z+v)/(2*cell)))
      let group = batches.get(id)
      if (!group) {
        group = {data:[], left:Infinity, right:-Infinity, top:Infinity, bottom:-Infinity}
        batches.set(id,group)
      }
      group.left = Math.min(group.left, x, u)
      group.right = Math.max(group.right, x, u)
      group.top = Math.min(group.top, z, v)
      group.bottom = Math.max(group.bottom, z, v)
      group.data.push(x,z,dx/length,dz/length, length,half,kind,phase,
        start, end, a?.arms >= 3 ? a.offset : 0, b?.arms >= 3 ? b.offset : 0)
      phase += length
      start = end
    }
  }
  return batches.values()
}

const vertex = /* glsl */`
  attribute vec4 segment;
  attribute vec4 strip;
  attribute vec4 joins;
  varying vec2 lane;
  flat varying vec4 road;
  flat varying vec4 ends;
  flat varying float pavement;
`

const place = /* glsl */`
  road = strip;
  ends = joins;
  pavement = position.y;
  float radius = road.y + (1.-pavement) * (road.z == 1. || road.z == 2. ? 1.8 : 4.5);
  float bend = position.x == 0. ? ends.x : ends.y;
  float shift = bend == ${cap}. ? -radius : bend * position.z * radius;
  lane = vec2(position.x * road.x + shift*(1.-2.*position.x), position.z * radius);
  vec2 p = segment.xy + segment.zw*lane.x + vec2(-segment.w,segment.z)*lane.y;
  vec3 transformed = vec3(p.x, pavement == 0. ? .042 : .072 + .006*road.z, p.y);
`

const ink = hex => 'vec3(' + new Color(hex).toArray().map(n=>n.toFixed(4)).join(',') + ')'
const fragment = /* glsl */`
  varying vec2 lane;
  flat varying vec4 road;
  flat varying vec4 ends;
  flat varying float pavement;

  // Integrate a stripe across one pixel. Below street scale, the dash
  // pattern blends to its average coverage instead of crawling as we pan.
  float stripe(float distanceToLine, float width, float px) {
    return clamp((.5*(width+px)-abs(distanceToLine))/px, 0., min(1.,width/px));
  }
  float repeatLine(float d, float width, float period, float px) {
    float line = stripe(mod(d+period*.5,period)-period*.5,width,px);
    return mix(line, width/period, smoothstep(.32, .9, px/period));
  }
  vec3 paintStreet() {
    float lengthM = road.x, halfM = road.y, kind = road.z;
    float d = lane.x + road.w, side = abs(lane.y);
    float along = max(.001, fwidth(lane.x)), across = max(.001, fwidth(lane.y));
    bool highway = kind == 1. || kind == 2.;
    float apron = highway ? 1.8 : 4.5;
    float tip = max(ends.x == ${cap}. ? -lane.x : 0., ends.y == ${cap}. ? lane.x-lengthM : 0.);
    float radius = pavement == 0. ? halfM + apron : halfM;
    if (tip>0. && tip*tip + side*side > radius*radius) discard;
    vec3 white = ${ink(0xfff4dc)};
    vec3 yellow = ${ink(0xffc95c)};
    if (pavement == 0.) {
      float seam = repeatLine(d,.115,3.3,along);
      vec3 paving = mix(${ink(0xefd7b1)}, ${ink(0xc6a788)}, seam);
      if (kind == 3.) return ${ink(0xcbb99b)};
      float rim = tip > 0. ? length(vec2(side,tip)) : side;
      return mix(paving, white, stripe(rim-halfM,1.25,across));
    }
    if (kind == 3.) {
      float tie = repeatLine(d,1.1,3.8,along);
      vec3 ballast = mix(${ink(0x727d82)},${ink(0xb3a995)},tie);
      return mix(ballast, ${ink(0x4b5961)}, stripe(side-1.48,.38,across));
    }
    vec3 asphalt = highway ? ${ink(0x6f8993)} : ${ink(0x8fa4a7)};
    if (kind == 4. || tip > 0.) return asphalt;
    float startM = lane.x - ends.z, endM = lengthM-lane.x - ends.w;
    float approach = min(ends.z>0. ? startM : 1e5, ends.w>0. ? endM : 1e5);
    float paint = smoothstep(1.3, 1.3+along, approach);
    float edge = stripe(side-(halfM-.62),.34,across);
    if (highway) {
      float offset = (halfM-1.) * (kind == 1. ? .5 : 1./3.);
      float divider = stripe(side-offset,.55,across) * repeatLine(d,6.5,18.,along);
      float gold = kind == 1. ? stripe(lane.y,.8,across) : lane.y < 0. ? edge : 0.;
      return mix(mix(asphalt, white, max(divider,edge)), yellow, gold);
    }
    float center = stripe(lane.y,.48,across) * repeatLine(d,4.,8.,along);
    float walk = 0.;
    if (lengthM > max(ends.z,ends.w)*2.+8. && approach<2.+along) {
      walk = stripe(approach,2.65,along) * repeatLine(lane.y,.86,1.65,across)
        * (1.-smoothstep(.58,2.6,across)) * (1.-smoothstep(halfM-.65,halfM,side));
    }
    return mix(asphalt,white,max(walk,paint*max(center,edge)));
  }
`

export function addRoadMesh(scene, roads, widths, boulevard) {
  const group = new Group()
  group.name = 'Jacksonville streets'
  // Paint on top of the terrain after opaque objects. Test depth against
  // buildings and bridges, but don't let coplanar ramps fight for depth.
  group.renderOrder = 1
  const material = new MeshLambertMaterial({depthWrite:false})
  material.onBeforeCompile = shader => {
    shader.vertexShader = vertex + shader.vertexShader.replace('#include <begin_vertex>', place)
    shader.fragmentShader = fragment + shader.fragmentShader.replace(
      '#include <color_fragment>', 'diffuseColor.rgb = paintStreet();')
  }
  const positions = [0,1].map(y => new Float32BufferAttribute([0,y,-1, 0,y,1, 1,y,1, 1,y,-1],3))
  const normal = new Float32BufferAttribute([0,1,0, 0,1,0, 0,1,0, 0,1,0],3)
  const batches = Array.from(roadBatches(roads,widths,boulevard))
  for (const [index,{data,left,top,right,bottom}] of batches.entries()) {
    const spans = new InstancedInterleavedBuffer(new Float32Array(data),stride)
    for (const [layer,position] of positions.entries()) {
      const geometry = new InstancedBufferGeometry()
      geometry.setAttribute('position',position)
      geometry.setAttribute('normal',normal)
      geometry.setIndex([0,1,2,0,2,3])
      geometry.setAttribute('segment',new InterleavedBufferAttribute(spans,4,0))
      geometry.setAttribute('strip',new InterleavedBufferAttribute(spans,4,4))
      geometry.setAttribute('joins',new InterleavedBufferAttribute(spans,4,8))
      geometry.instanceCount = spans.count
      geometry.boundingSphere = new Sphere(new Vector3((left+right)/2,0,(top+bottom)/2),
        Math.hypot(right-left,bottom-top)/2 + 36)
      const mesh = new Mesh(geometry,material)
      // Keep intersections stable when rotating through a district boundary.
      mesh.renderOrder = layer * batches.length + index
      mesh.receiveShadow = true
      group.add(mesh)
    }
  }
  scene.add(group)
  return group
}
