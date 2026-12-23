import * as T from 'three'
import { riverLight } from '../src/riverLight.js'
import { World } from '../src/world.js'
import { newGame } from '../src/game.js'
import { cityPlanner } from '../src/routing.js'
import { loadScoreboard } from '../src/scoreboard.js'
import { loadSignArt } from '../src/sign-art.js'
import { loadFleet } from '../src/models.js'
import { addBoats, loadBoats } from '../src/boats.js'
import { addTraffic } from '../src/cars.js'

export async function createRide() {
  const [geo] = await Promise.all([
    fetch('/geo.json').then((r) => r.json()),
    loadFleet(),
    loadScoreboard(),
    loadSignArt(),
    loadBoats(),
  ])
  const w = new World(document.querySelector('canvas'), geo, false)
  addBoats(w)
  addTraffic(w, geo.roads)
  const city = newGame()
  w.planner = cityPlanner(geo, city, w.isWater)
  w.rebuild(city)
  w.fly({ x: -440, z: 280, rotation: -0.6, pitch: 0.6, scale: 0.75 }, true)
  const { renderer, scene } = w
  // A northbound service passes on the far guideway over the Acosta.
  const train = w.trains.find((v) => v.service === w.services[1])
  const north = w.trains.find((v) => v.service === train.service && v !== train)
  const featured = w.trains.find(v => v.number === 102)
  featured.number = train.number
  train.number = 102
  train.offset = 0
  const start = 63.35
  north.offset = 2 * (train.service.time - start - 6)
  w.trains = w.trains.filter((v) => {
    const show = v.service !== train.service || v === train || v === north
    for (const item of v.cars) item.visible = show
    return show
  })
  const camera = new T.PerspectiveCamera(30, 16 / 9, 1, 5400)
  w.follow = 'river'
  w.gold = 0.75
  w.sun.color.set(0xffe6ba)
  const atmosphere = riverLight(w, w.surface)
  let prior = 0
  return (f) => {
    // Keep the lens clear of the FEC truss and stop before the Southbank
    // buildings pass between the camera and the guideway.
    const time = start + f * 12
    w.clock = time
    w.update(0, 0)
    w.moveTraffic((f - prior) * 12)
    prior = f
    const p = train.model.position
    const yaw = -0.015 - 0.67 * f
    const d = 56 + 37 * f
    const height = 5 + 6 * f
    camera.position.set(p.x + d * Math.sin(yaw), 25 + height, p.z + d * Math.cos(yaw))
    camera.fov = 31 + 11 * f
    camera.lookAt(p.x, 25, p.z)
    camera.setViewOffset(w.w, w.h, -w.w * (0.1 + 0.056 * f), -w.h * (0.103 + 0.045 * f), w.w, w.h)
    atmosphere(camera)
    renderer.render(scene, camera)
    return renderer.domElement.toDataURL('image/jpeg', 0.98)
  }
}
