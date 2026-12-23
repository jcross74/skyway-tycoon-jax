import * as T from 'three'

// One glass batch with views into the dining room, the upper floor and
// vacant bays. The storefronts share the ride's reflection probe.
export function glazing(scene, point) {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 512
  const ctx = sheet.getContext('2d')
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.translate((i % 2) * 256, i > 1 ? 256 : 0)
    ctx.beginPath()
    ctx.rect(0, 0, 256, 256)
    ctx.clip()
    const lit = i <= 1
    const shade = ctx.createLinearGradient(0, 0, 0, 255)
    shade.addColorStop(0, '#131c22')
    shade.addColorStop(0.55, lit ? '#403330' : '#40505c')
    shade.addColorStop(1, '#1c2426')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 256, 256)
    for (let k = 0; k < 14; k++) {
      ctx.fillStyle = k % 3 ? '#0c14164d' : '#0a14185c'
      ctx.fillRect(7 + k * 19, 0, 4, 210)
    }
    if (lit) {
      for (const x of [53, 181]) {
        const y = x > 80 ? 80 + i * 8 : 58 + i * 13
        ctx.fillStyle = '#120f11'
        ctx.fillRect(x - 1, 0, 2, y)
        const halo = ctx.createRadialGradient(x, y, 1, x, y, 45)
        halo.addColorStop(0, '#fff4ba')
        halo.addColorStop(0.16, '#ffbc60e0')
        halo.addColorStop(1, '#ff994000')
        ctx.fillStyle = halo
        ctx.fillRect(x - 46, y - 46, 92, 92)
        ctx.fillStyle = '#ffeaca'
        ctx.beginPath()
        ctx.ellipse(x, y, 8, 4, 0, 0, 7)
        ctx.fill()
      }
      ctx.fillStyle = '#683928'
      ctx.fillRect(0, 141, 256, 31)
      ctx.fillStyle = '#261e1c'
      ctx.fillRect(0, 173, 256, 86)
      for (const x of [18, 157]) {
        ctx.fillStyle = '#b09878'
        ctx.fillRect(x, 164, 88, 7)
        ctx.fillStyle = '#40241b'
        ctx.fillRect(x - 8, 161, 27, 58)
        ctx.fillStyle = '#ecd7b3'
        ctx.fillRect(x + 44, 150, 4, 14)
      }
    } else {
      ctx.fillStyle = '#17212aab'
      ctx.fillRect(0, 208, 256, 48)
      for (let j = 0; j < 8; j++) {
        ctx.fillStyle = '#91908a50'
        ctx.fillRect(0, j * 4, 256, 3)
      }
    }
    ctx.restore()
  }
  const positions = [],
    uv = [],
    index = []
  let variant = 0
  function window(x, z, y, width, height, lit = false) {
    const tile = variant++ % 2
    const base = positions.length / 3
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      positions.push(...point(x + (u - 0.5) * width, y + v * height, z))
      uv.push(tile * 0.5 + 0.012 + 0.476 * u, (lit ? 0.5 : 0) + 0.012 + 0.476 * v)
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  function finish() {
    const tex = new T.CanvasTexture(sheet)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    const m = new T.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xfff5e8,
      emissiveIntensity: 0.6,
      roughness: 0.147,
      metalness: 0.32,
      envMapIntensity: 1.06,
      userData: { roadFinish: true },
    })
    const mesh = new T.Mesh(g, m)
    mesh.name = 'East Bay • dining room glazing'
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  return { window, finish }
}

// Use fully modelled static cars when looking down the block from the curb.
// Reuse all the traffic materials, geometry and wheel measurements.
export function curbside(scene, assets, point, turn) {
  if (!assets) return
  const tint = [0xd9d8d5, 0x262d31, 0x7e322a]
  const { radius, track, axle } = assets.getObjectByName('SedanPaint').userData
  const lod = new T.LOD(),
    foreground = new T.Group()
  lod.name = 'East Bay • curbside'
  lod.position.set(...point(42, 0, -7.76))
  const transforms = [28, 42, 57].map((x) => {
    const p = new T.Vector3(...point(x, 0.091, -7.76)).sub(lod.position)
    return new T.Matrix4().makeRotationY(-turn + Math.PI).setPosition(p)
  })
  for (const type of ['SedanPaint', 'SedanTrim', 'SedanCabin', 'SedanGlass', 'Wheel', 'SedanDistance']) {
    const source = scene.getObjectByName(type)
    const wheels = type === 'Wheel'
    const part = new T.InstancedMesh(source.geometry, source.material, wheels ? 12 : 3)
    part.castShadow = source.castShadow
    part.receiveShadow = true
    part.renderOrder = source.renderOrder
    let k = 0
    for (const [i, mat] of transforms.entries()) {
      if (wheels) {
        for (const a of [-1, 1])
          for (const side of [-1, 1]) {
            const local = new T.Matrix4().makeRotationY(side === 1 ? 0 : Math.PI)
            local.scale(new T.Vector3(radius, radius, radius)).setPosition(a * axle, radius, side * track)
            part.setMatrixAt(k++, mat.clone().multiply(local))
          }
      } else {
        part.setMatrixAt(i, mat)
        if (source.instanceColor) part.setColorAt(i, new T.Color(tint[i]))
      }
    }
    if (type === 'SedanDistance') lod.addLevel(part, 110)
    else foreground.add(part)
  }
  lod.addLevel(foreground, 0)
  scene.add(lod)
}
