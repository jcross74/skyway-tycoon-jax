import * as T from 'three'

// Tower signs are original small-format interpretations for the ride.
// Both faces share one canvas and material per tenant.
function letters(scene, name, width, height, draw) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = Math.round((768 * height) / width)
  draw(c.getContext('2d'), c.height)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const plate = new T.PlaneGeometry(width, height)
  const ink = new T.MeshBasicMaterial({ map, alphaTest: 0.27 })
  return (x, y, z, yaw) => {
    const sign = new T.Mesh(plate, ink)
    sign.name = name
    sign.position.set(x, y, z)
    sign.rotation.y = yaw
    scene.add(sign)
  }
}

export function prudential({
  site,
  box,
  profile,
  logo,
  offsetRing,
  glass,
  masonry,
  metal,
  pale,
  offwhite,
  slate,
  limestone,
  scene,
}) {
  const both = [-1, 1]
  // 841 Prudential. 1955 limestone slab, 309 ft including the service cap.
  // https://dtjax.com/poi/eight-forty-one/
  // https://www.jaxdailyrecord.com/news/2026/feb/12/southbank-medical-pavilion-in-downtown-jacksonville-placed-on-the-market/
  // https://www.jaxdailyrecord.com/news/2017/nov/16/one-call-signs-approved-should-go-up-in-january/
  const x0 = -331,
    z0 = 843,
    angle = -0.893
  site(x0, z0, 56, angle)
  const stone = 0xe6e3dd
  const baptist = letters(scene, 'Baptist Health', 13, 12, (ctx) => {
    ctx.textAlign = 'center'
    ctx.font = 'bold 142px Georgia'
    ctx.fillStyle = '#102744'
    ctx.fillText('BAPTIST', 384, 530)
    ctx.fillText('HEALTH', 384, 672)
    ctx.strokeStyle = '#1e4a97'
    ctx.lineWidth = 55
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.moveTo(232, 240)
      ctx.lineTo(232, 69)
      ctx.lineTo(380, 69)
      ctx.stroke()
      ctx.translate(384, 185)
      ctx.rotate(Math.PI / 2)
      ctx.translate(-384, -185)
    }
  })
  // The shorter clinical wing reaches east toward the FEC, leaving a
  // continuous limestone elevation above the recessed glass entrance.
  box(160, 32, 0, 0.48, limestone, { x: -1 })
  box(123, 33, 0.48, 7.2, 0x89969a, { x: 12, floors: 1 })
  box(65, 37, 7.2, 32.3, offwhite, { x: 46, z: 5, floors: 7, skin: masonry })
  box(66, 38, 32.3, 33.2, stone, { x: 46, z: 5 })
  box(45, 19, 33.2, 36, limestone, { x: 46, z: 5 })
  box(56, 29, 0, 12, stone, { x: -54, z: -5, floors: 3, skin: masonry })
  box(57, 30, 12, 12.6, pale, { x: -54, z: -5 })
  box(62, 36, 0, 85.8, offwhite, { floors: 21, skin: masonry })
  for (let i = 1; i <= 21; i++) {
    const y = (i * 85.8) / 21
    box(62.32, 36.28, y - 1.18, y, stone)
  }
  for (let i = -8; i <= 8; i++) box(0.31, 36.44, 0, 86, stone, { x: i * 3.5 })
  for (const s of both) {
    box(2.4, 23, 0, 94.2, stone, { x: s * 30 })
    for (let i = -4; i <= 4; i++)
      box(0.13, 2.47, 4, 94, [0xdddcd6, 0xe6e4e1, 0xe3e1d9][(i + 4) % 3], { x: s * 31.21, z: i * 2.5 })
    for (let i = 1; i < 22; i++) box(0.17, 22.9, 4.08 * i, 4.08 * i + 0.065, 0xbcbab4, { x: s * 31.24 })
    const u = s * 31.48
    baptist(x0 + u * Math.cos(angle), 86.45, z0 + u * Math.sin(angle), (s * Math.PI) / 2 - angle)
    logo('One Call', 23.3, 5.34, 0, 90, s * 11.83, s > 0 ? 0 : Math.PI)
    box(18, 6, 5.24, 5.61, stone, { x: 51, z: 20 * s + 3 })
    for (const d of both) box(0.48, 0.48, 0.44, 5.3, metal, { x: 51 + 7.6 * d, z: 22 * s + 3 })
  }
  box(62.3, 23.3, 85.8, 94.2, stone)
  box(62.8, 23.7, 93.92, 94.37, pale)
  for (let i = -6; i <= 6; i++) box(0.14, 23.52, 86, 93.9, 0xc8c5bd, { x: i * 4.7 })

  // Bradford Allen identifies the separate seven and nineteen storey
  // buildings. The single mapped footprint also contains their skybridge.
  // https://bradfordallen.com/701-san-marco-completes-phase-one-renovation/
  // https://www.jaxdailyrecord.com/news/2026/mar/30/on-the-downtown-horizon-haskell-sign-permits-in-review-for-southbank-hq/
  // https://www.jaxdailyrecord.com/news/2025/aug/14/ddrb-grants-approval-for-two-illuminated-haskell-signs-on-southbank/
  site(-36, 757, 101, 0)
  site(0, 0, 0, 0)
  const east = [
    [-31, 757],
    [-10, 736],
    [-3, 743],
    [3, 736],
    [10, 743],
    [23, 729],
    [38, 744],
    [45, 737],
    [67, 758],
    [46, 779],
    [38, 772],
    [24, 786],
    [18, 780],
    [-31, 780],
  ]
  const west = [
    [-138, 758],
    [-117, 737],
    [-110, 744],
    [-97, 730],
    [-83, 744],
    [-76, 737],
    [-62, 751],
    [-62, 780],
    [-90, 780],
    [-97, 786],
    [-111, 772],
    [-117, 779],
  ]
  function wing(outline, floors, top) {
    const rim = offsetRing(outline, 0.26)
    profile(offsetRing(outline, -1.23), 0.3, 8.9, 0x92bfc5, { floors: 2, skin: glass })
    profile(offsetRing(outline, 0.85), 0, 0.3, limestone)
    profile(outline, 8.9, top, 0x94c7cf, { floors: floors - 2 })
    for (let i = 0; i <= floors - 2; i++) {
      const y = 8.9 + ((top - 8.9) * i) / (floors - 2)
      profile(rim, y - 0.51, y, pale, { cover: false })
      profile(offsetRing(outline, 0.36), y - 0.13, y, offwhite, { cover: false })
    }
    for (const [x, z] of outline) box(0.42, 0.42, 0.3, 8.9, pale, { x, z })
    profile(rim, top, top + 0.69, pale)
  }
  wing(west, 7, 31.7)
  wing(east, 19, 82.6)
  // Silver panel cores are turned 45 degrees to the street grid.
  function core(x, z, yaw, w, d, base, top) {
    site(x, z, 0, yaw)
    box(w, d, base, top, 0xd9dce0)
    for (let i = base + 1.55; i < top; i += 1.55) box(w + 0.08, d + 0.08, i, i + 0.039, 0xa6acb1)
    for (let i = 1; i < 9; i++) box(0.063, d + 0.12, base, top, 0xafb5bc, { x: w * (i / 9 - 0.5) })
    box(w + 0.28, d + 0.28, top - 0.33, top, pale)
  }
  core(-106.5, 747.5, -Math.PI / 4, 20, 24, 0, 38)
  core(-11.5, 755.5, -Math.PI / 4, 29.7, 25.6, 0, 93.9)
  core(47.5, 759.5, -Math.PI / 4, 29.7, 25.6, 0, 93.9)
  const haskell = letters(scene, 'Haskell', 22.75, 5.72, (ctx, h) => {
    ctx.fillStyle = '#126aa5'
    ctx.fillRect(0, 0, h, h)
    ctx.fillStyle = 'white'
    for (const x of [34, 122]) ctx.fillRect(x, 26, 35, 141)
    ctx.fillRect(57, 78, 83, 34)
    ctx.fillStyle = '#192126'
    ctx.font = 'bold 119px Arial'
    ctx.fillText('HASKELL', h + 19, 139, 548)
  })
  haskell(-20.76, 88.2, 746.24, (-3 * Math.PI) / 4)
  haskell(56.76, 88.2, 768.76, Math.PI / 4)
  // The lobby spans San Marco Boulevard above the carriageway.
  site(0, 0, 0, 0)
  box(33, 18, 8, 18.7, 0xabc0c7, { x: -46.5, z: 767, floors: 2 })
  for (const y of [8, 12.9, 18.2]) box(33, 18.7, y, y + 0.91, offwhite, { x: -46.5, z: 767 })
  for (const x of [-73, -16]) {
    box(17, 5.5, 4.46, 4.88, pale, { x, z: 780.6 })
    for (let j = -4; j <= 4; j++) box(0.135, 0.28, 0.3, 4.46, metal, { x: x + 1.68 * j, z: 778.83 })
    for (const s of both) box(0.38, 0.38, 0.3, 4.46, metal, { x: x + 7.7 * s, z: 782.83 })
    box(18, 5, 0.08, 0.27, limestone, { x, z: 781 })
  }
}
