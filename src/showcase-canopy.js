import * as T from 'three'
import { leafAtlas } from './showcase-leaves.js'
import { plantingBeds } from './showcase-beds.js'

const { sin, cos, PI } = Math
const V = (x, y, z) => new T.Vector3(x, y, z)
const radial = (angle, r, y) => V(sin(angle) * r, y, cos(angle) * r)

// A tree is a single indexed mesh, shared by trees with the same branching
// habit. All measurements are relative to a medium-sized street tree.
export function treeGeometry(palm, variant, near, { overhead = false } = {}) {
  let seed = 70439 + variant * 9817
  function random() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  const xyz = [],
    normals = [],
    tex = [],
    tint = [],
    indices = []
  function vertex(p, n, u, v, brightness) {
    xyz.push(p.x, p.y, p.z)
    normals.push(n.x, n.y, n.z)
    tex.push(u, 1 - v)
    tint.push(brightness, brightness, brightness)
    return xyz.length / 3 - 1
  }
  function panel(a, b, c, d) {
    indices.push(a, b, c, a, c, d)
  }
  // Use continuous rings so branches keep the same highlights through bends.
  function limb(points, radii, sides, shade) {
    const first = xyz.length / 3
    const axis = points.at(-1).clone().sub(points[0]).normalize()
    const right = V(1, 0, 0).cross(axis).normalize()
    for (const [i, p] of points.entries()) {
      const tangent = points[Math.min(i + 1, points.length - 1)]
        .clone()
        .sub(points[Math.max(i - 1, 0)])
        .normalize()
      const back = tangent.clone().cross(right).normalize()
      const side = back.clone().cross(tangent)
      for (let j = 0; j <= sides; j++) {
        const angle = (2 * PI * j) / sides
        const n = side.clone().multiplyScalar(cos(angle)).addScaledVector(back, sin(angle))
        const k = vertex(
          p.clone().addScaledVector(n, radii[i]),
          n,
          (palm ? 0.755 : 0.505) + (0.24 * j) / sides,
          0.99 - (0.48 * i) / (points.length - 1),
          shade * (i === 0 ? 0.62 : 1),
        )
        if (j && k >= first + sides + 1) panel(k - sides - 2, k - sides - 1, k, k - 1)
      }
    }
  }
  if (palm) {
    const h = [11, 8.8, 12.3][variant],
      lean = [0.85, -0.4, 1.68][variant]
    const stem = (t) => V(lean * (1 - (1 - t) ** 2), h * t, 0.16 * sin(PI * t))
    limb(
      (near ? [0, 0.022, 0.09, 0.38, 0.69, 0.92, 0.96, 1] : [0, 0.5, 1]).map(stem),
      near ? [0.43, 0.36, 0.28, 0.236, 0.2, 0.228, 0.31, 0.19] : [0.34, 0.22, 0.21],
      near ? 10 : 5,
      1,
    )
    const origin = stem(1)
    // The youngest leaves point up while older fronds hang below the crown.
    // Vary the arch, azimuth and twist to expose both surfaces of the leaf.
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4 + random() * 0.28
      const age = i / 23
      const size = (3.7 + random() * 0.92) * (variant === 1 ? 0.86 : 1.0)
      const drop = age ** 1.22 * 5.75 - 3.04 + random() * 0.34
      const reach = (0.37 + 0.64 * sin(0.24 + age * 2.82)) * size * (overhead ? 1.13 : 1)
      const roll = (random() - 0.5) * 0.9
      const wide = (0.97 + random() * 0.45) * (overhead ? 1.31 : 1)
      const shade = (1.1 + random() * 0.31) * (1 - 0.48 * age) * (overhead ? 1.25 : 1)
      if (!near && !overhead && i % 4 === 0) continue
      // Spend the same 54 strips on a full crown. Only the six longest
      // fronds need the extra bend at the side of the silhouette.
      const sections = near ? 7 : overhead && (i < 8 || i > 13) ? 2 : 3
      for (let j = 0; j <= sections; j++) {
        const f = j / sections
        const point = origin.clone().add(radial(a, reach * f, 0.14 + sin(f * PI) * 1.37 - f * drop))
        const bend = radial(a + PI / 2, cos(roll + f * 0.36), sin(roll + f * 0.36))
        const normal = radial(a, drop - PI * 1.37 * cos(f * PI), reach).normalize()
        for (let k = -1; k <= 1; k += near ? 1 : 2) {
          const leaf = point.clone().addScaledVector(bend, wide * k)
          leaf.y -= k * k * 0.3 * sin(f * PI)
          const n = normal
            .clone()
            .addScaledVector(bend, k * 0.41)
            .normalize()
          const id = vertex(leaf, n, 0.25 + k * 0.224, 0.976 - 0.458 * f, shade * (0.54 + 0.54 * f))
          if (j && k !== -1) {
            const w = near ? 3 : 2
            panel(id - w - 1, id - w, id, id - 1)
          }
        }
      }
    }
  } else {
    const spread = [1, 0.82, 1.09][variant],
      lift = [0, 1.8, -0.42][variant]
    const crotch = V(0.37, 3.08 + lift * 0.4, 0.18)
    limb(
      [
        V(0, -0.15, 0),
        V(0.05, 0.47, 0),
        V(0.21, 1.9, 0.13),
        crotch,
        V(-0.2, 5.25, 0.59),
        V(0.55, 8.1 + lift, -0.12),
      ],
      [0.73, 0.51, 0.43, 0.46, 0.3, 0.09],
      near ? 10 : 5,
      0.91,
    )
    function tuft(p, angle, width, height, light, tile, drape = false) {
      // A rounded spray of twigs at the actual end of a branch. Vertex
      // normals face out of the crown rather than along the polygon normal.
      const along = radial(angle, 1, 0)
      const across = radial(angle + PI / 2, 1, 0)
      const root = p.clone().addScaledVector(along, -width * 0.17)
      const steps = near ? 2 : 1
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        for (let j = 0; j <= steps; j++) {
          const x = (2 * j) / steps - 1
          const pos = root
            .clone()
            .addScaledVector(across, x * width * 0.56)
            .addScaledVector(along, width * (0.42 * t + 0.19 * sin(PI * t) - 0.09 * x * x))
          pos.y += height * (t - 0.18 - 0.095 * x * x)
          const n = along
            .clone()
            .multiplyScalar(1.21 - t * 0.6)
            .addScaledVector(across, x * 0.87)
          n.y = t * 1.5 - 0.23
          // From above, vertical leaf sprays turn edge-on and expose the
          // branch tips. Lay the inner sprays over the canopy instead.
          if (drape) {
            pos.addScaledVector(along, width * (0.76 * t - 0.17))
            pos.y = p.y + height * (0.16 + 0.54 * t)
            n.y = 1.5
          }
          const id = vertex(
            pos,
            n.normalize(),
            tile * 0.5 + 0.004 + (0.492 * j) / steps,
            0.494 - 0.489 * t,
            light * (0.53 + 0.62 * t) * (overhead ? 1.18 : 1),
          )
          if (i && j) panel(id - steps - 2, id - steps - 1, id, id - 1)
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996 + random() * 0.36
      const top = i >= 8
      const len = (top ? 0.65 + random() * 1.8 : 3.5 + random() * 1.94) * spread
      const rise = (top ? 8.25 : 5) + random() * 2.27 + lift
      const joint = top ? V(-0.2, 5.25, 0.59) : crotch
      const mid = radial(a - 0.18, len * 0.46, top ? 6.1 + lift * 0.5 : 4.14 + random() * 0.65 + lift * 0.41)
      const end = radial(a, len, rise)
      const turn = radial(a + 0.09, len * 0.83, rise - 0.95)
      if (near) limb([joint, mid, turn, end], [top ? 0.138 : 0.236, 0.158, 0.093, 0.034], 5, 0.86)
      else if (!top) limb([joint, end], [0.19, 0.045], 3, 0.77)
      for (let k = 0; k < 4; k++) {
        const angle = a + 1.57 * k + random() * 0.53
        const size = 3.35 + random() * 1.51
        const branch = end.clone().add(radial(angle, 0.76 + random() * 0.62, random() * 1.17 - 0.65))
        const shade = (top ? 0.96 : 0.78) + random() * 0.25
        const tile = random() < 0.5 ? 0 : 1
        if (near) {
          if (k % 2 === 0) limb([turn, branch], [0.073, 0.021], 3, 0.87)
          tuft(branch, angle, size, size * 0.84, shade, tile)
          tuft(branch, angle + 1.48, size * 0.82, size * 0.72, shade * 0.84, 1 - tile)
        } else if (k !== 3) {
          if (overhead && k === 1 && !top) {
            branch.x *= 0.56
            branch.z *= 0.56
            branch.y += 0.6
          }
          tuft(branch, angle, size * (overhead ? 1.46 : 1.31), size * (overhead ? 1.16 : 0.99),
            shade, tile, overhead && k !== 0)
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setIndex(indices)
  for (const [key, array, width] of [
    ['position', xyz, 3],
    ['normal', normals, 3],
    ['uv', tex, 2],
    ['color', tint, 3],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(array, width))
  g.computeBoundingSphere()
  return g
}

// Ground contact survives even when a tree is beyond the rolling shadow map.
// Paint only into the existing opaque terrain so the river cutout stays intact.
export function treeShade(ctx, sites) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'),
    gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [t, a] of [
    [0, 0.83],
    [0.12, 0.51],
    [0.37, 0.31],
    [0.78, 0.13],
    [1, 0],
  ])
    gradient.addColorStop(t, 'rgba(21,27,15,' + a + ')')
  g.fillStyle = gradient
  g.fillRect(0, 0, 64, 64)
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  for (const { x, z, r, palm } of sites) {
    const width = palm ? 2.7 : r * 1.44
    ctx.drawImage(c, x - width, z - width, width * 2, width * 2)
  }
  ctx.restore()
}

export function canopy(scene, sites, random, low) {
  const clock = { value: 0 }
  const dress = plantingBeds(scene, sites, low)
  const material = new T.MeshLambertMaterial({
    map: leafAtlas(low),
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.3,
  })
  // Smooth normals follow the outside of the crown. Flipping them as a
  // leaf turns would flash a near-black face in the river reflection.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = clock
    shader.vertexShader =
      'uniform float breeze;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float flexible = (uv.y > .5 || uv.x < .5) ? fract(uv.y * 2.) : 0.;
      float phase = dot(instanceMatrix[3].xz, vec2(.37,.19)) + position.y*.5;
      transformed.xz += flexible * vec2(.091*sin(phase + breeze*1.3), .05*cos(phase + breeze*.81));
    `,
      )
    // A leaf transmits some light from the sky even in the shade of
    // another branch. Lambert's direct pass alone loses those details.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <opaque_fragment>',
        `
      float leafy = (vMapUv.y > .5 || vMapUv.x < .5) ? 1.0 : 0.0;
      float sky = clamp(inverseTransformDirection(normal,viewMatrix).y*.40+.65,.25,1.);
      outgoingLight += diffuseColor.rgb * mix(vec3(.29,.31,.39),vec3(.58,.78,.87),leafy)*sky;
      #include <opaque_fragment>
    `,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `,
      )
  }
  const families = []
  const count = low ? 2 : 3
  for (const palm of [false, true])
    for (let v = 0; v < count; v++) {
      const specimens = sites.filter((s) => s.palm === palm && s.variant % count === v)
      if (!specimens.length) continue
      const pair = [true, false].map((near) => {
        const mesh = new T.InstancedMesh(treeGeometry(palm, v, near), material, specimens.length)
        mesh.name = (palm ? 'River palms' : 'Live oaks') + (near ? ' · branches' : ' · distant')
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.setColorAt(0, new T.Color())
        mesh.instanceColor.setUsage(T.DynamicDrawUsage)
        mesh.receiveShadow = true
        mesh.castShadow = near || !low
        mesh.frustumCulled = false
        scene.add(mesh)
        return mesh
      })
      const trees = specimens.map(({ x, z, r }) => {
        const scale = r / 6
        const matrix = new T.Matrix4().makeRotationY(random() * 2 * PI)
        matrix.scale(V(scale, scale * (0.88 + random() * 0.22), scale)).setPosition(x, 0, z)
        const color = new T.Color().setHSL(
          (palm ? 0.235 : 0.244) + random() * 0.067,
          0.19 + random() * 0.14,
          0.62 + random() * 0.26,
        )
        return { x, z, color, matrix, range: (low ? 143 : 238) + random() * 43 }
      })
      families.push({ trees, pair })
    }
  let lastX = Infinity,
    lastZ = Infinity
  return (time, { position: { x, z } }) => {
    clock.value = time
    if ((x - lastX) ** 2 + (z - lastZ) ** 2 < 36) return
    lastX = x
    lastZ = z
    dress(x, z)
    for (const { trees, pair } of families) {
      for (const mesh of pair) mesh.count = 0
      for (const tree of trees) {
        const d = (tree.x - x) ** 2 + (tree.z - z) ** 2
        if (d > (low ? 1150 : 1750) ** 2) continue
        const mesh = pair[d < tree.range ** 2 ? 0 : 1]
        mesh.setMatrixAt(mesh.count, tree.matrix)
        mesh.setColorAt(mesh.count++, tree.color)
      }
      for (const mesh of pair) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    }
  }
}
