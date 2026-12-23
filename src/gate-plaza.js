// Older cities may have a station at the original site north of the plaza.
export function hasGatePlaza(city) {
  return !!city?.stops.some(s => s.id === 'stadium' && Math.hypot(s.x - 2030, s.z - 205) < 5)
}

// The proposed south entrance shares its axis with the last 111 m of
// guideway. Local +x faces Daily's Place and +y faces East Bay Street.
export function gatePlaza(ctx) {
  ctx.save()
  ctx.translate(2030, 205)
  ctx.rotate(Math.atan2(9, 111))
  ctx.setLineDash([])
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'

  const shell = '#f6dfb7', sand = '#e7c59a', brick = '#bd8061', teal = '#477f78'
  function stroke(width, color) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function fill(color) {
    ctx.fillStyle = color
    ctx.fill()
  }
  function outline(points) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
    ctx.closePath()
  }
  function disc(x, y, radius, color) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    fill(color)
  }

  // The broad walk northeast meets Gate 1. The narrower walk stays west
  // of the columns, ending flush with the angled sidewalk on East Bay.
  outline([
    [-19, -37], [19, -37], [25, -31], [25, -26],
    [45, -39], [49, -31], [25, -15], [25, 31], [19, 37],
    [-4, 37], [-7, 40], [-7, 175], [-15, 173.2], [-15, 40],
    [-18, 37], [-19, 37], [-25, 31], [-25, -31],
  ])
  stroke(1.15, '#989b79')
  stroke(0.82, shell)
  fill(sand)
  ctx.save()
  ctx.clip()
  // Saw cuts line up with the station apron. Wide terracotta courses
  // mark each end of the platform in the same colors as the stair trim.
  ctx.beginPath()
  for (let i = -9; i <= 18; i++) {
    const x = 2.793 * i
    ctx.moveTo(x, -40)
    ctx.lineTo(x, x < -7 && x > -15 ? 176 : 38)
  }
  for (let i = -14; i <= 63; i++) {
    const y = 2.793 * i
    ctx.moveTo(y > 38 ? -15 : -26, y)
    ctx.lineTo(y > 38 ? -7 : 50, y)
  }
  stroke(0.068, '#c59976')
  for (const sign of [-1, 1]) {
    ctx.fillStyle = brick
    ctx.fillRect(-25, sign * 30.7 - 0.55, 50, 1.1)
    ctx.fillStyle = shell
    ctx.fillRect(-25, sign * 30.7 - 0.22, 50, 0.44)
  }
  ctx.beginPath()
  for (const sign of [-1, 1]) {
    ctx.moveTo(-11 + sign * 3.23, 36)
    ctx.lineTo(-11 + sign * 3.23, 176)
    ctx.moveTo(21 + sign * 2, -18 + sign * 3)
    ctx.lineTo(49 + sign * 2, -36 + sign * 3)
  }
  stroke(0.78, shell)
  stroke(0.28, teal)
  ctx.restore()

  // A shell and glazed-tile sunburst at each turn in the pedestrian route.
  for (const [x, y] of [[21, -18], [-11, 33.5]]) {
    disc(x, y, 3.63, shell)
    disc(x, y, 3.32, teal)
    disc(x, y, 3.02, shell)
    ctx.save()
    ctx.translate(x, y)
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8)
      outline([[-0.28, 1.29], [0, i % 2 ? 2.1 : 2.97], [0.28, 1.29]])
      fill(i % 2 ? brick : teal)
    }
    disc(0, 0, 1.31, '#e5a046')
    ctx.restore()
  }

  // Clipped hedge beds frame the open stair landings and leave the
  // pavement between the lifts and the two walks free for crowds.
  for (const [x, start, end] of [[-23, -26, -10], [-23, 9, 26], [23, -9, 6], [23, 14, 26]]) {
    ctx.beginPath()
    ctx.moveTo(x, start)
    ctx.lineTo(x, end)
    ctx.lineCap = 'round'
    stroke(3.4, '#ad896c')
    stroke(3.05, shell)
    stroke(2.5, '#427457')
    for (let y = start; y <= end; y += 1.65) {
      disc(x - 0.17, y, 0.94, '#6a9957')
      disc(x + 0.37, y - 0.31, 0.55, '#98b95f')
      disc(x - 0.51, y + 0.36, 0.2, '#edba57')
    }
  }
  ctx.restore()
}
