import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { commuterRoster } from '../src/commuter.js'
import { fanOutfits, streetOutfits } from '../src/riders.js'
import { fixedPassengers, layout, spriteCell, spriteOutfits } from '../src/commuter-sprites.js'

test('the compatibility sheet fits every outfit, heading, step and jersey pose', () => {
  const file = readFileSync(new URL('../public/commuters/platform.webp', import.meta.url))
  assert.equal(file.toString('ascii', 8, 16), 'WEBPVP8X')
  assert.ok(file[20] & 0x10, 'the alpha channel stores camera depth')
  const { width, height, steps, headings } = layout
  assert.equal(file.readUIntLE(24, 3) + 1, width * headings * (steps + 3))
  assert.equal(file.readUIntLE(27, 3) + 1, height * spriteOutfits.length)
  const rows = new Set()
  for (const [id, model] of commuterRoster.entries()) {
    const fan = fanOutfits.includes(id)
    const { row } = spriteCell(id, 0, -1, 0)
    const original = spriteOutfits[row]
    assert.equal(commuterRoster[original], model)
    if (fan) assert.equal(original, id)
    else assert.ok(original < streetOutfits)
    rows.add(row)
    const columns = new Set()
    for (let i = 0; i < headings; i++) {
      const yaw = i * 2 * Math.PI / headings
      const cell = (phase, cheer = 0) => spriteCell(id, yaw, phase, cheer).column
      assert.equal(cell(0), cell(1), 'walking phase wraps at the end of the cycle')
      assert.equal(cell(-1), spriteCell(id, yaw - 2 * Math.PI, -1, 0).column)
      for (let j = 0; j < steps; j++) columns.add(cell(j / steps))
      for (const lift of [0, 0.5, 1]) columns.add(cell(-1, lift))
    }
    assert.equal(columns.size, headings * (steps + (fan ? 3 : 1)))
    assert.ok(Math.max(...columns) < headings * (steps + 3))
  }
  assert.equal(rows.size, spriteOutfits.length)
})

test('unavailable art leaves the platform clear without repeated image requests', t => {
  const w = { fallback: true, low: true }
  const images = []
  globalThis.Image = class { constructor() { images.push(this) } }
  t.after(() => { delete globalThis.Image })
  assert.equal(fixedPassengers(w), null)
  assert.equal(fixedPassengers(w), null)
  assert.equal(images.length, 1)
  assert.equal(images[0].src, '/commuters/platform.webp')
})

test('sprite depth survives trimming and repeated frames reuse the decoded pose', t => {
  const { width, height, foot, pixels } = layout
  const data = new Uint8ClampedArray(width * height * 4)
  const left = (foot - 4) * width + width / 2 - 1
  data.set([9, 42, 75, 216], 4 * left)
  data.set([55, 16, 85, 171], 4 * (left + 2))
  const ctx = { clearRect() {}, drawImage: t.mock.fn(), getImageData: () => ({ data }) }
  let image
  globalThis.Image = class { constructor() { image = this } }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    delete globalThis.document
    delete globalThis.Image
  })
  const w = {}
  fixedPassengers(w)
  image.onload()
  assert.ok(w.dirty)
  const read = fixedPassengers(w)
  const mask = read(1, 0, -1, 0, 19)
  assert.equal(read(1, 0, -1, 0, 19), mask)
  assert.equal(ctx.drawImage.mock.callCount(), 1)
  assert.deepEqual([mask.x, mask.y, mask.width, mask.height], [-1, -4, 3, 1])
  assert.deepEqual(mask.z, new Float32Array([pixels / 19, -Infinity, -pixels / (4 * 19)]))
  assert.deepEqual([...new Uint8Array(mask.rgba.buffer)], [9, 42, 75, 255, 0, 0, 0, 0, 55, 16, 85, 255])
})
