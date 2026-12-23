// With Vite running, use node scripts/introRide.mjs /path/to/output [--preview].
// Copy the finished intro-ride.mp4 to public after reviewing the camera path.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const dir = process.argv.slice(2).find((arg) => !arg.startsWith('--')) || join(tmpdir(), 'intro-ride')
const preview = process.argv.includes('--preview')
const width = preview ? 960 : 2304
const frames = 30
const seconds = 12
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width, height: (9 * width) / 16 } })
  page.on('pageerror', (err) => console.error(err))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'log') console.log(msg.text())
  })
  await page.route('**/scripts/introRide.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
  )
  // Editing the interface while recording should not reload the scene.
  await page.route('**/@vite/client*', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext=()=>({accept(){}})' }),
  )
  await page.goto('http://127.0.0.1:5173/scripts/introRide.html')
  await page.evaluate(async () => {
    const { createRide } = await import('/scripts/introRideScene.js')
    window.shot = await createRide()
  })
  const encoder = preview
    ? null
    : spawn(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-y',
          '-f',
          'image2pipe',
          '-framerate',
          String(frames),
          '-i',
          '-',
          '-an',
          '-vcodec',
          'libx264',
          '-preset',
          'slow',
          '-vf',
          'scale=1440:810:flags=lanczos:out_range=tv:out_color_matrix=bt709',
          '-crf',
          '22',
          '-colorspace',
          'bt709',
          '-color_primaries',
          'bt709',
          '-color_trc',
          'bt709',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          join(dir, 'intro-ride.mp4'),
        ],
        { stdio: ['pipe', 'inherit', 'inherit'] },
      )
  const duration = preview ? 7 : seconds * frames
  const start = Date.now()
  for (let frame = 0; frame < duration; frame++) {
    const result = await page.evaluate((fraction) => window.shot(fraction), frame / (duration - 1))
    const bytes = Buffer.from(result.split(',')[1], 'base64')
    if (!bytes.length) throw Error('Recording failed')
    if (preview || frame % 60 === 0 || frame === duration - 1)
      await writeFile(join(dir, 'shot-' + frame + '.jpg'), bytes)
    if (preview || frame % 30 === 0) console.log(frame, (Date.now() - start) / 1000)
    if (encoder && !encoder.stdin.write(bytes)) await once(encoder.stdin, 'drain')
  }
  if (encoder) {
    encoder.stdin.end()
    const [code] = await once(encoder, 'close')
    if (code !== 0) throw Error('Encoder failed')
  }
} finally {
  await browser.close()
}
