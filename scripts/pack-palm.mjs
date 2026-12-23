// node scripts/pack-palm.mjs [zfr_palm_tree.zip]
// ZFR Digital Arts, Realistic Fan Palm Tree. Extract only the trunk albedo.
// The separate feather-shaped leaf texture isn't used for the fan palms.
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

const source = process.argv[2] ?? join(homedir(), 'Downloads/zfr_palm_tree.zip')
const glb = execFileSync('unzip', ['-p', source, '*.glb'], { maxBuffer: 8 * 1024 * 1024 })
const end = 20 + glb.readUInt32LE(12)
const data = JSON.parse(glb.toString('utf8', 20, end))
const bark = data.materials.find((m) => m.name === 'palm02')
const texture = data.textures[bark.pbrMetallicRoughness.baseColorTexture.index]
const { byteOffset, byteLength } = data.bufferViews[data.images[texture.source].bufferView]
const start = end + 8 + byteOffset
execFileSync(
  'cwebp',
  ['-quiet', '-q', '79', '-m', '6', '-resize', '336', '336', '-o', 'public/hd-palm-bark.webp', '--', '-'],
  { input: glb.subarray(start, start + byteLength) },
)
