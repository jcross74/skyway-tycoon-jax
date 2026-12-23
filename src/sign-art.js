// Local artwork also works in the offline map baker. See STATION-GUIDE.md
// for the sources. Ordinary signs still work if one of the images is missing.
const files = {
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
  } else {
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
