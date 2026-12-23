// Small parts for the street-level models. As in landmarks.js, +z faces
// the street, and the final two measurements of a box are base and roof.
const paper = 0xfff6db, ink = 0x153b50, teal = 0x167976, blue = 0x38758d
export function arrivalKit(kit) {
  const { block, disk, beam, terrace, sign, wall, cap, point, both } = kit
  function box(x, z, width, depth, base, roof, color) {
    block(width, depth, base, roof, color, { x, z })
  }
  function walk(x, z, u, v, width = 3, y = .32, color = 0xf3debc) {
    beam([x, y, z], [u, y, v], width, .14, color)
  }
  function tree(x, z, h = 9) {
    disk(x, z, h * .055, 0, h * .64, 0x865e41, 6)
    const ring = (r, y) => Array.from({length:8}, (_, i) => {
      const a = i * Math.PI / 4 + x
      return point(x + Math.cos(a) * h * r, y * h, z + Math.sin(a) * h * r)
    })
    wall(ring(.26, .4), ring(.52, .68), 0x318259)
    wall(ring(.52, .68), ring(.29, 1), 0x559d45)
    cap(ring(.29, 1), 0x76b54a)
  }
  function hall(x, z, w, d, h, label, accent = teal, body = 0xf6deb4) {
    const face = z + d / 2, step = (h - 1.2) / Math.max(1, Math.floor(h / 4))
    box(x, z, w, d, 0, h, body)
    for (let y = .55; y < h - 1.3; y += step) {
      box(x, z, w + .14, d + .14, y, y + step * .72, blue)
      box(x, z, w + .65, d + .65, y + step * .72, y + step * .72 + .28, paper)
    }
    for (const side of both) {
      for (let i = -w / 2 + .6; i <= w / 2; i += 5)
        box(x + i, z + side * d / 2, .6, .8, .1, h, body)
      box(x + side * w * .17, face + .8, 1, 2.6, 0, h * .71, accent)
    }
    box(x, z, w + 1, d + 1, h - .5, h, paper)
    box(x, z, w - 1, d - 1, h, h + .12, 0xa6b4ae)
    box(x, face + .5, w * .29, 1, .1, h * .55, ink)
    box(x, face + 1.4, w * .43, 3.6, h * .46, h * .46 + .44, accent)
    if (label) sign(label, x, h * .75, face + 1.12, w * .76, Math.min(h * .26, 4), 0, paper, accent)
  }
  function shops(x, z, w, d, label, accent = teal) {
    const n = Math.max(3, Math.floor(w / 10) | 1)
    const a = w / n, face = z + d / 2 - 3
    box(x, z, w, d, 0, .38, paper)
    box(x, z - 1.5, w, d - 3, .38, 7.35, 0xf4c899)
    box(x, z - 1.5, w - 1.2, d - 4.2, 7.35, 7.48, 0xa8ad99)
    for (let i = 0; i < n; i++) {
      const u = x + a * (i - n / 2 + .5)
      const trim = i % 2 ? accent : 0xc35c39
      box(u, face, a - .8, .35, .38, 4.65, blue)
      box(u, face + .23, 2.1, .22, .38, 3.25, ink)
      box(u - a / 2 + .36, face + 2, .7, .7, .38, 4.7, paper)
      for (let j = -2; j <= 2; j++) {
        const xx = u + j * a / 5
        beam([xx,5.1,face],[xx,4.3,face+2.8],a/5,.34,j % 2 ? paper : trim)
      }
      box(u, face - 1.1, a, 2.3, 6.97, i % 2 ? 7.8 : 7.55, trim)
    }
    box(x, face - .58, w * .48, 1.5, 5.6, 9, paper)
    if (label) sign(label, x, 7.25, face + .23, w * .46, 2.6, 0, paper, accent)
  }
  function bus(x, z, label, color = teal) {
    terrace(x, z, 24, 9, 1.3, 0, 0, .3, 0xadb6b3)
    box(x, z - 2, 24, 5, .31, .58, 0xe3d9c5)
    box(x, z + .3, 24, .28, .58, .63, 0xffbe31)
    for (const i of [-7,0,7]) {
      box(x+i, z-3, .4, .4, .56, 4.5, ink)
      box(x+i, z-2, 2.8, .75, .6, 1.12, 0xc1683e)
    }
    terrace(x, z - 2.6, 17, 3.6, .6, 0, 4.4, .4, color)
    sign(label, x, 4, z - .73, 10, 1.5, 0, paper, color)
    const u = x - 2, v = z + 2.46
    terrace(u, v, 12, 2.66, .48, 0, .88, 3.12, paper)
    terrace(u, v, 12.08, 2.73, .44, 0, 2.08, 1.56, ink)
    terrace(u, v, 12.11, 2.74, .4, 0, 1, .9, color)
    box(u, v, 4.5, 1.8, 4, 4.27, 0xa4b9b8)
    for (const side of both) {
      for (let j=-4;j<6;j+=1.6) box(u+j,v+side*1.37,.1,.08,2,3.74,paper)
      for (const j of [-3.7,3.65]) {
        const b = v + side * 1.39
        beam([u+j-.13,1.08,b],[u+j+.13,1.08,b],.45,1.46,ink)
        box(u+j,b,.82,.2,.53,1.58,ink)
        box(u+j,b,.45,.26,.84,1.29,0xc0c8bf)
      }
    }
    box(x+9, z-.6, .23, .23, .5, 4.45, ink)
    sign('BUS', x+9, 4, z-.45, 2, 1.25, 0, paper, color)
  }
  function court(x,z,w,d) {
    box(x,z,w,d,0,.36,0x298d79)
    box(x,z,w*.78,d*.82,.36,.39,0x25739e)
    for(const side of both) {
      box(x+side*w*.39,z,.15,d*.83,.39,.43,paper)
      box(x,z+side*d*.41,w*.79,.15,.39,.43,paper)
      for(const i of [-.5,0,.5]) box(x+w*i,z+side*d*.5,.18,.18,.2,3,ink)
      box(x,z+side*d*.5,w,.15,2.85,3,ink)
    }
    box(x,z,.15,d*.6,.39,.43,paper)
    box(x,z,w*.9,.14,.43,1.3,ink)
    box(x,z,w*.9,.17,1.3,1.4,paper)
  }
  return { ...kit, box, walk, tree, hall, shops, bus, court }
}
