// Run with Node before export.py. Bake the same sidewalk gait as the game,
// keeping the original face winding and Blender's Y-up UV coordinates.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Vector3 } from 'three'
import { commuterMesh, readCommuter } from '../../../src/commuter.js'

const source = new URL('../../../public/commuters/', import.meta.url)
const output = new URL('./Export/', import.meta.url)
mkdirSync(output, { recursive: true })

// The middle pair have stopped to chat. Stagger the strides of passers-by.
const sidewalk = [
  // name, east, facing, phase, stride
  ['rosita', 5, 1, 0.06, 0.97],
  ['chen', 15, -1, 0.65, 0.88],
  ['nina', 24, -1, 0.37, 0.93],
  ['kevin', 30, 1, 0, 0],
  ['katherine', 32, -1, 0, 0],
  ['david', 42, 1, 0.52, 1],
  ['serena', 54, -1, 0.16, 0.89],
]

const people = sidewalk.map(([name, east, facing, phase, stride], seed) => {
  const bytes = readFileSync(new URL(name + '.bin', source))
  const actor = commuterMesh(readCommuter(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)))
  actor.userData.pose({ station: false, slope: 0, stride, phase, seed, time: 1.7 })
  const { position, uv } = actor.geometry.attributes
  const p = new Vector3()
  const points = []
  const uvs = []
  let sole = Infinity
  for (let i = 0; i < position.count; i++) {
    actor.getVertexPosition(i, p)
    // Local +Z is forward, +X left, +Y up. Rotate both horizontal axes
    // for westbound actors so the geometry is never reflected.
    points.push([east + facing * p.z, -3.5 + facing * p.x, p.y])
    sole = Math.min(sole, p.y)
    uvs.push([uv.getX(i), uv.getY(i)])
  }
  for (const point of points) point[2] = 0.15 + (point[2] - sole)

  // Hair and eyelashes use alpha cutouts. Keep the original coverage.
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-i', fileURLToPath(new URL(name + '.webp', source)),
    '-frames:v', '1', '-pix_fmt', 'rgba', fileURLToPath(new URL('T_' + name + '.png', output)),
  ])
  return { name, points, uvs, indices: Array.from(actor.geometry.index.array) }
})
writeFileSync(new URL('people.json', output), JSON.stringify(people))
