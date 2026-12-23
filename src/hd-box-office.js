import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { project } from './service-map.js'

// Match the two plaza axes and paving elevations in arenaDistrict.js.
function plaza(lat, lon, u, v, y) {
  const { x, z } = project(lat, lon)
  const c = Math.cos(0.267),
    s = Math.sin(0.267)
  return [x + c * u - s * v, y, z + s * u + c * v]
}

function lightbox(venue, service, accent) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#102835'
  ctx.fillRect(0, 0, 512, 128)
  ctx.fillStyle = accent
  ctx.fillRect(0, 119, 512, 9)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff8e6'
  ctx.font = 'bold 30px Arial, sans-serif'
  ctx.fillText(venue, 256, 36, 480)
  ctx.font = 'bold 72px Arial, sans-serif'
  ctx.fillText(service, 256, 103, 480)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  // Keep the printed face clear of the case on long approach shots.
  return new MeshBasicMaterial({ map, polygonOffset: true, polygonOffsetUnits: -2 })
}

export function boxOffices(w, geo, props) {
  if (!props?.booth) return () => {}
  const group = new Group()
  group.name = 'Sports district box offices'
  group.visible = false
  w.scene.add(group)
  const { windowLight, cityReflection } = w.scene.userData
  const shell = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.19,
    roughness: 0.51,
    envMap: cityReflection ?? null,
  })
  const glass = new MeshStandardMaterial({
    color: 0x547787,
    roughness: 0.135,
    envMap: cityReflection ?? null,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  })
  const stone = new MeshLambertMaterial({ color: 0xd9c9b3 })
  const casing = new MeshLambertMaterial({ color: 0x26323a })
  const box = new BoxGeometry(),
    face = new PlaneGeometry(3.2, 0.8)
  const signs = []
  function office(venue, service, accent, position, yaw = -0.267) {
    const site = new Group()
    site.name = venue
    site.position.fromArray(position)
    site.rotation.y = yaw
    group.add(site)
    const floor = new Mesh(box, stone)
    floor.scale.set(4.5, 0.1, 4.5)
    floor.position.set(0, -0.05, 0)
    floor.receiveShadow = true
    const booth = new Mesh(props.booth, shell)
    booth.castShadow = booth.receiveShadow = true
    site.add(floor, booth)
    if (props.boothGlass) site.add(new Mesh(props.boothGlass, glass))

    // Seat the metal case across the front lip of the Pro Racer canopy.
    const back = new Mesh(box, casing)
    back.scale.set(3.27, 0.86, 0.18)
    back.position.set(0, 3.59, 1.97)
    const lettering = lightbox(venue, service, accent)
    const sign = new Mesh(face, lettering)
    sign.position.set(0, 3.59, 2.065)
    site.add(back, sign)
    signs.push(lettering)
  }
  // Between the benches facing the arena and between the brick entrance arches.
  office('VYSTAR ARENA', 'TICKETS', '#4cbaca', plaza(30.32559513, -81.6450234, 26, 56, 0.605))
  office('JUMBO SHRIMP', 'TICKETS', '#e56152', plaza(30.32522543, -81.64283931, -4, 90.8, 0.72))
  // southwestGate in dailysPlace.js. Sit on the 14 cm apron alongside
  // the stairs, between the gate marker and the line of bollards.
  const a = 1.26,
    x = 14.3,
    z = 14.9
  const gate = [2077 + x * Math.cos(a) - z * Math.sin(a), 0.16, 183 + x * Math.sin(a) + z * Math.cos(a)]
  office('EVERBANK STADIUM', 'WILL CALL', '#d1a64b', gate, -a)

  return function update(camera) {
    const eye = camera?.isOrthographicCamera ? w : camera?.position
    group.visible = !!eye
    if (!eye) return
    const dusk = windowLight?.value ?? 0
    glass.envMapIntensity = shell.envMapIntensity = 0.72 - 0.61 * dusk
    group.children.forEach((site, index) => {
      site.visible = (eye.x - site.position.x) ** 2 + (eye.z - site.position.z) ** 2 < 225 ** 2
      signs[index].color.setScalar(0.77 + 0.55 * dusk)
    })
  }
}
