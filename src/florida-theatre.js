// East Forsyth entrance. The signature is drawn in the plane of the
// channel letters, so both the glass and its halo turn with the marquee.
export function theatreArt(text, aspect) {
  if (text === 'WELCOME TO FLORIDA THEATRE' || text === 'FLORIDA THEATRE') return theatreDisplay(text, aspect)
  if (text === 'JAZZ' || text === 'CINEMA') return poster(text, aspect)
  if (text !== 'Florida' && text !== 'Marquee bulbs') return
  const face = document.createElement('canvas')
  face.width = 1536
  face.height = Math.round(face.width / aspect)
  const c = face.getContext('2d')
  if (text === 'Marquee bulbs') {
    c.fillStyle = '#1b2024'
    c.fillRect(0, 0, face.width, face.height)
    const r = face.height / 9
    for (let row = 0; row < 4; row++) {
      for (let x = r * (1.5 + row%2 * 1.3); x < face.width - r; x += 2.6*r) {
        const y = face.height * (row + .5) / 4
        c.beginPath()
        c.arc(x, y, r * .83, 0, Math.PI*2)
        c.fillStyle = '#c5c4ba'
        c.fill()
      }
    }
    return face
  }

  c.scale(face.width/578, face.height/158)
  const tubes = new Path2D(
    'M52 39 L55 21 Q102 32 144 19 C108 56 110 105 76 129 Q42 151 14 125 ' +
    'M75 79 L123 73 ' +
    'M120 137 C168 136 234 76 205 37 C183 10 140 149 190 135 Q207 132 224 119 ' +
    'M267 91 C249 62 204 131 238 133 C265 136 277 93 263 85 ' +
    'M266 92 Q284 105 311 80 L329 94 C287 145 335 145 370 88 ' +
    'M373 85 C341 145 381 140 407 112 M381 59 l4 -7 ' +
    'M450 90 C421 60 388 133 422 131 C449 128 454 67 473 36 ' +
    'M473 36 C449 90 412 167 495 112 ' +
    'M536 90 C512 59 473 130 510 131 C533 132 533 106 546 84 ' +
    'M546 84 Q520 157 565 115')
  c.lineCap = 'square'
  c.lineJoin = 'round'
  function stroke(width, ink) {
    c.lineWidth = width
    c.strokeStyle = ink
    c.stroke(tubes)
  }
  c.save()
  c.translate(-4, 5)
  stroke(19, '#58202c')
  c.restore()
  stroke(18, '#9a242b')
  stroke(14, '#b44845')
  stroke(10, '#efd6c4')
  stroke(6, '#a43e35')
  stroke(3, '#ffe8d6')
  return face
}

function theatreDisplay(text, aspect) {
  const face = document.createElement('canvas')
  face.width = 768
  face.height = Math.round(face.width / aspect)
  const c = face.getContext('2d')
  const w = face.width, h = face.height
  c.textAlign = 'center'
  c.fillStyle = '#e4edff'
  c.fillRect(0,0,w,h)
  c.fillStyle = '#1c274a'
  if (text.startsWith('WELCOME')) {
    c.font = 'bold 65px Arial'
    c.fillText('WELCOME TO THE',w/2,h*.25,w*.83)
    c.font = '900 98px Arial'
    c.fillText('FLORIDA THEATRE',w/2,h*.58,w*.96)
    c.fillRect(0,h*.73,w,h*.27)
    c.fillStyle = '#fff8dc'
    c.font = 'bold 44px Arial'
    c.fillText('JACKSONVILLE   •   EST. 1927',w/2,h*.91)
  } else {
    c.font = 'bold 86px Arial'
    c.fillText('FloridaTheatre.com',w/2,h*.77,w*.95)
  }
  c.fillStyle = '#2c386c55'
  for (let y = 0; y < h; y+=7) c.fillRect(0,y,w,2)
  return face
}

// Fictional programs keep the lobby cases distinct without advertising
// a real performance on the simulation's service date.
function poster(text, aspect) {
  const face = document.createElement('canvas')
  const w = face.width = 216, h = face.height = Math.round(w/aspect)
  const c = face.getContext('2d')
  const jazz = text === 'JAZZ'
  c.fillStyle = jazz ? '#11405b' : '#891f3d'
  c.fillRect(0,0,w,h)
  c.fillStyle = jazz ? '#f38d42' : '#f3ac75'
  c.beginPath()
  c.arc(w/2,h*.44,91,0,Math.PI*2)
  c.fill()
  c.fillStyle = '#132236'
  for (let i=0; i<16; i++) {
    const height = 28 + (i*37)%95
    c.fillRect(i*14,h*.66-height,14,height)
  }
  c.fillStyle = '#fff1cf'
  c.textAlign = 'center'
  c.font = 'bold 24px Arial'
  c.fillText('FLORIDA THEATRE',w/2,h*.115,w*.87)
  c.font = 'italic bold 80px Georgia'
  c.fillText(text,w/2,h*.85,w*.9)
  c.fillRect(18,h*.92,w-36,4)
  return face
}

export function addTheatreEntrance({block, beam, sign, disk, both}) {
  const ink = 0x21232d, cream = 0xffe6bd, brass = 0xdb995a
  // Local coordinates face north. The center of the canopy is 23 m
  // west of the auditorium's center, opposite the ticket booth.
  const box = (x, z, width, depth, base, top, tint) =>
    block(width, depth, base, top, tint, {x: x - 23, z})
  const line = (x1, y1, x2, y2, z, size, color) =>
    beam([x1-23, y1, z], [x2-23, y2, z], size, size, color)

  // Triplets of dark windows, limestone piers and gold diamond reliefs.
  box(0,-16.98,16,.22,4.1,19.1,0xdebca1)
  for (const x of [-6.9, -5.25, -.91, .91, 5.25, 6.9]) box(x,-17.19,.33,.4,4.2,19,cream)
  for (const center of [-3.14,3.14]) {
    for (const dx of [-1.27,0,1.27]) {
      const x = center + dx
      for (const y of [6.5,10.7,14.9]) {
        box(x,-17.2,1.16,.28,y,y+2.83,ink)
        box(x,-17.37,.98,.08,y+.16,y+2.62,0x443c41)
        box(x,-17.42,1.09,.08,y+1.76,y+1.85,ink)
        box(x,-17.27,1.25,.32,y+2.93,y+4.12,cream)
        box(x,-17.45,1.11,.06,y+3.02,y+4.04,0x41667a)
        for (const side of both) {
          line(x-.54,y+3.53,x,y+3.53+side*.5,-17.51,.09,cream)
          line(x+.54,y+3.53,x,y+3.53+side*.5,-17.51,.09,cream)
        }
        box(x,-17.53,.4,.09,y+3.32,y+3.73,brass)
      }
    }
  }

  // Recessed bronze doors, ticket booth, glazed poster cases and bollards.
  box(0,-17,15,.91,.08,5.54,0x393139)
  for (const side of both) {
    for (const x of [1.82,3.18,4.54]) {
      box(side*x,-17.48,1.31,.13,.18,3.65,0x986341)
      box(side*x,-17.57,1.18,.1,.56,3.48,0x152530)
      for (let i=1; i<=3; i++) box(side*x,-17.65,1.18,.05,.54+i*.72,.59+i*.72,brass)
      box(side*x,-17.65,.043,.06,.56,3.46,brass)
    }
    box(6.34*side,-17.52,1.96,.47,0,4.1,ink)
    box(6.34*side,-17.79,1.75,.12,.56,3.48,brass)
    box(6.34*side,-17.88,1.56,.1,.66,3.38,0x172d4a)
    sign(side === 1 ? 'JAZZ' : 'CINEMA', -23+6.34*side, 2.06, -17.96, 1.43, 2.53, Math.PI, cream)
  }
  box(0,-17.82,2.36,1.23,0,3.7,0x554237)
  box(0,-18.47,2.13,.12,1.17,3.26,0x3d5760)
  for (const x of [-.99,-.48,.48,.99]) box(x,-18.56,.06,.1,1.22,3.28,brass)
  box(0,-18.54,2.17,.1,2.89,3.25,0xffe690)
  box(0,-18.57,1.08,.14,1.22,1.94,0x181e27)
  box(0,-18.56,2.47,.36,1.08,1.23,brass)
  box(0,-17.55,15.33,.4,3.65,5.27,0xb28262)
  sign('FLORIDA THEATRE', -23, 4.36, -17.82, 6.7, 1.06, Math.PI, ink, cream)
  for (let i=-4; i<=4; i++) {
    disk(-23 + i*1.97, -22.01, .23, .1, .74, 0x576374, 10)
    disk(-23 + i*1.97, -22.01, .17, .74, .91, ink, 10)
  }

  // Suspended pink channel sign, with paired rods and a full return of
  // lamps along both ends. The letters rise above the top of the fascia.
  box(0,-19.33,15.9,5.02,5.21,5.82,ink)
  box(0,-21.6,15.78,.37,5.8,7.18,0xff9983)
  for (let i=-5; i<=5; i++) box(i*1.41,-21.81,.035,.07,5.81,7.15,0x934442)
  sign('Florida', -23, 6.97, -21.94, 9.73, 2.52, Math.PI, cream)
  sign('Marquee bulbs', -23, 5.52, -21.89, 15.84, .53, Math.PI, cream)
  for (const side of both) {
    for (const x of [2.15,6.75])
      beam([-23+side*x,9.26,-17.4],[-23+side*x,6.7,-21.55],.07,.07,ink)
    sign('FT', -23+side*6.17, 6.5, -21.88, 1.24, 1.05, Math.PI, cream)
    box(side*7.87,-19.65,.34,4.25,5.87,7.98,ink)
    sign('WELCOME TO FLORIDA THEATRE',-23+side*8.07,6.94,-19.65,4.14,1.83,side*Math.PI/2,ink,0xe4e8ff)
    sign('Marquee bulbs',-23+side*7.99,5.52,-19.33,5.02,.53,side*Math.PI/2,cream)
  }
  for (let i=-13; i<=13; i++) box(i*.57,-19.61,.29,4.13,5.13,5.22,0xffe690)
}
