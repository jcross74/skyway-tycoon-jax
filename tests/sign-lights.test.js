import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { paintLighting } from '../src/lighting.js'

const patches = JSON.parse(readFileSync(new URL('../public/signs/lights.json', import.meta.url)))
const image = readFileSync(new URL('../public/signs/lights.webp', import.meta.url))

test('fixed-camera sign patches fit the light atlas and retain both CSX messages', () => {
  assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X')
  const width = image.readUIntLE(24, 3) + 1, height = image.readUIntLE(27, 3) + 1
  for (const [x, y, w, h, left, top, scale] of patches) {
    assert.ok(Number.isFinite(left + top) && scale > 0)
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= width && y+h <= height)
  }
  for (const state of ['normal','game','afternoon']) assert.equal(patches.filter(p=>p[7]===state).length, 1)
})

test('fixed-camera lighting fades at dusk without exposing the regular sign behind GO JAGS', () => {
  const messages = []
  const ctx = {
    save() {}, restore() {}, fillRect() {},
    drawImage(source, x, y) {
      assert.equal(source, image)
      const state = patches.find(p => p[0] === x && p[1] === y)[7]
      if (state) messages.push([state, this.globalAlpha])
    },
  }
  const w = {
    lamps: [], signOverlay: {patches, image}, scale: 2,
    w: 640, h: 480, screen: () => ({x:800, y:80}),
  }
  const draw = (homeGame, kismetMinutes, night) => {
    paintLighting(ctx, { ...w, homeGame, kismetMinutes, night })
    return messages.splice(0)
  }
  assert.deepEqual(draw(true, 719, 0), [])
  assert.deepEqual(draw(true, 720, 0), [['afternoon', 1]])
  assert.deepEqual(draw(true, 1052, .5), [['afternoon', 1], ['game', .25]])
  assert.deepEqual(draw(true, 1090, 1), [['game', 1]])
  assert.deepEqual(draw(false, 1090, 1), [['normal', 1]])
  assert.deepEqual(draw(false, 720, 0), [])
})
