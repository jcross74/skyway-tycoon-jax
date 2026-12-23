import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, SRGBColorSpace,
} from 'three'

// Light fixtures follow the sign, including its tilt and side of the building.
// All of the projected light uses a single depth-tested batch. No point lights,
// per-frame canvas blurs or full-screen bloom on the train and street map.
const systems = new WeakMap()
const warm = [1, .76, .42], cool = [.56, .83, 1]
const profiles = {
  neon: { brightness: .98, glow: 1.7, tint: [1, .29, .08] },
  bulbs: { brightness: 1, glow: 1.58, tint: [1, .48, .14] },
  display: { brightness: .87, glow: .94, tint: cool },
  board: { brightness: 1, glow: .56, tint: cool },
  letters: { brightness: .77, glow: .88, tint: cool },
  marquee: { brightness: .82, glow: .85, tint: warm },
  stone: { brightness: .56, glow: .28, tint: warm },
  plaque: { brightness: .54, glow: .36, tint: warm },
}

function treatment(panel) {
  const { name, position } = panel
  if (name === 'Jaguars video board') return profiles.board
  if (name === 'Florida') return profiles.neon
  if (name === 'Marquee bulbs') return profiles.bulbs
  if (name === 'FT' || name === 'JAZZ' || name === 'CINEMA' || name === 'WELCOME TO FLORIDA THEATRE') return profiles.plaque
  if (name === 'CSX' || name === 'GO JAGS') return profiles.display
  if (name === 'EWU' || name === 'JACKSONVILLE UNIVERSITY' || name === 'FSCJ KENT') return profiles.stone
  if (name === 'FOUR SEASONS' || name === 'SIP' || name === 'S I P' ||
    /THEATRE|THEATER|SAN MARCO|JACK RABBITS/.test(name)) return profiles.marquee
  if (panel.material.map.name || position.y > 7) return profiles.letters
  return profiles.plaque
}

// Downsample the painted artwork once. Opaque dark fascia and empty margins
// carry little or no light. Preserve the hues of saturated strokes such as
// the red Ameris lion, the blue EverBank icon and the yellow CSX letters.
function lightMask(ctx, panel, tile, profile) {
  const { width, height, pad } = tile
  const w = width - 2 * pad, h = height - 2 * pad
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(panel.material.map.image, pad, pad, w, h)
  const pixels = ctx.getImageData(pad, pad, w, h)
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    if (profile === profiles.neon || profile === profiles.bulbs) {
      for (let j = 0; j < 3; j++) data[i+j] = 255 * profile.tint[j]
      data[i+3] *= Math.min(1, Math.max(0, (r-65)/100))
      continue
    }
    const max = Math.max(r, g, b)
    const strength = Math.min(1, Math.max(0, (max - 103) / 139))
    const saturation = (max - Math.min(r, g, b)) / 255
    const tint = profile.tint
    const mix = Math.min(1, saturation * 2.1)
    data[i] *= mix + (1 - mix) * tint[0]
    data[i + 1] *= mix + (1 - mix) * tint[1]
    data[i + 2] *= mix + (1 - mix) * tint[2]
    data[i + 3] *= strength
  }
  ctx.putImageData(pixels, pad, pad)
}

function bakeTile(atlas, scratch, tile) {
  const { x, y, width, height, pad, panel, profile } = tile
  const h = height - 2 * pad
  lightMask(scratch, panel, tile, profile)
  atlas.save()
  atlas.translate(x, y)
  atlas.beginPath()
  atlas.rect(1, 1, width - 2, height - 2)
  atlas.clip()
  atlas.globalCompositeOperation = 'lighter'
  // A tight halo follows each stroke. A wider, fainter reflection reaches
  // the surrounding mullions and the metal border of the light box.
  const layers = profile === profiles.neon ? [[.024,.68],[.07,.58],[.2,.35]] : [[.052,.55],[.19,.48]]
  for (const [blur, gain] of layers) {
    atlas.filter = 'blur(' + Math.max(.9, blur * h) + 'px)'
    atlas.globalAlpha = profile.glow * gain
    atlas.drawImage(scratch.canvas, 0, 0, width, height, 0, 0, width, height)
  }
  // Hold the exposure on large white fields. Otherwise light from the
  // surround fills in fine dark lines like the roof in the Daily's mark.
  atlas.save()
  atlas.beginPath()
  atlas.rect(pad, pad, width - 2 * pad, h)
  atlas.clip()
  atlas.globalCompositeOperation = 'destination-out'
  atlas.globalAlpha = profile === profiles.neon || profile === profiles.bulbs ? .1 : .92
  atlas.filter = 'blur(' + Math.max(1, .074 * h) + 'px)'
  atlas.drawImage(scratch.canvas, 0, 0, width, height, 0, 0, width, height)
  atlas.restore()
  atlas.filter = 'none'
  atlas.globalAlpha = 1
  // A monument is lit from below. Two grazing pools pick out the lettering
  // without turning the limestone or brick into a glowing screen.
  if (profile === profiles.stone || profile === profiles.plaque) {
    const count = Math.max(1, Math.round((width - pad * 2) / (h * 2.1)))
    for (let i = 0; i < count; i++) {
      const cx = pad + (width - pad * 2) * (i + .5) / count
      const cy = height - pad
      const wash = atlas.createRadialGradient(cx, cy, 0, cx, cy, h * 1.05)
      wash.addColorStop(0, 'rgba(255,218,146,.39)')
      wash.addColorStop(.48, 'rgba(255,209,138,.19)')
      wash.addColorStop(1, 'rgba(255,194,93,0)')
      atlas.fillStyle = wash
      atlas.fillRect(0, 0, width, height - pad * .8)
    }
  }
  atlas.restore()
}

export function installSignLights(scene) {
  const panels = scene.userData.signPanels
  if (!panels?.length || systems.has(scene)) return
  const faces = [...panels, ...scene.children.filter(m => m.name === 'Jaguars video board')]
  const atlas = document.createElement('canvas')
  atlas.width = 2048
  const tiles = new Map(), colors = new Map()
  let x = 0, y = 0, row = 0, maxWidth = 0
  for (const panel of faces) {
    const map = panel.material.map
    const profile = treatment(panel)
    if (!colors.has(profile)) colors.set(profile, new Color())
    panel.material.color = colors.get(profile)
    if (tiles.has(map)) continue
    const h = map.name || profile === profiles.display || profile === profiles.neon ? 48 : 24
    const { width, height } = panel.geometry.parameters
    const pad = Math.ceil(h * .67)
    const tw = Math.round(h * width / height) + pad * 2, th = h + pad * 2
    if (x + tw > atlas.width) {
      x = 0
      y += row
      row = 0
    }
    tiles.set(map, { panel, x, y, width:tw, height:th, pad, profile })
    x += tw
    row = Math.max(row, th)
    maxWidth = Math.max(maxWidth, tw)
  }
  atlas.height = y + row
  const ctx = atlas.getContext('2d', {alpha:false})
  const scratch = document.createElement('canvas')
  scratch.width = maxWidth
  scratch.height = 128
  const mask = scratch.getContext('2d', {willReadFrequently:true})
  for (const tile of tiles.values()) bakeTile(ctx, mask, tile)

  const positions = [], uvs = []
  const quad = (panel) => {
    const t = tiles.get(panel.material.map)
    const {width, height} = panel.geometry.parameters
    const px = width / (t.width - 2 * t.pad), py = height / (t.height - 2 * t.pad)
    const {x, y, z} = panel.position
    const dx = Math.cos(panel.rotation.y), dz = -Math.sin(panel.rotation.y)
    for (const [u,v] of [[0,1],[1,1],[1,0],[0,1],[1,0],[0,0]]) {
      const along = (u - .5) * t.width * px
      positions.push(x + dx * along - dz * .04, y + (.5 - v) * t.height * py, z + dz * along + dx * .04)
      uvs.push((t.x + t.width * u) / atlas.width, 1 - (t.y + t.height * v) / atlas.height)
    }
  }
  // Put the alternating CSX messages at opposite ends of the vertex buffer.
  // Switching the displayed range never draws both halos or uploads a texture.
  const switches = scene.userData.csx || []
  for (const { normal } of switches) quad(normal)
  for (const panel of faces) if (panel.name !== 'CSX' && panel.name !== 'GO JAGS') quad(panel)
  const count = positions.length / 3
  for (const { game } of switches) quad(game)

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  const map = new CanvasTexture(atlas)
  map.colorSpace = SRGBColorSpace
  const mesh = new Mesh(geometry, new MeshBasicMaterial({
    map, transparent: true, depthWrite: false, blending: AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    clippingPlanes: panels[0].material.clippingPlanes,
  }))
  mesh.name = 'Sign lighting'
  mesh.visible = false
  mesh.renderOrder = 2
  scene.add(mesh)
  systems.set(scene, {mesh, colors, switches, count})
}

export function updateSignLights(scene, night) {
  const system = systems.get(scene)
  if (!system) return
  const {mesh, colors, switches, count} = system
  for (const [profile, color] of colors) color.setScalar(1 - night * (1 - profile.brightness))
  mesh.visible = night > .001
  mesh.material.opacity = night
  mesh.geometry.setDrawRange(switches[0]?.game.visible ? switches.length * 6 : 0, count)
}
