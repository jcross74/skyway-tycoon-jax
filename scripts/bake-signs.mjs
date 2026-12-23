// With npm run dev running, bake the visible light from each facade for the
// fixed camera. Occluding roofs and trees still write to the depth buffer.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage()
  await page.route('**/scripts/bake-signs.html', route =>
    route.fulfill({contentType:'text/html', body:'<canvas></canvas>'}))
  await page.goto('http://127.0.0.1:5173/scripts/bake-signs.html')
  const {url, patches, dimensions} = await page.evaluate(async () => {
    const {staticCity} = await import('/scripts/staticCity.js')
    const {installLighting, updateLighting} = await import('/src/lighting.js')
    const {rotation, pitch} = await import('/src/mapTiles.js')
    const world = await staticCity()
    const {scene, renderer} = world
    installLighting(world, [])
    const panels = new Set(scene.userData.signPanels)
    const lights = scene.getObjectByName('Sign lighting')
    renderer.shadowMap.enabled = false
    renderer.setClearColor(0)
    scene.traverse(m => {
      if (panels.has(m)) m.renderOrder = 1
      else if (m.material && m !== lights) {
        for (const material of [m.material].flat()) material.colorWrite = false
      }
    })

    const co = Math.cos(rotation), si = Math.sin(rotation), st = Math.sin(pitch), ct = Math.cos(pitch)
    world.rotation = rotation
    world.pitch = pitch
    const bounds = []
    for (const panel of panels) {
      const angle = rotation - panel.rotation.y
      if (Math.cos(angle) <= 0) continue
      const {width, height} = panel.geometry.parameters
      const {x, y, z} = panel.position
      const u = co*x - si*z, v = st*(si*x + co*z) - ct*y
      const du = width * Math.cos(angle) / 2 + height * .7
      const dv = (height*ct + width*Math.abs(Math.sin(angle))*st)/2 + height * .7
      const state = panel.name === 'GO JAGS' ? 'game' : panel.name === 'CSX' ? 'normal' : ''
      const density = state || panel.material.map.name ? 12 : 6
      // Combine nearby panels so the same pool of light is never drawn twice.
      const rect = {l:u-du, t:v-dv, r:u+du, b:v+dv, density, state}
      for (let i = 0; i < bounds.length;) {
        const other = bounds[i]
        if (other.state !== state || rect.l > other.r || rect.r < other.l || rect.t > other.b || rect.b < other.t) {
          i++
          continue
        }
        rect.l = Math.min(rect.l, other.l)
        rect.r = Math.max(rect.r, other.r)
        rect.t = Math.min(rect.t, other.t)
        rect.b = Math.max(rect.b, other.b)
        rect.density = Math.max(rect.density, other.density)
        bounds.splice(i, 1)
        i = 0
      }
      bounds.push(rect)
    }

    // Rows share one transparent texture, loaded only in compatibility mode.
    const atlas = document.createElement('canvas')
    atlas.width = 2048
    atlas.height = 4096
    const ctx = atlas.getContext('2d')
    const patches = []
    let x = 2, y = 2, row = 0
    // Cover the baked CSX lettering throughout a game afternoon, even
    // while the night pass is still fading in.
    for (const face of bounds.filter(r => r.state === 'game'))
      bounds.unshift({...face, state:'afternoon'})
    bounds.sort((a,b) => (b.b-b.t)*b.density - (a.b-a.t)*a.density)
    for (const {l, t, r, b, state, density} of bounds) {
      const scale = Math.min(density, 900/(r-l), 540/(b-t))
      const width = world.w = Math.ceil((r-l)*scale)
      const height = world.h = Math.ceil((b-t)*scale)
      const u = l + width / scale / 2, v = (t + height / scale / 2) / st
      world.x = co*u + si*v
      world.z = -si*u + co*v
      world.scale = scale
      renderer.setSize(width, height, false)
      world.apply()
      const afternoon = state === 'afternoon'
      world.homeGame = state === 'game' || afternoon
      updateLighting(world, afternoon ? 720 : 1090)
      renderer.render(scene, world.camera)
      if (renderer.getContext().isContextLost()) throw Error('Lost context while rendering signs')
      // Remove black between letters while retaining a translucent falloff.
      const pixels = ctx.createImageData(width, height)
      const gl = renderer.getContext()
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixels.data.buffer))
      const data = pixels.data
      let visible = false, left = width, right = 0, bottom = height, top = 0
      for (let i = 0; i < data.length; i+=4) {
        const peak = Math.max(data[i], data[i+1], data[i+2])
        if (peak < 3) {
          data[i+3] = 0
          continue
        }
        const col = (i/4) % width, row = Math.floor(i/4/width)
        left = Math.min(left, col)
        right = Math.max(right, col)
        bottom = Math.min(bottom, row)
        top = Math.max(top, row)
        if (peak > 40) visible = true
        data[i+3] = peak * 3
        if (peak < 85) {
          for (let j = 0; j < 3; j++) data[i+j] *= 85 / peak
        }
      }
      if (!visible) continue
      const w = right - left + 1, h = top - bottom + 1
      if (x + w + 2 > atlas.width) {
        x = 2
        y += row + 4
        row = 0
      }
      if (y + h > atlas.height) throw Error('Sign atlas overflow')
      ctx.putImageData(pixels, x - left, y - bottom, left, bottom, w, h)
      const u0 = l + left / scale, v0 = t + (height - 1 - top) / scale
      patches.push([x, y, w, h, +u0.toFixed(3), +v0.toFixed(3), +scale.toFixed(5), state])
      x += w + 4
      row = Math.max(row, h)
    }
    // readPixels starts at the bottom. Flip the atlas once at export.
    const output = document.createElement('canvas')
    output.width = atlas.width
    output.height = y + row + 2
    const result = output.getContext('2d')
    result.translate(0, output.height)
    result.scale(1,-1)
    result.drawImage(atlas, 0, 0)
    for (const p of patches) p[1] = output.height - p[1] - p[3]
    return {url:output.toDataURL('image/webp', .97), patches, dimensions:[output.width,output.height]}
  })
  if (!url.startsWith('data:image/webp') || !['normal','game','afternoon'].every(s=>patches.some(p=>p[7]===s)))
    throw Error('Missing night sign artwork')
  await writeFile('public/signs/lights.webp', Buffer.from(url.split(',')[1], 'base64'))
  await writeFile('public/signs/lights.json', '[\n' + patches.map(p=>'  '+ JSON.stringify(p)).join(',\n') + '\n]\n')
  console.log('Rendered', patches.length, 'groups of lights into', dimensions.join(' × '))
} finally {
  await browser.close()
}
