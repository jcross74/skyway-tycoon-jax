// Local close-up tiles for the original line and Stadium District.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const dir = process.argv[2] || 'public'
const selected = process.argv.slice(3)
try {
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.route('**/scripts/detail.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
  )
  await page.goto('http://127.0.0.1:5173/scripts/detail.html')
  const tiles = await page.evaluate(async () => {
    const { staticCity } = await import('/scripts/staticCity.js')
    const { detailTiles } = await import('/src/fallback.js')
    window.sceneWorld = await staticCity()
    return detailTiles
  })
  for (const tile of tiles) {
    if (selected.length && !selected.includes(tile.id)) continue
    const result = await page.evaluate(({ x, y, width, height, scale }) => {
      const world = window.sceneWorld
      const { co, si, st } = world
      const u = x + width / 2,
        v = (y + height / 2) / st
      world.w = Math.round(width * scale)
      world.h = Math.round(height * scale)
      const canvas = world.renderer.domElement
      if (canvas.width !== world.w || canvas.height !== world.h)
        world.renderer.setSize(world.w, world.h, false)
      world.scale = scale
      world.x = u * co + v * si
      world.z = -u * si + v * co
      world.apply()
      world.draw()
      return world.renderer.domElement.toDataURL('image/webp', 0.9)
    }, tile)
    if (!result.startsWith('data:image/webp')) throw Error('Tile rendering failed')
    const bytes = Buffer.from(result.split(',')[1], 'base64')
    console.log(tile.id, bytes.length)
    await writeFile(join(dir, tile.id + '.webp'), bytes)
  }
} finally {
  await browser.close()
}
