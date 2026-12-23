// A fixed-angle city needs a matching silhouette to put moving street
// traffic behind buildings, bridge decks, and foliage. Run after bake.mjs.
import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tiles } from '../src/mapTiles.js'
const dir = process.argv[2] || 'public'
const selected = process.argv.slice(3)
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.route('**/scripts/mask.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
  )
  await page.goto('http://127.0.0.1:5173/scripts/mask.html')
  await page.evaluate(async () => {
    const { frameTile } = await import('/scripts/tileCamera.js')
    const { World } = await import('/src/world.js')
    const { newGame } = await import('/src/game.js')
    const { ShaderMaterial, DoubleSide } = await import('/node_modules/three/build/three.module.js')
    const world = new World(document.querySelector('canvas'), await (await fetch('/geo.json')).json(), false)
    world.clearTracks(newGame())
    world.renderer.setPixelRatio(1)
    world.renderer.setClearColor(0)
    world.renderer.shadowMap.enabled = false
    // The mask shader only sees the unit quad, not its street coordinates.
    world.scene.getObjectByName('Jacksonville streets').visible = false
    world.scene.overrideMaterial = new ShaderMaterial({
      side: DoubleSide,
      vertexShader: `
        varying float height;
        void main() {
          vec4 pos = vec4(position, 1.);
          #ifdef USE_INSTANCING
            pos = instanceMatrix * pos;
          #endif
          pos = modelMatrix * pos;
          height = pos.y;
          gl_Position = projectionMatrix * viewMatrix * pos;
        }`,
      fragmentShader: `
        varying float height;
        void main() {
          gl_FragColor=vec4(vec3(smoothstep(.25,1.1,height)),1.);
        }`,
    })
    // Reuse one staging surface for this resolution to keep memory bounded.
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    window.renderMask = (tile) => {
      const output = frameTile(world, tile, tile.cover)
      const { width, height } = output
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      ctx.drawImage(output, 0, 0)
      const image = ctx.getImageData(0, 0, width, height)
      const rgba = new Uint32Array(image.data.buffer)
      for (let j = 0; j < rgba.length; j++) rgba[j] = (rgba[j] & 255) << 24
      ctx.putImageData(image, 0, 0)
      return canvas.toDataURL()
    }
  })
  for (const tile of tiles) {
    const index = tile.id
    if (selected.length && !selected.includes(String(index))) continue
    const data = await page.evaluate((tile) => window.renderMask(tile), tile)
    if (!data.startsWith('data:image/png')) throw Error('Could not render tile mask ' + index)
    const bytes = Buffer.from(data.split(',')[1], 'base64')
    await writeFile(join(dir, 'cover-' + index + '.png'), bytes)
    console.log('Cover', index, bytes.length)
  }
} finally {
  await browser.close()
}
