// Run against the local Vite dev server after changing the rigs or jerseys.
// The stadium can draw thousands of these in a single point-sprite batch.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.route('**/stands-preview', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto(new URL('stands-preview', process.env.GAME_URL || 'http://127.0.0.1:5173/').href)
  const encoded = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { commuter } = await import('/src/commuter.js')
    const { fanOutfits } = await import('/src/riders.js')
    await Promise.all(
      fanOutfits.map(
        (id) =>
          new Promise((resolve) => {
            if (commuter(id, resolve)) resolve()
            setTimeout(resolve, 12000)
          }),
      ),
    )
    const render = new T.WebGLRenderer({ alpha: true, antialias: true })
    render.setSize(256, 320)
    const sheet = document.createElement('canvas')
    sheet.width = fanOutfits.length * 128
    sheet.height = 480
    const ctx = sheet.getContext('2d')
    const scene = new T.Scene()
    const lens = new T.OrthographicCamera(-0.94, 0.94, 2.18, -0.17, 0.01, 20)
    lens.position.set(0, 4.07, 9.14)
    lens.lookAt(0, 0, 0)
    const sun = new T.DirectionalLight(0xffecd7, 2.6)
    sun.position.set(4.5, 6, 4)
    scene.add(new T.HemisphereLight(0xfafcff, 0xddddea, 1.66), sun)
    for (const [i, id] of fanOutfits.entries()) {
      const actor = commuter(id)
      if (!actor) throw Error('Missing character ' + id)
      scene.add(actor)
      for (const [row, cheer] of [0, 0.55, 1].entries()) {
        actor.userData.pose({ phase: 0, slope: 0, stride: 0, time: 0, seed: i, station: true, cheer })
        render.render(scene, lens)
        ctx.drawImage(render.domElement, i * 128, row * 160, 128, 160)
      }
      scene.remove(actor)
    }
    return sheet.toDataURL('image/webp', 0.95).split(',')[1]
  })
  await writeFile(new URL('../public/commuters/stands.webp', import.meta.url), Buffer.from(encoded, 'base64'))
} finally {
  await browser.close()
}
