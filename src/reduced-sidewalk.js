import * as T from 'three'
import { reducedFixtures } from './reduced-fixtures.js'
import { fixtureMaterial } from './hd-street-props.js'

// A fixed scratch buffer for the nearest block. A single indexed draw keeps
// the cost independent of the number of different fixtures on the sidewalk.
const vertexLimit = 9600, triangleLimit = 5200, stride = 10
const maxItems = 48

function upload(buffer, count) {
  buffer.clearUpdateRanges()
  buffer.addUpdateRange(0, count)
  buffer.needsUpdate = true
}

// One draw for contact shade, light on the asphalt and the small glow at
// the lamp head. Premultiplied alpha lets light add to the road colour.
const footprints = {
  garden: [4.6, 1.96], tree: [2.2, 2.2], bench: [1.65, 0.84],
  hydrant: [0.78, 0.78], lamp: [0.99, 0.99], signal: [0.99, 0.99],
}
function pavingLight(dusk) {
  const material = new T.ShaderMaterial({
    uniforms: { dusk },
    depthWrite: false,
    transparent: true,
    premultipliedAlpha: true,
    vertexShader: `
      attribute float kind;
      varying float effect;
      varying vec2 offset;
      void main() {
        effect = kind;
        // The paving plane lies flat. Restore its upward UV direction in
        // camera space so the halo stays front-facing with backface culling.
        offset = vec2(position.x, -position.z);
        vec4 eye = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        if(kind > 1.5) {
          eye = modelViewMatrix * instanceMatrix[3];
          eye.xyz += vec3(offset * 1.18, .21);
        }
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float dusk;
      varying float effect;
      varying vec2 offset;
      void main() {
        float d = max(0., 1. - length(offset));
        if(effect < .5) {
          gl_FragColor = vec4(0., 0., 0., .39*d*d);
        } else {
          float spill = .20 * d*d*(3.-2.*d);
          float halo = .27 * d*d*d + .8 * smoothstep(.76, 1., d);
          gl_FragColor = vec4(vec3(1., .78, .5) * dusk * (effect > 1.5 ? halo : spill), 0.);
        }
      }`,
  })
  const plane = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const kind = new T.InstancedBufferAttribute(new Float32Array(3 * maxItems), 1)
  plane.setAttribute('kind', kind.setUsage(T.DynamicDrawUsage))
  const mesh = new T.InstancedMesh(plane, material, 3 * maxItems)
  mesh.name = 'Curb shade and light'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.count = 0
  return mesh
}

export function reducedSidewalk(world) {
  const { scene } = world
  const models = reducedFixtures()
  models.tree = models.grate
  const guaranteedFit = Math.min(maxItems, ...Object.values(models).map(model => Math.floor(
    Math.min(vertexLimit / model.attributes.position.count, triangleLimit * 3 / model.index.count),
  )))
  const dusk = scene.userData.windowLight ?? { value: 0 }
  const group = new T.Group()
  group.name = 'Reduced sidewalk'
  group.visible = false
  scene.add(group)

  const data = new T.InterleavedBuffer(new Float32Array(vertexLimit * stride), stride)
  const indices = new T.BufferAttribute(new Uint16Array(triangleLimit * 3), 1)
  const geometry = new T.BufferGeometry()
  data.setUsage(T.DynamicDrawUsage)
  geometry.setIndex(indices.setUsage(T.DynamicDrawUsage))
  for (const [name, offset] of [['position', 0], ['normal', 3], ['color', 6], ['lit', 9]])
    geometry.setAttribute(name, new T.InterleavedBufferAttribute(data, name === 'lit' ? 1 : 3, offset))
  const mesh = new T.Mesh(geometry, fixtureMaterial(dusk, true))
  mesh.name = 'Curb fixtures and planting'
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  const pools = pavingLight(dusk)
  group.add(mesh, pools)
  const transform = new T.Matrix4(), size = new T.Vector3()
  const kindBuffer = pools.geometry.attributes.kind
  const lamps = []
  let shadeCount = 0
  function ellipse(kind, x, y, z, yaw, width, depth) {
    transform.makeRotationY(yaw).scale(size.set(width, 1, depth)).setPosition(x, y, z)
    kindBuffer.setX(pools.count, kind)
    pools.setMatrixAt(pools.count++, transform)
  }
  const bulbs = world.lights?.geometry
  const venues = scene.userData.lamps?.findLastIndex(([, y, , tint]) => y !== 4.5 || tint !== 0xffc775)
  let mapRange
  function enable(active) {
    if (group.visible === active) return
    group.visible = active
    // The street points are appended after all venue lights. Keep those
    // landmarks lit, and return the original range before HD takes over.
    if (bulbs && venues != null) {
      if (active) {
        mapRange = { ...bulbs.drawRange }
        bulbs.setDrawRange(0, venues + 1)
      } else bulbs.setDrawRange(mapRange.start, mapRange.count)
    }
  }

  let vertices, count
  function append({ site, seed }) {
    const { x, z, kind, yaw } = site
    const garden = kind === 'garden'
    const model = models[kind]
    const { position, normal, color, lit } = model.attributes
    const index = model.index
    const turn = garden ? yaw + (seed % 2) * Math.PI : yaw
    const c = Math.cos(turn), s = Math.sin(turn)
    const base = garden ? 0 : kind === 'tree' ? 0.049 : 0.042
    const height = garden ? 0.72 + (seed % 32) * 0.022 : 1
    const width = garden ? 0.93 : 1
    const a = data.array
    for (let i = 0; i < position.count; i++) {
      const j = (vertices + i) * stride
      const px = position.getX(i) * width, pz = position.getZ(i)
      const nx = normal.getX(i) / width, nz = normal.getZ(i)
      a[j] = x + c * px + s * pz
      a[j + 1] = base + height * position.getY(i)
      a[j + 2] = z - s * px + c * pz
      a[j + 3] = c * nx + s * nz
      a[j + 4] = normal.getY(i) / height
      a[j + 5] = c * nz - s * nx
      a[j + 6] = color.getX(i)
      a[j + 7] = color.getY(i)
      a[j + 8] = color.getZ(i)
      a[j + 9] = lit.getX(i)
    }
    for (let i = 0; i < index.count; i++) indices.array[count++] = vertices + index.array[i]
    vertices += position.count
    ellipse(0, x, garden ? 0.027 : 0.064, z, yaw, ...footprints[kind])
    if (kind === 'lamp') lamps.push(site)
  }

  const previous = new Set()
  const selected = []
  return {
    light() {
      pools.count = shadeCount + (dusk.value > 0.015 ? lamps.length * 2 : 0)
    },
    update(items) {
      if (!items?.length) {
        enable(false)
        return
      }
      enable(true)
      // Only crowded blocks need distance ranking. The camera can pass
      // a row of lamps without changing which sites are in view.
      if (items.length === previous.size && items.every(p => previous.has(p.site))) return
      selected.length = 0
      for (const item of items) selected.push(item)
      if (items.length > guaranteedFit) selected.sort((a, b) => a.distance - b.distance)
      let used = 0, remainingVertices = vertexLimit, remainingIndices = indices.count
      for (const item of selected) {
        const model = models[item.site.kind]
        if (model.attributes.position.count > remainingVertices || model.index.count > remainingIndices) continue
        selected[used++] = item
        remainingVertices -= model.attributes.position.count
        remainingIndices -= model.index.count
        if (used === maxItems) break
      }
      selected.length = used
      // A change in distance order alone doesn't need a new GPU upload.
      if (selected.length === previous.size && selected.every(p => previous.has(p.site))) return
      previous.clear()
      vertices = count = pools.count = lamps.length = 0
      for (const item of selected) {
        previous.add(item.site)
        append(item)
      }
      geometry.setDrawRange(0, count)
      upload(data, vertices * stride)
      upload(indices, count)
      shadeCount = pools.count
      for (const { x, z, yaw } of lamps) {
        const headX = x - 3 * Math.sin(yaw), headZ = z - 3 * Math.cos(yaw)
        ellipse(1, headX, 0.109, headZ, yaw, 8.4, 6.3)
        ellipse(2, headX, 8, headZ, yaw, 1, 1)
      }
      upload(kindBuffer, pools.count)
      upload(pools.instanceMatrix, pools.count * 16)
    },
  }
}
