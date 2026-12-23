// node scripts/pack-hd-materials.mjs "/path/to/Game Assets"
// The input library stays local. Pack just the lighting and three channels
// of the road survey for Three.js, using ffmpeg and libwebp.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { FloatType } from 'three'
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js'

const folder = process.argv[2]
if (!folder) throw Error('Pass the Game Assets directory as an argument')
const run = (cmd, args, input) => execFileSync(cmd, args, { input, maxBuffer: 64 * 1024 * 1024 })
function encode(name, rgb, w, h, q) {
  const header = Buffer.from('P6\n' + w + ' ' + h + '\n255\n')
  run(
    'cwebp',
    ['-quiet', '-q', String(q), '-m', '6', '-sharp_yuv', '-o', 'public/' + name + '.webp', '--', '-'],
    Buffer.concat([header, rgb]),
  )
}

// Linear Radiance, Y up. Keep the sky, omit the other city's shoreline.
// Source CC0 https://polyhaven.com/a/small_harbour_sunset
const exr = readFileSync(join(folder, 'small_harbour_sunset_4k.exr'))
const { width, height, data } = new EXRLoader().setDataType(FloatType).parse(exr.buffer)
if (width !== 4096 || height !== 2048) throw Error('Expected a 4K equirectangular EXR')
const rows = 896
const strip = Buffer.alloc(width * rows * 3)
for (let y = 0; y < rows; y++)
  for (let x = 0; x < width; x++) {
    const i = (height - 1 - y) * width + x
    for (let c = 0; c < 3; c++) {
      const s = Math.max(0, data[i * 4 + c])
      strip[(y * width + x) * 3 + c] = Math.round((255 * s) / (1.25 + s))
    }
  }
encode('harbour-light', strip, width, rows, 94)

// CC0 https://ambientcg.com/view?id=Asphalt032
const size = 1024
function scan(layer) {
  const asset = join(folder, 'Asphalt032_2K-JPG', 'Asphalt032_2K-JPG_' + layer + '.jpg')
  return run('ffmpeg', [
    '-loglevel',
    'error',
    '-i',
    asset,
    '-vf',
    'scale=1024:1024:flags=lanczos',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-',
  ])
}
const asphalt = scan('Color'),
  normal = scan('NormalGL'),
  rough = scan('Roughness')
let gray = 0,
  gloss = 0
for (let i = 0; i < asphalt.length; i += 3) {
  gray += asphalt[i + 1]
  gloss += rough[i]
}
gray /= size * size
gloss /= size * size
const pack = (v) => Math.max(0, Math.min(255, Math.round(v)))
for (let i = 0; i < asphalt.length; i += 3) {
  const base = 128 + (asphalt[i + 1] - gray) * 1.54 - (rough[i] - gloss) * 0.28
  asphalt[i] = pack(base + (normal[i] - 128) * 1.23)
  asphalt[i + 1] = pack(base)
  asphalt[i + 2] = pack(base + (normal[i + 1] - 128) * 1.23)
}
encode('asphalt-032', asphalt, size, size, 88)
