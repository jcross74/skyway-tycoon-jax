// Run with Vite serving the game after changes to the Acosta skyline.
// Capture the panorama once here, so starting a game never loads the ride.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  await page.route('**/scripts/reflections.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
  )
  await page.goto(new URL('/scripts/reflections.html', process.env.GAME_URL || 'http://127.0.0.1:5173/').href)
  const image = await page.evaluate(async () => (await import('/scripts/city-panorama.js')).capture())
  if (!image.startsWith('data:image/webp;base64,')) throw Error('Missing WebP encoder')
  const bytes = Buffer.from(image.split(',')[1], 'base64')
  await writeFile('public/city-reflection.webp', bytes)
  console.log('City reflection map saved', bytes.length, 'bytes')
} finally {
  await browser.close()
}
