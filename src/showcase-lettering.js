import * as T from 'three'
import { signArtwork } from './sign-art.js'

// One texture and one draw per block for roof letters and street signs. Capture the active site's axes while the building is laid out.
export function signBatch(scene, point, name = 'Central • Bay and Water Street signs') {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const positions = [],
    uv = [],
    indices = []
  const rows = new Map()
  function sign(text, x, y, z, width, height, facing = 0, back = '#132837', ink = '#fff9e8') {
    if (!rows.has(text)) {
      if (rows.size >= 8) throw new RangeError('Sign sheet full for ' + name)
      const row = rows.size
      rows.set(text, row)
      ctx.save()
      ctx.translate(0, 128 * row + 4)
      ctx.beginPath()
      ctx.rect(0, 0, 1024, 120)
      ctx.clip()
      // Reuse the existing EverBank lettering, excluding the stadium suffix.
      const art = text === 'EverBank' && signArtwork('EverBank Stadium', 2500 / 216)
      if (art) {
        ctx.drawImage(art, 0, 0, art.width * 0.581, art.height, 0, 0, 1024, 120)
        ctx.globalCompositeOperation = 'source-in'
        ctx.fillStyle = '#123e8d'
        ctx.fillRect(0, 0, 1024, 120)
      } else {
        if (back) {
          ctx.fillStyle = back
          ctx.fillRect(0, 0, 1024, 120)
        }
        ctx.fillStyle = ink
        ctx.font = 'bold 88px Arial'
        ctx.textAlign = 'center'
        ctx.translate(512, 0)
        ctx.scale(888 / ctx.measureText(text).width, 1)
        ctx.fillText(text, 0, 91)
      }
      ctx.restore()
    }
    const start = positions.length / 3
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const offset = (u - 0.5) * width
      positions.push(
        ...point(x + Math.cos(facing) * offset, y + (v - 0.5) * height, z - Math.sin(facing) * offset),
      )
      uv.push(u, 1 - (rows.get(text) * 128 + 5 + 118 * (1 - v)) / 1024)
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  function finish() {
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    const boards = new T.Mesh(geometry, new T.MeshBasicMaterial({ map, alphaTest: 0.32 }))
    boards.name = name
    scene.add(boards)
  }
  return { sign, finish }
}
