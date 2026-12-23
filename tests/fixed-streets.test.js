import test from 'node:test'
import assert from 'node:assert/strict'
import { fixedStreets } from '../src/fixed-streets.js'

test('fixed streets cache only covered tiles and update on mask and scale changes', t => {
  class Path {
    points = []
    moveTo(x,z) { this.points.push([x,z]) }
    lineTo(x,z) { this.points.push([x,z]) }
  }
  const strokes = [], masks = [], frames = []
  const ctx = {
    save() {}, restore() {}, setTransform() {}, beginPath() {}, rect() {}, clip() {}, clearRect() {},
    setLineDash(dash) { this.dash = dash },
    stroke(path) { strokes.push({ path, width:this.lineWidth, dash:this.dash }) },
    drawImage(mask) {
      assert.equal(this.globalCompositeOperation, 'destination-out')
      masks.push(mask)
    }
  }
  const canvas = {getContext: () => ctx}
  globalThis.document = {createElement: () => canvas}
  globalThis.Path2D = Path
  t.after(() => {
    delete globalThis.document
    delete globalThis.Path2D
  })
  const paint = fixedStreets([
    ['motorway', 0, [[0,0],[80,0]]],
    ['trunk', 0, [[0,50],[80,50]]],
    ['minor', 0, [[-80,0],[0,0],[80,0]]],
    ['minor', 0, [[0,0],[0,90]]],
    ['primary', 0, [[12000,0],[13000,0]]]
  ], () => false)
  const world = {
    dpr:1, scale:1, low:false, occluders:[],
    ctx:{canvas:{width:960,height:720}, drawImage(...args) { frames.push(args) }}
  }
  const origin = {x:480, y:360}
  paint(world, origin)
  assert.equal(frames.length, 0)
  world.occluders.push(['bridge',0,0,960,720])
  paint(world, origin)
  assert.deepEqual(masks, ['bridge'])
  assert.deepEqual(strokes.find(s => s.width === .55).path.points.map(([,z]) => z),
    [-8/3,-8/3,8/3,8/3,44.5,44.5,55.5,55.5])
  assert.equal(strokes.find(s => s.width === 2.65).path.points.length, 6)
  assert.ok(strokes.every(s => s.path.points.every(([x]) => x < 12000)))
  paint(world, {...origin, x:490})
  assert.equal(frames.length, 2)
  assert.equal(masks.length, 1)
  world.occluders[0][0] = 'plaza'
  paint(world, origin)
  world.scale = 2
  paint(world, origin)
  assert.deepEqual(masks, ['bridge','plaza','plaza'])
  world.low = true
  world.ctx.canvas = {width:3840,height:2160}
  paint(world, origin)
  assert.ok(canvas.width*canvas.height < 1610000)
})

test('a fast pan requests the latest frame after the worker finishes and never shows a partial raster', t => {
  const images = [], frames = [], jobs = []
  const worker = {postMessage(job) { jobs.push(job) }}
  const ctx = {
    save() {}, restore() {}, setTransform() {}, beginPath() {}, rect() {}, clip() {},
    clearRect() {}, resetTransform() {}, drawImage(image) { images.push(image) }
  }
  const canvas = {getContext: () => ctx}
  globalThis.document = {createElement: () => canvas}
  t.after(() => { delete globalThis.document })
  const paint = fixedStreets([], () => false, () => worker)
  const world = {
    dpr:1, scale:.18, low:false, occluders:[['bridge',0,0,960,720]],
    ctx:{canvas:{width:960,height:720}, drawImage(...args) { frames.push(args) }}
  }
  const previous = {x:480, y:360}, latest = {x:1150, y:360}
  paint(world, previous)
  paint(world, {x:950,y:360})
  paint(world, latest)
  assert.equal(jobs.length, 1)
  const image = {close() { this.closed = true }}
  worker.onmessage({data:image})
  assert.equal(world.dirty, true)
  assert.equal(image.closed, true)
  assert.deepEqual(images, [image,'bridge'])
  paint(world, latest)
  assert.equal(jobs.length, 2)
  assert.equal(frames.length, 0)
  worker.onmessage({data:image})
  paint(world, latest)
  assert.equal(frames.length, 1)
  assert.equal(jobs.length, 2)
  // Request a replacement while the existing view still covers the screen.
  paint(world, {x:1250,y:360})
  assert.equal(jobs.length, 3)
  assert.equal(frames.length, 2)
})
