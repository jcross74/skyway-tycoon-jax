import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// One indexed mesh per fixture, including its light sources. Local +X follows
// the traffic lane, and -Z looks from the curb into the street.
function fixture() {
  const parts = []
  function part(geometry, paint, glow = 0) {
    geometry.deleteAttribute('uv')
    const tint = new T.Color(paint)
    const count = geometry.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; ++i) tint.toArray(colors, i * 3)
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    geometry.setAttribute('lit', new T.BufferAttribute(new Float32Array(count).fill(glow), 1))
    parts.push(geometry)
  }
  function box(x, y, z, w, h, d, paint, glow, tilt = 0) {
    part(new T.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), paint, glow)
  }
  function pipe(a, b, r, paint, top = r, glow = 0, n = 8) {
    const dir = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
    const cylinder = new T.CylinderGeometry(top, r, dir.length(), n)
    cylinder.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
    part(cylinder.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), paint, glow)
  }
  function turned(profile, paint, sides = 12) {
    const shape = profile.map(([y, radius]) => new T.Vector2(radius, y))
    part(new T.LatheGeometry(shape, sides), paint)
  }
  return { box, pipe, turned, finish: () => mergeGeometries(parts) }
}

const black = 0x202523,
  iron = 0x384041,
  trim = 0x7b8180,
  metal = 0x939b9d

function pole(signal) {
  const { box, pipe, turned, finish } = fixture()
  box(0, 0.045, 0, 0.68, 0.12, 0.68, 0x968d7c)
  turned(
    [
      [0.08, 0.32],
      [0.18, 0.32],
      [0.22, 0.25],
      [0.72, 0.23],
      [0.81, 0.23],
      [0.89, 0.16],
      [0.95, 0.15],
    ],
    iron,
  )
  pipe([0, 0.89, 0], [0, 7.29, 0], 0.151, signal ? iron : metal, 0.091)
  for (const y of [0.87, 1.15, 6.82, 7.12]) {
    const r = y > 2 ? 0.113 : 0.163
    pipe([0, y, 0], [0, y + 0.075, 0], r, trim)
  }
  if (signal) {
    pipe([0, 6.97, 0], [0, 7.23, -6.9], 0.125, iron, 0.073)
    pipe([0, 6.42, 0], [0, 7.04, -2.4], 0.048, iron)
    box(0, 1.22, -0.189, 0.23, 0.42, 0.16, black)
    box(0, 1.25, -0.272, 0.16, 0.26, 0.014, 0xf2ede2)
    for (const offset of [2.35, 6.25]) {
      const z = -offset
      pipe([0, 6.75, z], [0, 7.27, z], 0.045, trim)
      box(0, 6.14, z, 0.18, 1.42, 0.625, black)
      box(-0.105, 6.14, z, 0.065, 1.33, 0.523, 0xb48527)
      box(-0.154, 6.14, z, 0.15, 1.26, 0.451, 0x242621)
      for (let i = -1; i <= 1; ++i) {
        const y = 6.14 + i * 0.4
        box(-0.33, y + 0.157, z, 0.26, 0.038, 0.354, 0x151919)
        pipe(
          [-0.2, y, z],
          [-0.245, y, z],
          0.153,
          [0x33ffab, 0x56391c, 0x551b19][i + 1],
          0.153,
          i === -1 ? -1 : 0,
          12,
        )
      }
    }
  } else {
    // Tapered gooseneck and a shielded, warm-white LED head.
    pipe([0, 6.87, 0], [0, 7.49, -0.54], 0.077, metal)
    pipe([0, 7.47, -0.48], [0, 7.86, -1.41], 0.073, metal, 0.058)
    pipe([0, 7.85, -1.36], [0, 7.98, -2.7], 0.058, metal, 0.047)
    box(0, 8, -2.98, 0.46, 0.14, 1.08, iron)
    box(0, 8.09, -2.93, 0.34, 0.07, 0.82, metal)
    box(0, 7.914, -3.03, 0.394, 0.042, 0.83, 0xffe6bd, 1)
  }
  return finish()
}

function hydrant() {
  const { pipe, turned, finish } = fixture()
  const enamel = 0xdb8a1b
  turned(
    [
      [0, 0.25],
      [0.09, 0.25],
      [0.13, 0.179],
      [0.6, 0.173],
      [0.63, 0.212],
      [0.68, 0.212],
      [0.69, 0.18],
      [0.78, 0.141],
      [0.82, 0.078],
      [0.83, 0],
    ],
    enamel,
  )
  pipe([0, 0.8, 0], [0, 0.91, 0], 0.062, iron, 0.057, 0, 5)
  for (const angle of [0, Math.PI / 2, -Math.PI / 2]) {
    const d = (t) => [Math.sin(angle) * t, 0.43, -Math.cos(angle) * t]
    pipe(d(0.12), d(0.23), 0.129, enamel, 0.106)
    pipe(d(0.23), d(0.31), 0.112, 0x8d3519, 0.102)
    pipe(d(0.31), d(0.35), 0.049, iron, 0.044, 0, 5)
  }
  return finish()
}

function bench() {
  const { box, pipe, finish } = fixture()
  for (const x of [-0.74, 0.74]) {
    box(x, 0.038, 0, 0.132, 0.076, 0.615, iron)
    box(x, 0.24, 0, 0.075, 0.43, 0.078, iron)
    box(x, 0.402, 0, 0.083, 0.081, 0.637, iron)
    pipe([x, 0.36, 0.226], [x, 0.97, 0.352], 0.041, iron)
    pipe([x, 0.44, -0.235], [x, 0.696, -0.235], 0.028, iron)
    pipe([x, 0.69, -0.235], [x, 0.69, 0.3], 0.035, iron)
  }
  for (let i = 0; i < 5; i++) {
    const wood = [0x9d6135, 0xb97647, 0x965634, 0xb36d41, 0x92502c][i]
    box(0, 0.468, -0.229 + i * 0.113, 2.14, 0.058, 0.098, wood)
    if (i < 4) box(0, 0.568 + i * 0.113, 0.214 + i * 0.023, 2.14, 0.096, 0.052, wood, 0, 0.2)
  }
  return finish()
}

function grate() {
  const { box, pipe, turned, finish } = fixture()
  // A recessed dark well, iron collar and radial bars. The open center
  // leaves room for the flared palm roots to meet the soil.
  pipe([0, 0, 0], [0, 0.017, 0], 1.05, 0x271f18, 1.05, 0, 28)
  for (const radius of [0.47, 0.72, 1.04])
    turned(
      [
        [0.015, radius - 0.042],
        [0.038, radius - 0.042],
        [0.047, radius],
        [0.015, radius],
      ],
      iron,
      28,
    )
  for (let i = 0; i < 28; i++) {
    const a = (i * Math.PI) / 14
    const p = (r) => [r * Math.sin(a), 0.034, r * Math.cos(a)]
    pipe(p(0.46), p(1.029), 0.019, iron, 0.03, 0, 4)
  }
  return finish()
}

export function fixtureMaterial(night, compact = false) {
  const material = compact
    ? new T.MeshLambertMaterial({ vertexColors: true })
    : new T.MeshPhongMaterial({ vertexColors: true, shininess: 26, specular: 0x2a2b29 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = night
    shader.vertexShader =
      'attribute float lit; varying float lamp;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlamp = lit;')
    shader.fragmentShader =
      'uniform float dusk; varying float lamp;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * (max(0.,lamp) * dusk * 4.5 + max(0.,-lamp) * 1.85);
      `,
      )
  }
  return material
}

export function fixtures(night) {
  return { material: fixtureMaterial(night), lamp: pole(false), signal: pole(true), hydrant: hydrant(), bench: bench(), grate: grate() }
}
