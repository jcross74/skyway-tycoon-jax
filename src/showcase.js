import * as T from 'three'
import { landmarkShot } from './showcase-views.js'
import { newGame } from './game.js'
import { makeService, servicePose } from './world.js'
import { fairCrossing } from './showcase-alignment.js'
import { buildBridge } from './showcase-bridge.js'
import { buildSkyline } from './showcase-skyline.js'
import { sunset, lightRiver } from './showcase-light.js'
import { loadExpress } from './showcase-train.js'
import { buildBanks } from './showcase-bank.js'
import { loadCars } from './showcase-traffic.js'
import { platforms } from './showcase-platform.js'
import { preloadCommuters } from './commuter.js'
import { createIntercom } from './intercom.js'
import { createRideSound } from './ride-sound.js'
import { icon } from './icons.js'

const clamp = T.MathUtils.clamp
const look = new T.Vector3()
const center = new T.Vector3()

// Keep the two bogies on the dispatcher's actual northbound running path.
// Camera positions are measured in metres relative to the train. The lens
// looks across the river from the west so the towers stay behind the train.
function frameShot(lens, pose, d, view, aspect, arrival, time, duration, reduce) {
  const [lead, tail] = pose.cars
  const fx = Math.cos(lead.yaw),
    fz = -Math.sin(lead.yaw)
  center.set((lead.x + tail.x) * 0.5, 23, (lead.z + tail.z) * 0.5)
  function shot(x, y, z, a, b, c, fov) {
    lens.position.set(x, y, z)
    look.set(a, b, c)
    if (view === 'landmarks') center.copy(look)
    lens.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.max(1, 1.48 / aspect)) * 180) / Math.PI
    lens.aspect = aspect
    lens.lookAt(look)
    lens.updateProjectionMatrix()
  }
  if (view === 'landmarks') return landmarkShot(time, duration, reduce, shot)
  const point = (along, side) => [center.x + fx * along - fz * side, center.z + fz * along + fx * side]
  const cab = () => {
    const x = lead.x + fx * 8.74,
      z = lead.z + fz * 8.74
    shot(x, 25.78, z, x + fx * 43, 26.5, z + fz * 43, 61)
  }
  const chase = () => {
    const dx = Math.cos(tail.yaw),
      dz = -Math.sin(tail.yaw)
    const [x, z] = point(29, 0)
    shot(tail.x + dx * 23, 31.1, tail.z + dz * 23, x, 24.7, z, 52)
  }
  if (view === 'cab') return cab()
  if (view === 'follow') return chase()
  if (d < 5) {
    const [x, z] = point(24 - d * 0.85, 3.05)
    shot(x, 25.79, z, lead.x, 25.2, lead.z, 54)
  } else if (d < 160) cab()
  else if (d < 242) chase()
  else if (d < 354) {
    // Track alongside northbound SR 13 as the train overtakes traffic.
    const u = (d - 242) / 112
    const [x, z] = point(31 - u * 11, 16.05)
    const [a, b] = point(15 - u * 7, 10.25)
    shot(x, 23.36 + u * 0.71, z, a, 22.88, b, 42)
  } else if (d < 562) {
    const u = (d - 354) / 208
    const x = center.x - 48 + u * 29,
      z = center.z + 54 + u * 12
    shot(x, 35 + 12 * u, z, center.x + 3, 34 + u * 2, center.z - 4, 39)
  } else if (d < 725) {
    const [x, z] = point(32, -1.56)
    shot(x, 28.4, z, center.x, 25, center.z, 39)
  } else if (d < 921) {
    const u = (d - 725) / 196
    shot(center.x - 46 - u * 9, 44 + u * 14, center.z + 76, center.x + 11, 40, center.z - 41, 46)
  } else if (d < 1068) cab()
  else if (d < 1180) {
    // Look back across the FEC tracks as the two cars round the Northbank curve.
    const u = (d - 1068) / 112
    shot(-703 + 21 * u, 48 + 9 * u, -117 - 65 * u, center.x + 4, 25, center.z, 46)
  } else if (d < 1380) chase()
  else if (d < 1574) cab()
  else {
    // Watch the train come to rest from a fixed spot on the platform.
    const ax = Math.cos(arrival.yaw),
      az = -Math.sin(arrival.yaw)
    const x = arrival.x + 14.45 * ax - 3 * az,
      z = arrival.z + 14.45 * az + 3 * ax
    const zoom = clamp(pose.remaining / 50, 0, 1)
    shot(x, 25.62, z, lead.x, 25.16, lead.z, 53 - 26 * zoom)
  }
}

// Only unique ride resources reach this scene. Never dispose the planner's
// cached models, shadow maps, shared renderer or animation loop.
function release(scene) {
  const resources = new Set()
  scene.traverse((o) => {
    // The rig belongs to this ride. Its mesh and textures stay in the city cache.
    if (o.userData.scenic) {
      resources.add(o.skeleton)
      return
    }
    if (o.isInstancedMesh) resources.add(o)
    if (o.geometry) resources.add(o.geometry)
    for (const m of [o.material].flat())
      if (m) {
        resources.add(m)
        for (const x of Object.values(m)) if (x?.isTexture && !x.isRenderTargetTexture) resources.add(x)
      }
  })
  for (const r of resources) r.dispose()
  scene.background?.dispose()
  scene.clear()
}

export async function makeCrossing(w, geo, ui, dialog, soundContext) {
  const scene = new T.Scene(),
    lens = new T.PerspectiveCamera(45, 1, 0.33, 4100)
  const renderer = w.renderer
  const city = newGame()
  const timetable = makeService(city, ['central', 'sanmarco', 'riverplace'], fairCrossing)
  const hop = timetable.hops[0]
  const duration = 2 * hop.dwell + hop.travel
  const arrival = servicePose(timetable, 2 * timetable.time - 0.001).cars[0]
  const low = w.low || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer:fine)').matches)
  const [hdr, createCoach, carModels] = await Promise.all([
    sunset(low), loadExpress(), loadCars(), preloadCommuters(true),
  ])
  if (!dialog.open) {
    hdr.dispose()
    return
  }
  const previous = { toneMapping: renderer.toneMapping, toneMappingExposure: renderer.toneMappingExposure }
  const shadows = { enabled: renderer.shadowMap.enabled, type: renderer.shadowMap.type }
  let light, moveWorld, movePeople, traffic
  function cleanup() {
    light?.dispose()
    release(scene)
    Object.assign(renderer, previous)
    Object.assign(renderer.shadowMap, shadows, { needsUpdate: true })
    w.resize()
    w.dirty = true
  }
  try {
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.98
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    light = lightRiver(scene, renderer, hdr, low)
    moveWorld = buildBanks(scene, geo, low, carModels, hop)
    buildSkyline(scene, geo, hop, carModels)
    buildBridge(scene, geo, hop)
    movePeople = platforms(scene, hop)
    traffic = [102, 105].map((number) => [createCoach(number, 0), createCoach(number, 1)])
    moveWorld(0, lens)
    light.glaze(traffic.flat())
    for (const car of traffic.flat()) scene.add(car)
  } catch (e) {
    cleanup()
    throw e
  }
  const place = (cars, pose) => {
    cars.forEach((model, i) => {
      const { x, z, yaw } = pose.cars[i]
      model.position.set(x, 23, z)
      model.rotation.y = yaw
      model.userData.doors(pose.doors, i === 0 ? -pose.doorSide : pose.doorSide)
      model.userData.ride(time)
    })
  }

  let playing = !ui.reduce && !document.hidden,
    dirty = true,
    view = location.hash === '#landmarks' ? 'landmarks' : 'film',
    time = 0
  let audio = soundContext(false),
    voice,
    cabin,
    muted = !audio || audio.state !== 'running' || (!ui.sound && !ui.intercom)
  const train = {}
  const reset = () => {
    voice?.dispose()
    cabin?.dispose()
  }
  function sound() {
    if (!audio || muted || !playing) {
      voice?.pause()
      cabin?.dispose()
      return
    }
    voice ??= createIntercom(audio)
    cabin ??= createRideSound(audio)
    const volume = ui.volume / 100
    const speaking = voice.update(city, train, 1, ui.intercom ? volume : 0)
    cabin.update({ active: ui.sound, volume: volume * (speaking ? 0.42 : 1), ...train })
  }
  const resize = () => {
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, low ? 1 : 1.5, Math.sqrt(2900000 / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    dirty = true
  }
  resize()
  const pad = (n) => String(n).padStart(2, '0')
  const stamp = (t) => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60))
  const modes = ['film', 'cab', 'follow', 'landmarks']
  const panel = document.createElement('div')
  panel.className = 'crossingBar'
  panel.innerHTML = `
    <div class="crossingStop"><small>San Marco ${icon('ArrowRight', 17)} Central</small><strong></strong></div>
    <div class="crossingTools">
      <div class="crossingTrack"><input type="range" aria-label="Ride position" min="0" max="${duration}" step="any" value="0"></div>
      <button data-ride="play" autofocus></button>
      <button data-ride="restart" aria-label="Restart ride" title="Restart ride">${icon('RotateCcw', 19)}</button>
      <output></output>
      <div role="group" aria-label="Camera">
        <button data-ride="film" title="Cinematic camera (1)">Cinematic</button>
        <button data-ride="cab" title="Front window (2)">Front window</button>
        <button data-ride="follow" title="Follow train (3)">Follow</button>
        <button data-ride="landmarks" title="Street and skyline views (4)">Landmarks</button>
      </div>
      <button data-ride="mute"></button>
    </div>`
  dialog.querySelector('[role="status"]').remove()
  dialog.append(panel)
  const seek = panel.querySelector('input'),
    clock = panel.querySelector('output')
  const stop = panel.querySelector('strong')
  const locationLine = panel.querySelector('small')
  const routeLabel = locationLine.innerHTML
  function glyph(name, text, symbol) {
    const button = panel.querySelector('[data-ride=' + name + ']')
    button.title = text
    button.setAttribute('aria-label', text)
    button.innerHTML = icon(symbol, 21)
  }
  function buttons() {
    dialog.classList.toggle('rolling', playing)
    const ended = time >= duration
    glyph(
      'play',
      ended ? 'Replay ride' : playing ? 'Pause' : 'Play',
      ended ? 'RotateCcw' : playing ? 'Pause' : 'Play',
    )
    glyph('mute', muted ? 'Turn sound on' : 'Mute', muted ? 'VolumeX' : 'Volume2')
    for (const mode of modes)
      panel.querySelector('[data-ride=' + mode + ']').setAttribute('aria-pressed', mode === view)
    dirty = true
  }
  function pause() {
    playing = false
    buttons()
    sound()
  }
  function act(name) {
    if (modes.includes(name)) view = name
    else if (name === 'play' || name === 'restart') {
      if (name === 'restart' || time >= duration) {
        time = 0
        reset()
        playing = true
      } else playing = !playing
    } else if (name === 'mute') {
      muted = !muted
      if (!muted) audio = soundContext(true)
    } else return
    buttons()
    if (muted || !playing) sound()
  }
  buttons()
  panel.querySelector('[data-ride=play]').focus({ preventScroll: true })
  panel.onclick = (e) => act(e.target.closest('button')?.dataset.ride)
  function jump(t) {
    reset()
    time = clamp(t, 0, duration)
    if (time >= duration) playing = false
    buttons()
  }
  seek.oninput = () => jump(+seek.value)
  dialog.onkeydown = (e) => {
    reveal()
    e.stopPropagation()
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
    if (
      e.key === ' ' &&
      e.target.matches('button:focus-visible') &&
      !document.body.classList.contains('pointerInput')
    )
      return
    if (e.key === ' ') {
      e.preventDefault()
      act('play')
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      jump(time + (e.key === 'ArrowRight' ? 5 : -5))
    } else if (e.key.toLowerCase() === 'm') act('mute')
    else if (modes[+e.key - 1]) act(modes[+e.key - 1])
  }
  dialog.addEventListener('pointermove', reveal)
  dialog.addEventListener('pointerdown', reveal)
  let timer
  function reveal() {
    clearTimeout(timer)
    dialog.classList.remove('quiet')
    timer = setTimeout(() => {
      if (playing) dialog.classList.add('quiet')
    }, 3600)
  }
  reveal()
  function draw(dt) {
    if (!playing && !dirty) return
    if (playing) time = Math.min(duration, time + dt)
    dirty = false
    const pose = servicePose(timetable, 2 * timetable.time - duration + clamp(time, 0.001, duration - 0.001))
    const d = hop.length - pose.remaining
    Object.assign(train, pose)
    place(traffic[0], pose)
    // The opposing train leaves Central before us and clears San Marco.
    const out = servicePose(timetable, time + 13)
    place(traffic[1], out)
    for (const car of traffic[1]) car.visible = out.next === 'sanmarco'
    movePeople(time, duration, d)
    const landmark = frameShot(
      lens,
      pose,
      d,
      view,
      innerWidth / innerHeight,
      arrival,
      time,
      duration,
      ui.reduce,
    )
    moveWorld(time, lens)
    light.render(lens, center, time)
    if (time >= duration && playing) pause()
    else sound()
    const where =
      landmark?.[1] ??
      (d < 178 ? 'San Marco' : d < 964 ? 'Acosta Bridge' : d < 1490 ? 'Northbank' : 'Central Station')
    if (stop.textContent !== where || locationLine.dataset.camera !== view) {
      stop.textContent = where
      locationLine.dataset.camera = view
      if (landmark) locationLine.textContent = landmark[2]
      else locationLine.innerHTML = routeLabel
      reveal()
    }
    const text = stamp(time) + ' / ' + stamp(duration)
    if (clock.value !== text) clock.value = text
    seek.value = time
    seek.style.setProperty('--past', (100 * time) / duration + '%')
    seek.setAttribute('aria-valuetext', text)
  }
  return {
    draw,
    resize,
    pause,
    close() {
      clearTimeout(timer)
      reset()
      cleanup()
    },
  }
}
