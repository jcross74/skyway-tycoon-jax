import { platformPaint } from './vehicleLights.js'
import { riverLight } from './riverLight.js'
import { terrainBounds } from './mapExtent.js'
import { animateFountain } from './riverParks.js'
import * as T from 'three'
import { stationFlow, updatePassengers, dwell, doorDelay, doorMotion, openHalf } from './passengers.js'
import { viaduct } from './viaduct.js'
import { dispatchTime } from './dispatch.js'
import { buildCrossovers, railScale, railLevel, trackOffset, runningPaths, trainCars } from './guideways.js'
import { makeCity } from './city.js'
import { makeTrain, makeStation, openDoors } from './models.js'
import { onboard } from './ride.js'
import { passengerLens } from './hd-view.js'
import { boardView } from './scoreboard.js'
import {
  commuteWeight,
  connections,
  distance,
  eventIn,
  gameTraffic,
  pregameArrival,
  metrics,
  pathFor,
  secondsPerDay,
  serviceClock,
  trackPath,
} from './game.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const angle = (a, b) => -Math.atan2(b.z - a.z, b.x - a.x)
// Frame the foot of the stairs above the construction toolbar.
const trainViewHeight = 21

// Each route is a reversible sequence of links. Assign extensions to touching
// termini first. Branches that start mid-line get a shuttle.
export function linesFor(s) {
  const paths = [
    ['lavilla', 'jefferson', 'central', 'johnson', 'rosa'],
    ['central', 'sanmarco', 'riverplace', 'kings'],
  ]
  for (const { a, b } of s.edges.slice(7)) {
    const line = paths.find((p) => p.at(-1) === a || p[0] === a)
    if (!line) paths.push([a, b])
    else if (line[0] === a) line.unshift(b)
    else line.push(b)
  }
  return paths
}

// Distances along a hop are independent of the number of survey points.
// A car's two bogies follow the track separately as they enter a bend.
export function makeService(s, ids, alignPath) {
  let time = 0
  const hops = []
  const stops = new Map()
  for (let k = 1; k < ids.length; k++) {
    const start = ids[k - 1],
      end = ids[k]
    const edge = connections(s, start).find((e) => e.a === end || e.b === end)
    const survey = trackPath(s, edge)
    if (edge.a !== start) survey.reverse()
    // Measure the final alignment before computing timing, lanes and bogie positions.
    const path = alignPath ? alignPath(survey, start, end) : survey
    let length = 0
    const spans = []
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1],
        b = path[j],
        d = distance(a, b)
      if (d < 0.001) continue
      spans.push({ a, b, d, start: length })
      length += d
    }
    if (!spans.length) continue
    stops.set(start, time)
    const ramp = Math.min(3, length / 19)
    const travel = length / 19 + ramp
    const hop = { start, end, time, spans, length, dwell, travel, ramp, tunnel: edge.type === 'tunnel' }
    hops.push(hop)
    time += dwell + travel + dwell
  }
  // A branch that doubles back from the same end of a platform also
  // needs a crossover. Keep both cars in their berth through the reversal.
  const reverses = hops.map((hop,i) => {
    if (!i) return true
    const prev = hops[i-1].spans.at(-1), next = hop.spans[0]
    return (prev.b.x-prev.a.x) * (next.b.x-next.a.x) + (prev.b.z-prev.a.z) * (next.b.z-next.a.z) < 0
  })
  for (const [i,hop] of hops.entries()) {
    hop.lanes = runningPaths(hop, reverses[i], reverses[i+1] ?? true)
  }
  stops.set(ids.at(-1), time)
  return { time, hops, stops }
}

export function servicePose(service, clock) {
  const cycle = service.time * 2
  const lap = ((clock % cycle) + cycle) % cycle
  const outbound = lap < service.time
  const t = outbound ? lap : 2 * service.time - lap
  const hop = service.hops.findLast((h) => h.time <= t)
  const { travel, length, dwell, ramp, tunnel } = hop
  const running = t - hop.time - dwell
  const u = clamp(running, 0, travel)
  const ease = (v) => (19 * v * v) / (2 * ramp)
  const d = u < ramp ? ease(u) : u > travel - ramp ? length - ease(travel - u) : 19 * (u - ramp / 2)
  const stop = running <= 0 ? hop.start : running >= travel ? hop.end : null
  const open = clamp((Math.max(-running, running - travel) - doorDelay) / doorMotion, 0, 1)
  const doors = open * open * (3 - 2 * open)
  const lane = hop.lanes[outbound ? 0 : 1]
  const cars = trainCars(lane, d / length)
  const doorSide = running <= 0 ? lane.startSide : lane.endSide
  // Elapsed time through the same door cycle, even when the service reverses.
  const fromCenter = running <= 0 ? running + dwell : running - travel - dwell
  const doorTime = stop ? openHalf + (outbound ? fromCenter : -fromCenter) : null
  return {
    cars, doors, doorSide, doorTime, stop, hidden: tunnel && !stop,
    next: outbound ? hop.end : hop.start, from: outbound ? hop.start : hop.end,
    length, remaining: outbound ? length - d : d,
    speed: 19 * Math.min(1, u / ramp, (travel - u) / ramp),
    secondsToStop: stop ? 0 : outbound ? travel - u : u,
  }
}

export class World {
  constructor(canvas, geo, low) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: !low,
      alpha: false,
      powerPreference: 'high-performance',
    })
    const r = this.renderer
    r.setClearColor(0x96c994)
    r.shadowMap.enabled = !low
    r.shadowMap.type = T.PCFShadowMap
    r.shadowMap.autoUpdate = false
    this.scene = new T.Scene()
    this.stadium2028 = true
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 10, 26000)
    this.sky = new T.HemisphereLight(0xe5fbff, 0x80d1f1, 1.9)
    this.scene.add(this.sky)
    const sun = (this.sun = new T.DirectionalLight(0xfff3d8, 2.64))
    sun.castShadow = true
    sun.shadow.mapSize.set(4096, 4096)
    sun.shadow.normalBias = 1
    sun.shadow.bias = -0.00011
    sun.shadow.radius = 2.2
    sun.shadow.camera.near = 10
    sun.shadow.camera.far = 16500
    this.scene.add(sun, sun.target)
    const city = makeCity(this.scene, geo, low)
    this.surface = city.surface
    this.sightline = city.sightline
    this.streets = city.streets
    this.clearTracks = city.clearTracks
    this.isWater = city.isWater
    this.bridges = city.bridges
    this.network = new T.Group()
    this.scene.add(this.network)
    this.low = low
    this.resize()
    this.home(true)
    this.trains = []
    this.clock = 0
  }
  resize() {
    this.w = innerWidth
    this.h = innerHeight
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 1.75))
    this.renderer.setSize(this.w, this.h, false)
    if (this.scale) this.apply()
  }
  home(instant = false) {
    this.networkScale = null
    const stops = this.trackState?.stops
    if (stops?.some((p) => Math.hypot(p.x, p.z) > 4900)) {
      const rotation = this.fallback ? -0.65 : 0,
        pitch = this.fallback ? 0.56 : 1.18
      const co = Math.cos(rotation),
        si = Math.sin(rotation),
        st = Math.sin(pitch)
      const xs = stops.map((p) => co * p.x - si * p.z),
        zs = stops.map((p) => si * p.x + co * p.z)
      const left = Math.min(...xs),
        right = Math.max(...xs)
      const top = Math.min(...zs),
        bottom = Math.max(...zs)
      const u = (left + right) / 2,
        v = (top + bottom) / 2
      const scale = Math.min(
        (this.w - 115) / (right - left + 350),
        (this.h * 0.65) / ((bottom - top + 420) * st),
      )
      this.networkScale = scale
      this.fly({ x: co * u + si * v, z: -si * u + co * v, rotation, pitch, scale }, instant)
      return
    }
    const scale = Math.min(this.h / 2430, this.w / 4020)
    this.fly({ x: 205, z: 156, scale, rotation: -0.65, pitch: 0.56 }, instant)
  }
  closeUp(p, yaw, instant = false) {
    const rotation = this.fallback ? -0.65 : yaw - 0.4
    const pitch = !this.fallback && this.platform ? 0.72 : 0.56
    const h = trainViewHeight / Math.tan(pitch)
    this.fly(
      {
        x: p.x - Math.sin(rotation) * h,
        z: p.z - Math.cos(rotation) * h,
        scale: Math.min(27, this.w / (this.w < 720 ? 46 : 73), this.h / (this.platform ? 54 : 46)),
        rotation,
        pitch,
      },
      instant,
    )
  }
  fly(view, instant = false) {
    if (!instant && !this.reduce) {
      this.goal = view
      this.flightTime = 0
      return
    }
    this.goal = null
    Object.assign(this, view)
    this.apply()
  }
  apply() {
    const minimumPitch = this.follow === 'landmark' && this.sight?.entrance ? this.sight.pitch : .53
    this.pitch = clamp(this.pitch, minimumPitch, 1.48)
    const co = (this.co = Math.cos(this.rotation)),
      si = (this.si = Math.sin(this.rotation))
    const ct = (this.ct = Math.cos(this.pitch)),
      st = (this.st = Math.sin(this.pitch))
    // Fit the projected viewport on the terrain for normal construction.
    // A full network can span almost 50 km, even on a narrow phone.
    const { minX, maxX, minZ, maxZ } = terrainBounds
    const spanX = this.w * Math.abs(co) + (this.h * Math.abs(si)) / st
    const spanZ = this.w * Math.abs(si) + (this.h * Math.abs(co)) / st
    const terrainScale = Math.max(0.025, spanX / (maxX - minX - 80), spanZ / (maxZ - minZ - 80))
    this.minScale = this.regionMap ? 0.004 : Math.min(this.networkScale ?? Infinity, terrainScale)
    this.scale = clamp(this.scale, this.minScale, this.fallback ? 20 : 34)
    const w = this.w / this.scale / 2,
      h = this.h / this.scale / 2
    const bx = spanX / (2 * this.scale),
      bz = spanZ / (2 * this.scale)
    this.showMargin = this.regionMap || this.scale < terrainScale
    this.x = this.showMargin ? clamp(this.x, minX - bx, maxX + bx) : clamp(this.x, minX + bx, maxX - bx)
    this.z = this.showMargin ? clamp(this.z, minZ - bz, maxZ + bz) : clamp(this.z, minZ + bz, maxZ - bz)
    const cam = this.camera
    const range = Math.max(11000, (h * ct) / st + 1200)
    cam.far = Math.max(26000, 2 * range + 1000)
    cam.position.set(this.x + si * ct * range, st * range, this.z + co * ct * range)
    cam.lookAt(this.x, 0, this.z)
    Object.assign(cam, { left: -w, right: w, top: h, bottom: -h })
    cam.updateProjectionMatrix()
    const close = this.scale >= 4
    const r = close
      ? Math.ceil(Math.max(w, h / st) / 80) * 80 + 85
      : Math.ceil(Math.max(w, h / st) / 420) * 420 + 520
    if (!this.shadowAt || this.shadowAt.r !== r || distance(this.shadowAt, this) > (close ? 70 : 430)) {
      const sun = this.sun
      sun.shadow.normalBias = close ? 0.09 : 1
      sun.shadow.bias = close ? -0.000007 : -0.00011
      this.shadowAt = { x: this.x, z: this.z, r }
      sun.position.set(this.x - 4080, 5280, this.z + 3360)
      sun.target.position.set(this.x, 0, this.z)
      Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r })
      sun.shadow.camera.updateProjectionMatrix()
      this.renderer.shadowMap.needsUpdate = true
    }
    this.dirty = true
  }
  screen(p, y = 0) {
    const u = p.x - this.x,
      v = p.z - this.z
    return {
      x: this.w / 2 + this.scale * (this.co * u - this.si * v),
      y: this.h / 2 + this.scale * ((this.si * u + this.co * v) * this.st - this.ct * y),
    }
  }
  ground(x, y) {
    const a = (x - this.w / 2) / this.scale,
      b = (y - this.h / 2) / (this.scale * this.st)
    return { x: this.x + a * this.co + b * this.si, z: this.z - a * this.si + b * this.co }
  }
  zoom(factor, x = this.w / 2, y = this.h / 2) {
    this.follow = false
    this.platform = null
    const p = this.ground(x, y)
    this.goal = null
    this.scale = clamp(this.scale * factor, this.minScale, this.fallback ? 20 : 34)
    const q = this.ground(x, y)
    this.x += p.x - q.x
    this.z += p.z - q.z
    this.apply()
  }
  rebuild(s) {
    this.ridership = metrics(s)
    this.peak = serviceClock(s).peak
    this.gameTraffic = gameTraffic(s)
    this.minutes = null
    if (this.planner?.railNetwork) s = this.planner.railNetwork(s)
    this.trackState = s
    this.clearTracks?.(s)
    this.cutaway = null
    this.deck?.dispose()
    this.network.clear()
    const site = this.planner?.supportSite
    const services = linesFor(s).map((path) => makeService(s, path))
    this.deck = viaduct(this.network, s, site, builder => buildCrossovers(services, builder))
    const previous = this.stations
    this.stations = new Map()
    for (const p of s.stops) {
      const e = connections(s, p.id)[0],
        path = pathFor(s, e)
      const to = e.a === p.id ? path[1] : path.at(-2)
      const yaw = Math.atan(Math.tan(angle(p, to)))
      const station = makeStation(p.upgraded, p, yaw, site)
      if (this.scene) station.children[0].material = platformPaint(this)
      station.position.set(p.x, 0, p.z)
      station.rotation.y = yaw
      station.userData.commute = commuteWeight(p)
      station.userData.flow =
        previous?.get(p.id)?.userData.flow ?? stationFlow(this.clock, this.stations.size)
      this.stations.set(p.id, station)
      this.network.add(station)
    }
    // Aim for the peak in pregame traffic. A train already at the platform
    // when the home date starts has no time for its game-day announcement.
    // Anchor once, so upgrades and fleet changes don't reset the timetable.
    if (!this.stations.has('stadium')) this.firstGame = null
    else if (this.firstGame == null) {
      this.firstGame = this.clock - s.elapsed + eventIn(s) * secondsPerDay + pregameArrival
    }
    const assignment = services.map(() => 0)
    this.trains = []
    for (let i = 0; i < s.trains; i++) {
      let k = i
      if (i >= services.length) {
        k = 0
        for (let j = 1; j < services.length; j++)
          if (services[j].time / assignment[j] > services[k].time / assignment[k]) k = j
      }
      assignment[k]++
    }
    // Sparse fleets rotate through unstaffed branches.
    const featured = services.findIndex((service, i) => assignment[i] && service.stops.has('stadium'))
    const unit102 = featured < 0 ? 0 : assignment.slice(0, featured).reduce((a,b) => a+b, 0)
    services.forEach((service, i) => {
      const count = assignment[i]
      for (let j = 0; j < count; j++) {
        // Begin on the first fully open frame so Depart shows both exchanges.
        let first = service.time * 0.22
        if (service.stops.has('stadium'))
          first = 2 * service.time + service.stops.get('stadium') - dwell - this.firstGame
        else if (service.stops.has('lavilla')) first = 2 * service.time + service.stops.get('lavilla') - openHalf
        else if (i === 1) first = 2 * service.time - openHalf - 4
        let offset = first + (j / count) * 2 * service.time
        // At the morning opening one Southbank car is pulling out of
        // Central while its counterpart is already crossing the Acosta.
        if (i === 1 && count === 3 && j === 1) offset = service.stops.get('central') + 67
        const unit = this.trains.length
        const number = unit === unit102 ? 102 : 101 + (unit === 1 ? unit102 : unit)
        this.trains.push({ ...makeTrain(this.network, this, number), service, offset, index: i })
      }
    })
    this.services = services
    this.dirty = true
    this.update(0, 0)
    this.renderer.shadowMap.needsUpdate = true
  }
  update(dt, speed) {
    if (this.goal) {
      this.flightTime += dt
      const factor = 1 - Math.exp(-dt * 10)
      let done = true
      for (const [key, value] of Object.entries(this.goal)) {
        if (Math.abs(value - this[key]) > 0.0001 * Math.max(1, Math.abs(value))) done = false
        this[key] += (value - this[key]) * factor
      }
      // A station by the terrain edge may be visible before it can be
      // centered. Finish the flight even when apply() clamps that target.
      if (done || this.flightTime >= 1.5) this.fly(this.goal, true)
      else this.apply()
    }
    this.clock += dt * speed
    if (!this.fallback) animateFountain(this)
    this.detail?.prepare()
    this.moveBoats?.(this.reduce ? 0 : this.clock)
    this.moveTraffic?.(this.reduce ? 0 : dt * speed)
    for (const train of this.trains) {
      const { model, cars } = train
      const service =
        this.services.length > this.trains.length
          ? this.services[(train.index + Math.floor(this.clock / 70)) % this.services.length]
          : train.service
      const pose = servicePose(service, dispatchTime(this, train, service))
      const [a, b] = pose.cars
      model.position.set((a.x + b.x) / 2, 23, (a.z + b.z) / 2)
      model.rotation.y = angle(a, b)
      model.visible = !pose.hidden
      train.stop = pose.stop
      train.doorTime = pose.doorTime
      train.next = pose.next
      train.from = pose.from
      train.remaining = pose.remaining
      train.length = pose.length
      train.speed = pose.speed
      train.secondsToStop = pose.secondsToStop
      train.doors = pose.doors
      train.line = service
      train.doorSide = pose.doorSide
      const platform = this.stations.get(pose.stop)
      train.platformSide = platform ? pose.doorSide * Math.sign(Math.cos(model.rotation.y - platform.rotation.y)) : null
      openDoors(train, pose.doors)
      cars.forEach((car, i) => {
        const { x, z, yaw } = pose.cars[i]
        car.position.set(x, 23, z)
        car.rotation.y = yaw
        car.visible = !pose.hidden
      })
    }
    if (['train', 'boat', 'traffic'].includes(this.follow) && !this.goal && speed > 0) {
      const boat = this.follow === 'boat' && this.boats[this.tracking]
      const car = this.follow === 'traffic' && this.cars[this.tracking]
      const p = boat ? boat.boat.position : car || onboard(this).model.position
      const elevation = boat ? (boat.kind === 'sail' ? 16 : 8) : car ? car.y + 2 : trainViewHeight
      const h = (elevation * this.ct) / this.st
      const x = p.x - this.si * h,
        z = p.z - this.co * h
      if (Math.abs(x - this.x) + Math.abs(z - this.z) > 0.001) {
        this.x = x
        this.z = z
        this.apply()
      }
    }
    this.streetLens = passengerLens(this)
    if (speed || this.dirty || !this.walkers) updatePassengers(this)
  }
  riverCamera() {
    const lens = (this.lens ??= new T.PerspectiveCamera(46, 1, 1, 4850))
    // Follow a passing train over the center span. Ease back to a wider
    // downtown composition when the train leaves the river.
    const onSpan = this.trains.filter((t) => t.index === 1 && t.model.visible)
    const center = { x: -339, z: 465 }
    const train = onSpan.reduce(
      (best, t) => (distance(center, t.model.position) < distance(center, best) ? t.model.position : best),
      { x: Infinity, z: Infinity },
    )
    const amount = this.reduce ? 0 : 1 - T.MathUtils.smoothstep(distance(center, train), 110, 225)
    const x = amount ? center.x + (train.x - center.x) * amount : center.x
    const z = amount ? center.z + (train.z - center.z) * amount : center.z
    const ratio = this.w / this.h
    const pan = -0.417 - (0.16 * (z - center.z)) / 150
    const d = (73 + 118 * (1 - amount)) * Math.max(1, 1.17 / ratio)
    lens.position.set(x + d * Math.sin(pan), 35 + 8 * (1 - amount), z + d * Math.cos(pan))
    lens.lookAt(x, 26, z)
    lens.setViewOffset(this.w, this.h, -this.w * (ratio > 1.2 ? 0.013 : 0), -this.h * 0.146, this.w, this.h)
    return lens
  }
  // Start on the rear coach and follow the shout forward to the platform.
  // The regular camera is untouched, so leaving the ride cancels the shot.
  coachView() {
    const { train, amount, platform } = this.fanShot
    const outbound = train.line.stops.get(train.next) > train.line.stops.get(train.from)
    const rear = train.cars[outbound ? 0 : 1].position
    const front = train.cars[outbound ? 1 : 0].position
    const centre = train.model.position
    const station = this.stations.get('stadium')
    const stationYaw = station.rotation.y
    // Settle on the open section between the station sign and the canopy
    // once the front car reaches it. At higher speeds it can still be far away.
    const settle = 1 - T.MathUtils.smoothstep(distance(front, station.position), 10, 35)
    const side = Math.sign((front.x - station.position.x) * Math.sin(stationYaw) +
      (front.z - station.position.z) * Math.cos(stationYaw)) || 1
    const focusX = T.MathUtils.lerp(front.x, station.position.x - 4 * railScale * Math.cos(stationYaw), settle)
    const focusZ = T.MathUtils.lerp(front.z, station.position.z + 4 * railScale * Math.sin(stationYaw), settle)
    const reach = side * (6 + trackOffset * settle) * railScale
    const aimX = T.MathUtils.lerp(rear.x, focusX + reach * Math.sin(stationYaw), platform)
    const aimZ = T.MathUtils.lerp(rear.z, focusZ + reach * Math.cos(stationYaw), platform)
    const x = T.MathUtils.lerp(centre.x, aimX, amount)
    const z = T.MathUtils.lerp(centre.z, aimZ, amount)
    const y = T.MathUtils.lerp(trainViewHeight, railLevel(27.2 - platform), amount)
    // Pick the nearer side of the final approach and hold it through bends.
    const yaw = stationYaw - 0.16
    const rotation = this.rotation + amount * Math.atan(Math.tan(yaw - this.rotation))
    const pitch = T.MathUtils.lerp(this.pitch, 0.36 + 0.12 * platform, amount)
    const scale = Math.min(34, this.w / (24 + 18 * platform), this.h / 16) / railScale
    return { x, y, z, rotation, pitch, scale: this.scale * (scale / this.scale) ** amount }
  }
  supporterCamera() {
    const { board } = this.fanShot
    const { x, y, z, rotation, pitch, scale } = board ? boardView(this, board) : this.coachView()
    const co = Math.cos(rotation), si = Math.sin(rotation), st = Math.sin(pitch), ct = Math.cos(pitch)
    Object.assign(this.fanShot, { rotation, pitch, co, si, st, ct })
    const lens = (this.fanLens ??= this.camera.clone())
    lens.copy(this.camera)
    lens.zoom = scale / this.scale
    lens.position.set(x + 11000 * ct * si, y + 11000 * st, z + 11000 * ct * co)
    lens.lookAt(x, y, z)
    lens.updateProjectionMatrix()
    return lens
  }
  draw() {
    // Open the camera sightline during the chant without replacing either
    // video board. The train and the crowd keep their place on the clock.
    this.scene.userData.stadiumDesign?.(this.stadium2028, !!this.fanShot?.board || this.boardCutaway)
    const camera = this.fanShot ? this.supporterCamera() : this.follow === 'river' ? this.riverCamera() : this.streetLens || this.camera
    if (this.dirty && this.trackState && !this.goal) {
      const { rotation, pitch, co, si, st, ct } = this.fanShot || this
      const train = this.follow === 'train' ? onboard(this) : null
      const station = this.stations.get(this.platform || train?.stop)
      // Look across the street at a low marquee using the train camera's
      // temporary cutaway. Leaving the close-up restores the opposite block.
      const entrance = this.follow === 'landmark' && this.sight?.entrance
      const vehicle = entrance || (this.follow === 'traffic' ? this.cars[this.tracking] : train?.model.position)
      const subject = this.streetLens ? null : station || vehicle
      const last = this.cutaway
      if (
        last?.subject !== subject ||
        (subject &&
          (last.rotation !== rotation ||
            last.pitch !== pitch ||
            (!station && distance(last, vehicle) > 9)))
      ) {
        const view = subject && {
          station,
          vehicle: station ? null : vehicle,
          width: train ? 30 : 13,
          co, si, st, ct,
        }
        if (this.clearTracks(this.trackState, view)) this.renderer.shadowMap.needsUpdate = true
        this.cutaway = { subject, rotation, pitch, x: vehicle?.x, z: vehicle?.z }
      }
    }
    this.renderer.localClippingEnabled = this.follow === 'traffic' && !this.goal && !this.streetLens
    if (this.renderer.localClippingEnabled) {
      const car = this.cars[this.tracking]
      this.sightline.normal.set(-this.si, 0, -this.co)
      this.sightline.constant = this.si * car.x + this.co * car.z - 4
    }
    if (this.dirty) this.streets(this)
    // Initialise the map water before the close-up layer swaps in its own
    // material. A direct link to a ride can be the game's very first draw.
    if (this.trackState) this.atmosphere ??= riverLight(this, this.surface)
    this.detail?.update(camera)
    if (this.trackState) this.atmosphere(camera)
    if (!this.detail?.render(camera)) this.renderer.render(this.scene, camera)
    this.dirty = false
  }
}
