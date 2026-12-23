// Run with the Vite server available, after changing the commuter rigs.
// The fixed canvas renderer uses this sheet instead of loading 3D meshes.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.route('**/platform-preview', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto(new URL('platform-preview', process.env.GAME_URL || 'http://127.0.0.1:5173/').href)
  const encoded = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { commuter, preloadCommuters } = await import('/src/commuter.js')
    const { layout, spriteOutfits, spriteCell } = await import('/src/commuter-sprites.js')
    const { fanOutfits } = await import('/src/riders.js')
    const { pitch } = await import('/src/mapTiles.js')
    await preloadCommuters()
    const { width, height, foot, pixels, headings, steps } = layout
    const render = new T.WebGLRenderer({ alpha: true, premultipliedAlpha: false })
    render.setSize(width, height)
    const sheet = document.createElement('canvas')
    sheet.width = headings * (steps + 3) * width
    sheet.height = spriteOutfits.length * height
    const ctx = sheet.getContext('2d')
    const scene = new T.Scene()
    const half = width / (2 * pixels)
    const lens = new T.OrthographicCamera(-half, half, foot / pixels, (foot - height) / pixels, 4, 7)
    lens.position.set(0, Math.sin(pitch) * 6, Math.cos(pitch) * 6)
    lens.lookAt(0, 0, 0)
    const sun = new T.DirectionalLight(0xffecd7, 2.6)
    sun.position.set(4.5, 6, 4)
    scene.add(new T.HemisphereLight(0xfafcff, 0xddddea, 1.66), sun)
    for (const outfit of spriteOutfits) {
      const actor = commuter(outfit)
      if (!actor) throw Error('Missing character ' + outfit)
      scene.add(actor)
      // Near 4, far 7, actor origin 6. Quantize depth along the viewing
      // axis into the lossless alpha channel, preserving the jersey shader.
      const previous = actor.material.onBeforeCompile.bind(actor.material)
      actor.material.onBeforeCompile = (shader, renderer) => {
        previous(shader, renderer)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          'gl_FragColor.a = (180.0 + 36.0 * (2.0 - 3.0 * gl_FragCoord.z)) / 255.0;',
        )
      }
      function frame(phase, cheer) {
        actor.userData.pose({
          time: 0, seed: outfit, station: true, phase: Math.max(0, phase), stride: +(phase >= 0), slope: 0, cheer,
        })
        for (let i = 0; i < headings; i++) {
          const yaw = i * Math.PI * 2 / headings
          actor.rotation.y = yaw
          render.render(scene, lens)
          const { row, column } = spriteCell(outfit, yaw, phase, cheer)
          ctx.drawImage(render.domElement, column * width, row * height)
        }
      }
      frame(-1, 0)
      for (let i = 0; i < steps; i++) frame(i / steps, 0)
      if (fanOutfits.includes(outfit)) {
        frame(-1, 0.5)
        frame(-1, 1)
      }
      scene.remove(actor)
    }
    return sheet.toDataURL('image/webp', 0.94).split(',')[1]
  })
  await writeFile(new URL('../public/commuters/platform.webp', import.meta.url), Buffer.from(encoded, 'base64'))
} finally {
  await browser.close()
}
