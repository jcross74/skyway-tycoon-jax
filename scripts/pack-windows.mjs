// node scripts/pack-windows.mjs "/path/to/Downtown City MegaKit[Source].zip"
// Quaternius Downtown City MegaKit (CC0), https://quaternius.com/packs/downtowncitymegakit.html
// The PNGs contain perspective projections, so keep the square crop intact.
// One horizontal strip lets matching UVs select any room in one texture tap.
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

const archive = process.argv[2] ?? join(homedir(), 'Downloads/Downtown City MegaKit[Source].zip')
const size = 256,
  rooms = ['Dark_interior', 'Lit_interior_1', 'Lit_interior_2']
const row = 3 * size,
  width = size * rooms.length
const atlas = Buffer.alloc(row * size * rooms.length)
for (const [i, room] of rooms.entries()) {
  const png = execFileSync('unzip', ['-p', archive, 'Blends/T_' + room + '.png'])
  if (png.readUInt32BE(16) !== 512 || png.readUInt32BE(20) !== 512) throw Error('Unexpected room projection')
  const data = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      '-',
      '-vf',
      'scale=' + size + ':' + size + ':flags=lanczos',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { input: png },
  )
  if (data.length !== row * size) throw Error('Incomplete room tile')
  for (let y = 0; y < size; y++) data.copy(atlas, (y * rooms.length + i) * row, y * row, (y + 1) * row)
}
const header = Buffer.from('P6\n' + width + ' ' + size + '\n255\n')
execFileSync(
  'cwebp',
  ['-quiet', '-m', '6', '-q', '89', '-sharp_yuv', '-o', 'public/hd-offices.webp', '--', '-'],
  { input: Buffer.concat([header, atlas]) },
)
