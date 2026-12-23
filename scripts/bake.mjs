// Rebuild the local map for browsers without WebGL. Start npm run dev first,
// then run node scripts/bake.mjs with Chrome installed.
import { chromium } from 'playwright'
import { join } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { tiles, overview, tileWidth, tileHeight } from '../src/mapTiles.js'

const dir = process.argv[2] || 'public'
const selected = process.argv.slice(3)
await mkdir(dir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  // A dev-only page avoids starting the simulation or modifying the game entry.
  await page.route('**/scripts/bake.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas></canvas>',
    }),
  )
  await page.goto('http://127.0.0.1:5173/scripts/bake.html')
  await page.evaluate(
    async ({ cols, rows, firstCol, firstRow, pixels, height }) => {
      const { staticCity } = await import('/scripts/staticCity.js')
      const { frameTile } = await import('/scripts/tileCamera.js')
      const map = await staticCity()
      const small = document.createElement('canvas')
      small.width = cols * pixels
      small.height = rows * height
      const overview = small.getContext('2d', { alpha: false })
      overview.imageSmoothingQuality = 'high'
      overview.fillStyle = '#a3ce96'
      overview.fillRect(0, 0, small.width, small.height)
      window.renderTile = (tile) => {
        const canvas = frameTile(map, tile, tile.pixels)
        overview.drawImage(
          canvas,
          (tile.col - firstCol) * pixels,
          (tile.row - firstRow) * height,
          pixels,
          height,
        )
        const quality = tile.ring === 0 ? 0.89 : tile.ring < 2 ? 0.81 : 0.76
        return canvas.toDataURL('image/webp', quality)
      }
      window.overview = small
    },
    { ...overview, height: (overview.pixels * tileHeight) / tileWidth },
  )
  for (const tile of tiles) {
    if (selected.length && !selected.includes(String(tile.id))) continue
    const data = await page.evaluate((tile) => window.renderTile(tile), tile)
    await save(tile.id, data)
  }
  if (!selected.length) await save('overview', await page.evaluate(() => window.overview.toDataURL('image/webp', 0.86)))
} finally {
  await browser.close()
}

async function save(index, data) {
  if (!data.startsWith('data:image/webp')) throw new Error('Could not render the map tile')
  const bytes = Buffer.from(data.split(',')[1], 'base64')
  await writeFile(join(dir, 'city-' + index + '.webp'), bytes)
  console.log('Tile', index, bytes.length, 'bytes')
}
