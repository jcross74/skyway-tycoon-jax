// Run after pack-commuter-lods.mjs with the same meshoptimizer directory
// and dwebp on PATH. The four poses share the moving car's interior draw.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { readCommuter, commuterMesh } from '../src/commuter.js'

const require = createRequire(resolve(process.argv[2] ?? '.', 'package.json'))
const { MeshoptSimplifier } = await import(require.resolve('meshoptimizer'))
await MeshoptSimplifier.ready
const folder = new URL('../public/', import.meta.url)
const bytes = (name) => {
  const data = readFileSync(new URL(name, folder))
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
}
const cars = await new GLTFLoader().parseAsync(bytes('acosta-cars.glb'), '')
const scene = new T.Scene()

function atlas(path) {
  const data = execFileSync('dwebp', ['-quiet', fileURLToPath(path), '-pam', '-o', '-'], {
    maxBuffer: 16 * 1024 * 1024,
  })
  const start = data.indexOf('ENDHDR\n') + 7
  const header = data.toString('ascii', 0, start)
  const width = +header.match(/WIDTH (\d+)/)[1],
    height = +header.match(/HEIGHT (\d+)/)[1]
  const channels = +header.match(/DEPTH (\d+)/)[1]
  return (u, v) => {
    const x = Math.round(u * (width - 1)),
      y = Math.round((1 - v) * (height - 1))
    const pixel = start + (x + y * width) * channels
    return [...data.subarray(pixel, pixel + channels)]
  }
}

function pose(model, height, belt) {
  const actor = commuterMesh(model)
  const joint = (name) => new T.Vector3(...model.joints[name])
  // Lower the pelvis into the seat and keep the head clear of the roof.
  const center = joint('head')
  const shift = new T.Vector3(0, height - 0.36 - center.y, 0.03 - center.z)
  for (const bone of actor.skeleton.bones) bone.matrixWorld.makeTranslation(shift)
  for (const side of [-1, 1]) {
    const suffix = side === 1 ? '_l' : '_r'
    const arm = joint('upperarm' + suffix)
    const forearm = joint('lowerarm' + suffix)
    const hand = joint('hand' + suffix).lerp(joint('middle_01' + suffix), 0.65)
    const shoulder = arm.clone().add(shift)
    // Solve each elbow down and slightly out, holding the wheel at 9 and 3.
    const grip = new T.Vector3(side * 0.163, belt + 0.105, 0.487)
    const axis = grip.clone().sub(shoulder)
    const d = axis.length(),
      a = arm.distanceTo(forearm),
      b = forearm.distanceTo(hand)
    axis.normalize()
    const reach = (a * a + d * d - b * b) / (2 * d)
    const down = new T.Vector3(side * 0.28, -1, 0)
    down.addScaledVector(axis, -axis.dot(down)).normalize()
    const elbow = shoulder
      .clone()
      .addScaledVector(axis, reach)
      .addScaledVector(down, Math.sqrt(Math.max(0, a * a - reach * reach)))
    function point(bones, start, end, from, to) {
      const rotation = new T.Quaternion().setFromUnitVectors(
        end.clone().sub(start).normalize(),
        to.clone().sub(from).normalize(),
      )
      const offset = from.clone().sub(start.clone().applyQuaternion(rotation))
      for (const name of bones)
        actor.skeleton
          .getBoneByName(name + suffix)
          .matrixWorld.makeRotationFromQuaternion(rotation)
          .setPosition(offset)
    }
    point(['upperarm'], arm, forearm, shoulder, elbow)
    point(['lowerarm', 'hand', 'middle_01', 'middle_02'], forearm, hand, elbow, grip)
  }
  return actor
}

for (const [family, name] of Object.entries({
  Sedan: 'anna',
  Sport: 'rosita',
  Utility: 'chen',
  Pickup: 'kevin',
})) {
  const { height, belt } = cars.scene.getObjectByName(family + 'Paint').userData
  const model = readCommuter(bytes('commuters/' + name + '.bin'))
  const color = atlas(new URL('commuters/' + name + '.webp', folder))
  const actor = pose(model, height, belt)
  const { position, uv } = model.geometry.attributes
  const points = new Float32Array(position.count * 3),
    colors = [],
    faces = []
  for (let i = 0; i < position.count; i++) {
    const p = actor.getVertexPosition(i, new T.Vector3())
    points.set([p.z, p.y, -p.x], 3 * i)
    colors.push(color(uv.getX(i), uv.getY(i)))
  }
  const triangles = model.geometry.index.array
  // Exclude the skin under the sleeves before reducing the mesh. Otherwise
  // the two layers can intersect at the shoulder when the arms reach forward.
  const sleeve = model.joints.upperarm_l[0] + 0.106
  function underSleeve(i) {
    const x = Math.abs(position.getX(i))
    return (
      uv.getX(i) < 0.6 &&
      uv.getY(i) > 0.4 &&
      x > 0.117 &&
      x < sleeve &&
      position.getY(i) < model.joints.neck_01[1] + 0.016
    )
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const face = triangles.subarray(i, i + 3)
    if (face.every(underSleeve)) continue
    if (face.every((j) => points[3 * j + 1] < belt - 0.12 || colors[j][3] < 100)) continue
    faces.push(...face)
  }
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(faces),
    points,
    3,
    Float32Array.from(
      colors.flatMap((rgb) => rgb.slice(0, 3)),
      (v) => v / 255,
    ),
    3,
    [0.055, 0.055, 0.055],
    null,
    Math.min(faces.length, 1350 * 3),
    0.04,
    ['Prune', 'RegularizeLight'],
  )
  const vertices = [...new Set(indices)]
  const remap = new Map(vertices.map((id, i) => [id, i]))
  const g = new T.BufferGeometry()
  const pos = vertices.flatMap((j) => [...points.subarray(j * 3, j * 3 + 3)])
  const rgb = vertices.flatMap((j) => {
    const [r, g, b] = colors[j]
    return new T.Color()
      .setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace)
      .toArray()
      .map((v) => Math.round(v * 255))
  })
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Uint8BufferAttribute(rgb, 3, true))
  g.setIndex(Array.from(indices, (id) => remap.get(id)))
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true }))
  mesh.name = family + 'Driver'
  mesh.userData.commuter = model.name
  scene.add(mesh)
  g.computeBoundingBox()
  console.log(mesh.name, vertices.length, indices.length / 3, g.boundingBox)
}

// GLTFExporter uses the browser FileReader to assemble its binary chunks.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const glb = await new GLTFExporter().parseAsync(scene, { binary: true })
writeFileSync(new URL('acosta-drivers.glb', folder), Buffer.from(glb))
