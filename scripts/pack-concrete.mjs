// node scripts/pack-concrete.mjs [path/to/Part1.zip]
// Renovex PBR Material Library Vol. 1. Keep source materials outside the game.
// The two runtime tiles store surface relief relative to the game's own palette.
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

const library =
  process.argv[2] ??
  join(homedir(), 'Downloads/PBR_Material_Library_Vol1_Part1_Brick_Concrete_Stone_Wood.zip')
const size = 512
const run = (cmd, args, input) => execFileSync(cmd, args, { input, maxBuffer: 32 * 1024 * 1024 })
const byte = (n) => Math.max(0, Math.min(255, Math.round(n)))

for (const name of ['Formwork', 'Smooth']) {
  function read(map) {
    const png = run('unzip', ['-p', library, '*/Concrete_' + name + '_2K_' + map + '.png'])
    return run(
      'ffmpeg',
      [
        '-v',
        'error',
        '-i',
        '-',
        '-vf',
        'scale=' + size + ':' + size + ':flags=lanczos',
        '-pix_fmt',
        'rgb24',
        '-f',
        'rawvideo',
        '-',
      ],
      png,
    )
  }
  const normal = read('Normal_GL'),
    color = read('BaseColor'),
    orm = read('ORM')
  const relief = new Float32Array(size * size)
  let mean = 0
  for (let i = 0; i < relief.length; i++) {
    const j = 3 * i
    // Linear relative luminance and contact shade. Mostly neutral aggregate.
    relief[i] = ((color[j + 1] + 14.025) / 269.025) ** 2.4 * (0.6 + (0.4 * orm[j]) / 255)
    mean += relief[i]
  }
  mean /= relief.length
  const bytes = Buffer.alloc(4 * size * size)
  for (let i = 0; i < relief.length; i++) {
    const j = 3 * i,
      k = 4 * i
    // Keep luminance in all three channels so WebP chroma subsampling
    // preserves fine pores. R-G and B-G recover the two normal slopes.
    const tone = 128 + 104 * (relief[i] / mean - 1)
    bytes[k] = byte(tone + (normal[j] - 127.5) * 2)
    bytes[k + 1] = byte(tone)
    bytes[k + 2] = byte(tone + (normal[j + 1] - 127.5) * 2)
    bytes[k + 3] = orm[j + 1]
  }
  const png = run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      size + 'x' + size,
      '-i',
      '-',
      '-f',
      'image2pipe',
      '-c:v',
      'png',
      '-',
    ],
    bytes,
  )
  run(
    'cwebp',
    [
      '-quiet',
      '-q',
      '88',
      '-alpha_q',
      '32',
      '-m',
      '6',
      '-sharp_yuv',
      '-o',
      'public/hd-concrete-' + name.toLowerCase() + '.webp',
      '--',
      '-',
    ],
    png,
  )
}
