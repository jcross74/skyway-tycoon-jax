import * as T from 'three'

// Local metres parallel to the last surveyed block of the CSX access road.
// The western driveway returns around the end of the raised ramp.
const heading = Math.atan2(29, 105)
const c = Math.cos(heading),
  s = Math.sin(heading)
export function inParking(x, z) {
  const u = (x + 566) * c + (z + 56) * s
  const v = (z + 56) * c - (x + 566) * s
  return (
    (u > 19 && u < 103 && v > 7 && v < 54) ||
    (u > -10 && u < 26 && v > -3 && v < 28) ||
    (u > 88 && u < 102 && v > -2 && v <= 7)
  )
}

export function parking(scene) {
  const lot = new T.Group()
  lot.name = 'Northbank visitor parking'
  lot.position.set(-566, 0.125, -56)
  lot.rotation.y = -heading
  scene.add(lot)

  // Paint the stall lines, concrete edges and car contact shadows together.
  const canvas = document.createElement('canvas')
  canvas.width = 1792
  canvas.height = 896
  const ctx = canvas.getContext('2d')
  ctx.setTransform(16, 0, 0, 16, 160, 0)
  ctx.fillStyle = '#56585a'
  ctx.fillRect(23, 12, 76, 38)
  ctx.lineJoin = 'round'
  for (const [width, color] of [
    [9.4, '#b2b0a7'],
    [8.4, '#515256'],
  ]) {
    const apron = ctx.createLinearGradient(0, 0, 0, 13)
    apron.addColorStop(0, '#28292b')
    apron.addColorStop(0.37, '#303337')
    apron.addColorStop(0.7, color)
    ctx.strokeStyle = apron
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(10, 0)
    ctx.bezierCurveTo(-5, 0, -5, 21.5, 10, 21.5)
    ctx.lineTo(32, 21.5)
    ctx.moveTo(94, 0)
    ctx.lineTo(94, 40.5)
    ctx.lineTo(27, 40.5)
    ctx.lineTo(27, 21.5)
    ctx.lineTo(94, 21.5)
    ctx.stroke()
  }
  ctx.fillRect(23, 12, 76, 38)
  const trim = []
  const piece = (x, y, z, w, h, d, color) => trim.push([x, y, z, w, h, d, color])
  for (const v of [12, 50]) {
    piece(61, 0.09, v, 76, 0.18, 0.29, 0xb2aca1)
    ctx.fillStyle = '#a9a397'
    ctx.fillRect(23, v - 0.18, 76, 0.36)
  }

  let seed = 4415
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const cars = ['Sedan', 'Utility', 'Pickup'].map((name) => {
    const vehicle = scene.getObjectByName(name + 'Distance')
    if (!vehicle) return null
    const mesh = new T.InstancedMesh(vehicle.geometry, vehicle.material, 80)
    mesh.count = 0
    mesh.castShadow = mesh.receiveShadow = true
    lot.add(mesh)
    return mesh
  })
  const color = new T.Color(),
    mat = new T.Matrix4()
  const paint = [0x39404b, 0xdadae3, 0x3f5575, 0x9c3124, 0xe5dfcc, 0xa0afbd, 0x272934, 0x4b6365]
  const pitch = 2.9
  for (const [row, v] of [15.1, 27.95, 34.05, 46.9].entries()) {
    const side = row % 2 === 0 ? -1 : 1
    for (let i = 0; i <= 20; i++) {
      const u = 31.9 + i * pitch
      ctx.fillStyle = '#e8e3cd'
      ctx.fillRect(u - 0.064, v - 2.89, 0.128, 5.78)
      if (i === 20) continue
      const x = u + pitch / 2
      piece(x, 0.065, v + side * 2.22, 1.8, 0.13, 0.22, 0xaaa69e)
      if (random() > 0.65) continue
      const car = cars[Math.floor(random() * 3)]
      if (!car) continue
      const px = x + (random() - 0.5) * 0.26,
        pz = v + (random() - 0.5) * 0.38
      mat.makeRotationY((random() > 0.22 ? 1 : -1) * side * Math.PI * 0.5 + (random() - 0.5) * 0.104)
      mat.setPosition(px, 0.003, pz)
      car.setMatrixAt(car.count, mat)
      car.setColorAt(car.count++, color.setHex(paint[Math.floor(random() * paint.length)]))
      ctx.fillStyle = 'rgba(16,16,18,.44)'
      ctx.fillRect(px - 1.1, pz - 2.47, 2.2, 4.94)
    }
  }
  ctx.fillStyle = '#d6d0bd'
  ctx.fillRect(31.9, 30.94, 58, 0.12)
  // Two raised end islands separate the parking rows from the aisles.
  for (const u of [31.2, 90.6]) {
    piece(u, 0.08, 31, 1.13, 0.16, 12, 0xb4afa0)
    piece(u, 0.17, 31, 0.9, 0.04, 11.6, 0x60584a)
    piece(u, 3.54, 31, 0.126, 7.08, 0.126, 0x444346)
    piece(u, 7.15, 31, 0.46, 0.18, 1.38, 0x484a50)
    for (const d of [-1, 1]) piece(u, 7.04, 31 + d * 0.44, 0.41, 0.057, 0.41, 0xfbe8b9)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const ground = new T.Mesh(
    new T.PlaneGeometry(112, 56),
    new T.MeshStandardMaterial({
      map,
      alphaTest: 0.4,
      roughness: 0.91,
    }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(46, 0, 28)
  ground.receiveShadow = true
  lot.add(ground)
  const curb = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), trim.length)
  trim.forEach(([x, y, z, w, h, d, tint], i) => {
    curb.setMatrixAt(i, mat.makeScale(w, h, d).setPosition(x, y, z))
    curb.setColorAt(i, color.setHex(tint))
  })
  curb.castShadow = curb.receiveShadow = true
  lot.add(curb)
}
