// Local artwork also works in the offline map baker. See STATION-GUIDE.md
// for the sources. Ordinary signs still work if one of the images is missing.
const files = {
  'RAM': 'ram-market.png',
  'Cummer Museum': 'ram-cummer.png',
  'CUMMER GALLERY OF ART': 'ram-inscription.svg',
  'FIRST WATCH': 'west-first-watch.svg',
  'BURGERFI': 'west-burgerfi.svg',
  'THE FRESH MARKET': 'west-fresh-market.svg',
  'ZUNZIBAR': 'west-zunzibar.png',
  'MAYDAY': 'west-mayday.png',
  'YMCA': 'west-ymca.svg',
  'Mellow Mushroom': 'av-mellow.svg',
  'Brick Restaurant': 'av-brick.svg',
  'Biscottis': 'av-biscottis.png',
  'The Blue Fish': 'av-bluefish.svg',
  'The Fox': 'av-fox.svg',
  'Sushiko': 'av-sushiko.svg',
  'Southern Grounds': 'av-grounds.png',
  'The Happy Cake Shop': 'av-happy.png',
  'Josephine': 'av-josephine.png',
  'MOJO No. 4': 'av-mojo.svg',
  'Shores': 'av-shores.svg',
  FT: 'florida-theatre.svg',
  CSX: 'csx.svg',
  VyStar: 'vystar.svg',
  'Ameris Bank': 'ameris.png',
  TARGET: 'target.svg',
  WALMART: 'walmart.svg',
  'EverBank Stadium': 'everbank.png',
  'DAILY’S PLACE': 'dailys.png',
  'FOUR SEASONS': 'four-seasons.svg',
  JAGUARS: '/jaguars.svg',
  'JACKSONVILLE UNIVERSITY': 'ju.png',
  UNF: 'unf.svg',
  UF: 'uf.svg',
  EWU: 'ewu.png',
  FSCJ: 'fscj.png',
}
const art = new Map()

export function loadSignArt() {
  return Promise.all(Object.entries(files).map(async ([name, file]) => {
    const image = new Image()
    image.src = file.startsWith('/') ? file : '/signs/' + file
    try {
      await image.decode()
      art.set(name, prepare(name, image))
    } catch {
      console.warn('Using the lettered sign for ' + name)
    }
  }))
}

// The existing team SVG includes square margins. Use the same bounds as
// the end-zone boards. The Jacksonville residences artwork also carries
// sales copy, so use just the tree and the Four Seasons lettering at the
// hotel. Lay them side by side to fit the two long architectural bands.
function prepare(name, image) {
  if (name !== 'JAGUARS' && name !== 'FOUR SEASONS') return image
  const face = document.createElement('canvas')
  const ctx = face.getContext('2d')
  if (name === 'JAGUARS') {
    face.width = 860
    face.height = 654
    ctx.drawImage(image, 33, 88, 430, 327, 0, 0, 860, 654)
  } else {
    face.width = 1056
    face.height = 180
    ctx.drawImage(image, 190, 0, 106, 144, 0, 0, 132.5, 180)
    ctx.drawImage(image, 31, 151, 424, 44, 166, 44, 886, 92)
  }
  return face
}

// Keep the mark's proportions on the different fascia sizes. The bank's
// print artwork has a white ground. Lift the ink coverage from the green
// channel to retain antialiased contours on the illuminated reverse sign.
function silhouette(image, color, bank) {
  const face = document.createElement('canvas')
  face.width = 960
  face.height = Math.round(face.width * image.height / image.width)
  const ctx = face.getContext('2d')
  ctx.drawImage(image, 0, 0, face.width, face.height)
  if (bank) {
    const pixels = ctx.getImageData(0, 0, face.width, face.height)
    const data = pixels.data
    for (let i = 0; i < data.length; i += 4) {
      data[i + 3] = Math.min(255, (255 - data[i + 1]) * 1.22)
    }
    ctx.putImageData(pixels, 0, 0)
  }
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, face.width, face.height)
  if (bank) {
    ctx.fillStyle = '#ff4853'
    ctx.fillRect(0, 0, face.width * .22, face.height)
  }
  return face
}

export function signArtwork(name, aspect, ink, backing) {
  if (name === 'Cummer banner') {
    // Stack the two words at the space in the horizontal museum mark.
    const wordmark = art.get('Cummer Museum')
    if (!wordmark) return
    const canvas = document.createElement('canvas')
    canvas.width = 504
    canvas.height = Math.round(504 / aspect)
    const c = canvas.getContext('2d')
    c.drawImage(wordmark, 0, 0, 504, 118, 0, 0, 504, 118)
    c.drawImage(wordmark, 540, 0, 484, 118, 0, 139, 484, 118)
    c.globalCompositeOperation = 'source-in'
    c.fillStyle = ink
    c.fillRect(0, 0, 504, canvas.height)
    return canvas
  }
  if (name === 'WINSTON FAMILY YMCA') {
    // Individual channel letters on the curved fitness wing.
    const canvas = document.createElement('canvas')
    canvas.height = 156
    const w = canvas.width = Math.round(canvas.height * aspect)
    const c = canvas.getContext('2d')
    c.font = 'bold 136px Arial, sans-serif'
    c.letterSpacing = '6px'
    c.textAlign = 'center'
    c.shadowOffsetY = 4
    c.shadowColor = '#14252b66'
    c.fillStyle = ink
    c.fillText(name, w / 2, 128, w * .986)
    return canvas
  }
  if (name === 'RIVERSIDE ARTS MARKET') {
    const canvas = document.createElement('canvas')
    canvas.height = 192
    const w = canvas.width = Math.round(canvas.height * aspect)
    const c = canvas.getContext('2d')
    c.textAlign = 'center'
    c.fillStyle = '#f9bf27'
    c.fillRect(0, 0, w, canvas.height)
    c.fillStyle = ink
    c.font = 'bold 43px Arial, sans-serif'
    c.letterSpacing = '2px'
    c.fillText('HOME OF THE', w / 2, 40)
    for (const x of [w / 2 - 410, w / 2 + 190]) c.fillRect(x, 24, 220, 3)
    c.font = '900 112px Arial, sans-serif'
    c.fillText(name, w / 2, 132, w * .96)
    c.font = 'bold 45px Arial, sans-serif'
    c.letterSpacing = '5px'
    c.fillText('SATURDAYS 10 AM TO 3 PM', w / 2, 181)
    return canvas
  }
  const ballpark = name === 'VyStar Ballpark'
  const campus = name.startsWith('FSCJ ') ? name.slice(5) : ''
  const key = ballpark ? 'VyStar' : campus ? 'FSCJ' : name
  const image = art.get(key)
  if (!image) return
  const screen = name === 'CSX'
  const tinted = screen || key === 'VyStar' || key === 'Ameris Bank' || key === 'FOUR SEASONS'
  const face = tinted ? silhouette(image, ink, name === 'Ameris Bank') : image
  const canvas = document.createElement('canvas')
  const h = canvas.height = Math.min(Math.round(2048 / aspect), aspect < 2.5 ? 384 : 192)
  const w = canvas.width = Math.round(h * aspect)
  const ctx = canvas.getContext('2d')
  if (backing) {
    ctx.fillStyle = backing
    ctx.fillRect(0, 0, w, h)
  }
  const markWidth = ballpark ? .5 * w : campus ? Math.min(w * .58, h * 4.62) : w
  const scale = Math.min(markWidth * (ballpark || campus ? .94 : .98) / face.width,
    h * (screen || key === 'FSCJ' ? .86 : .93) / face.height)
  const width = face.width * scale, height = face.height * scale
  const x = (markWidth - width) / 2, y = (h - height) / 2
  ctx.save()
  if (screen) {
    ctx.shadowBlur = h * .065
    ctx.shadowColor = '#ffba334c'
  } else if (!['RAM', 'Cummer Museum', 'CUMMER GALLERY OF ART', 'YMCA'].includes(key)) {
    // Printed marks and the already engraved museum name need no second edge.
    ctx.shadowOffsetY = h * .025
    ctx.shadowColor = '#041a36'
  }
  ctx.drawImage(face, x, y, width, height)
  ctx.restore()
  if (campus) {
    ctx.fillStyle = ink
    ctx.fillRect(markWidth, .16 * h, .018 * h, .68 * h)
    ctx.font = 'bold ' + Math.round(.55 * h) + 'px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(campus, (markWidth + w) / 2, .7 * h, w - markWidth - .36 * h)
  }
  if (ballpark) {
    ctx.font = 'bold 108px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = ink
    ctx.fillText('BALLPARK', w * .74, h * .7, w * .47)
  }
  if (screen) {
    // A subtle LED grille resolves only at close range. Mipmaps blend
    // the rows into a solid colour as the train pulls away.
    ctx.fillStyle = '#03162730'
    for (let i = 0; i < h; i += 4) ctx.fillRect(0, i, w, 1)
    for (let i = 0; i < w; i += 4) ctx.fillRect(i, 0, 1, h)
  }
  return canvas
}
