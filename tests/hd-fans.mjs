import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { controlClock } from './clock.mjs'

// Inspect the rendered scene in both Vite and production without exposing
// the player's game or a debug API in the production bundle.
const browser = await chromium.launch({ channel: 'chrome' })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash = 'everbank-replay'
try {
  for (const low of [true, false])
    for (const viewport of [
      { width: 1440, height: 810 },
      { width: 1024, height: 768 },
    ]) {
      const tablet = viewport.width === 1024
      const page = await browser.newPage({ viewport, hasTouch: tablet, isMobile: tablet })
      const errors = []
      const downloads = new Set()
      const coaches = new Set()
      page.on('request', (request) => {
        const path = new URL(request.url()).pathname
        if (path === '/skyway-compact.glb' || path === '/showcase-train.glb') coaches.add(path)
        if (path.startsWith('/commuters/') && path.endsWith('.bin')) downloads.add(path)
      })
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (msg) => {
        if (
          msg.type() === 'error' ||
          /Keeping (the )?standard|INVALID_OPERATION|WebGLProgram/.test(msg.text())
        )
          errors.push(msg.text())
      })
      await controlClock(page)
      await page.addInitScript((low) => {
        localStorage.setItem(
          'skyway.settings',
          JSON.stringify({ briefed: true, low, reduce: false, sound: false, intercom: false }),
        )
        const tools = (window.__THREE_DEVTOOLS__ = new EventTarget())
        tools.addEventListener('observe', ({ detail: obj }) => {
          if (!obj.isScene) return
          obj.onBeforeRender = (renderer, scene, camera) => {
            if (scene.userData.hdFootTraffic) window.cityView = { scene, camera }
          }
        })
      }, low)
      await page.goto(url.href)
      await page.waitForSelector('#boot', { state: 'detached' })
      await page.waitForSelector('#replayControls:not([aria-busy])')
      await page.evaluate(() => tick(150))
      await page.waitForLoadState('networkidle')
      await page.evaluate(() => document.querySelector('[data-replay="play"]').click())
      let last = 0
      for (const time of [0.25, 9.55, 10.8, 11.23, 11.9, 13.5, 16, 17.9]) {
        const result = await page.evaluate(
          (dt) => {
            tick(dt)
            const { scene } = window.cityView
            const deck = scene.userData.hdFootTraffic
            const cabin = []
            const coaches = []
            scene.traverseVisible((m) => {
              if (m.name === 'Jaguars supporters') cabin.push(...m.children)
              if (m.name === 'Compact Skyway coach') coaches.push(m)
            })
            const waving = (list) =>
              list.filter(
                (m) =>
                  m.name.startsWith('Jaguars fan') &&
                  m.userData.legs?.every((side) => side.hand.position.y > 1.56),
              ).length
            return {
              compactCoaches: coaches.length,
              // One merged shell and one transparent pass per car, including
              // the moving door glass and cab number. Riders use their own rigs.
              batched: coaches.every((car) => {
                const parts = car.children.filter((m) => m.isMesh)
                const panes = parts.find((m) => m.material.transparent)
                return parts.length === 2 && panes?.material.forceSinglePass && !panes.material.depthWrite
              }),
              cabinCompact: cabin.every((m) => m.geometry.index.count <= 9000),
              aboard: cabin.filter((m) => m.isSkinnedMesh).length,
              walking: deck.length,
              detailed: deck.every((m) => m.isSkinnedMesh),
              raised: waving(deck),
              raisedAboard: waving(cabin),
              atlas: !!scene.userData.scoreboards.crowd?.material.uniforms.atlas.value?.image,
              compact: deck.filter((m) => m.geometry.index.count <= 9000).length,
            }
          },
          Math.round((time - last) * 1000),
        )
        last = time
        const label =
          (low ? 'Reduced ' : 'Full ') + viewport.width + 'px at ' + time + 's ' + JSON.stringify(result)
        assert.ok(result.batched && result.compactCoaches <= (low ? 4 : 0), label)
        if (low) {
          assert.equal(result.compact, result.walking, label)
          assert.ok(result.cabinCompact, label)
        }
        assert.ok(result.detailed, label)
        if (time === 9.55) {
          if (low) assert.ok(result.compactCoaches >= 2, label)
          assert.equal(result.aboard, 16, label)
          assert.equal(result.raisedAboard, 16, label)
        }
        if (time === 11.23) assert.ok(result.raised >= 4, label)
        if (time === 11.9) assert.ok(result.atlas, label)
        if (time >= 13.5) {
          assert.equal(result.raised, 0, label)
          assert.equal(result.raisedAboard, 0, label)
          assert.ok(result.walking > 64 && result.compact > 0, label)
        }
        if (time === 17.9) console.log(label)
      }
      assert.equal([...downloads].filter((path) => path.endsWith('.lod.bin')).length, 11)
      assert.equal(downloads.size, low ? 11 : 22)
      assert.deepEqual([...coaches], [low ? '/skyway-compact.glb' : '/showcase-train.glb'])
      assert.deepEqual(errors, [])
      await page.close()
    }
} finally {
  await browser.close()
}
