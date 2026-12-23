import { levels, extensions, itineraries, routeStops, requiredLevel, unlocked, lockReason } from './metro.js'
import './style.css'
import './camera.css'
import './tracks.css'
import './metro.css'
import './controls.css'
import './menus.css'
import './poster.css'
import './council.css'
import './journey.css'
import './first-route.css'
import './showcase.css'
import './hd-city.css'
import { detailView } from './hd-view.js'
import { syncIntroRide } from './introRide.js'
import { canGuide } from './first-route.js'
import { career, recognition } from './career.js'
import { onboard, nextLine, arrivalTitles, stadiumArrival, stadiumView } from './ride.js'
import { createRideSound } from './ride-sound.js'
import { createIntercom } from './intercom.js'
import { approachPrints } from './arrival-prints.js'
import { updateTrainFans } from './trainFans.js'
import { hearingQuote, hearingRoute } from './hearing-route.js'
import { hearings, choicesFor, preferredChoice, downtown, south, requestFor, signPledge } from './council.js'
import { loadFleet } from './models.js'
import { loadScoreboard, stadiumOverview, updateScoreboards } from './scoreboard.js'
import { loadSignArt } from './sign-art.js'
import { westReplay } from './west-replay.js'
import { everbankReplay } from './everbank-replay.js'
import { installLighting, updateLighting } from './lighting.js'
import { addKismet, updateKismet, kismetPose } from './kismet.js'
import { addBoats, loadBoats } from './boats.js'
import { addTraffic } from './cars.js'
import { onBayStreet } from './traffic.js'
import { sights, sightView } from './sights.js'
import { World } from './world.js'
import { Fallback } from './fallback.js'
import { bendPosition, Overlay } from './overlay.js'
import { letters, connected, localLetter } from './letters.js'
import { advice } from './advice.js'
import { recordVisit, visitLink } from './mayor.js'
import { BriefingCamera } from './briefing-camera.js'
import { buildView } from './build-camera.js'
import { cityPlanner } from './routing.js'
import { bindInput } from './input.js'
import { draftForPanel, loadSession, saveSession } from './session.js'
import { rememberPlan, trackEditor } from './trackEditor.js'
import { setup, renderUI, updateCameraBar, updateClock, toast, money, celebrate } from './ui.js'
import {
  newGame,
  metrics,
  proposals,
  get,
  survey,
  advanceTime,
  serviceClock,
  secondsPerDay,
  gameTraffic,
  eventIn,
  checkGoals,
  trainCost,
  accessCost,
  customStop,
  nearest,
  connections,
  distance,
} from './game.js'

const u = {
  title: !location.hash,
  saved: false,
  briefed: false,
  back: [],
  speed: 0,
  tool: 'inspect',
  type: 'elevated',
  via: [],
  edits: [],
  volume: 50,
  sound: true,
  intercom: true,
  voice: true,
  residentVoice: true,
  setResidentVoice(enabled) {
    u.residentVoice = enabled
    save()
  },
  setVoice(enabled) {
    u.voice = enabled
    save()
  },
  storage: true,
  reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  low: false,
  stadium2028: true,
  labels: true,
  routes: true,
  demand: false,
}
let s = loadSession(u) ?? newGame(), replay, crossingRide
function save() {
  if (replay || crossingRide) return
  const wasSaving = u.storage
  saveSession(s, u)
  if (wasSaving && !u.storage)
    toast('Browser storage is unavailable. Progress cannot be saved.')
}
let audio
function play(notes = [570]) {
  if ((!u.sound && !u.intercom) || !window.AudioContext || document.hidden) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
    if (!u.sound) return
    notes.forEach((n, i) => {
      const a = audio.createOscillator(),
        g = audio.createGain(),
        t = audio.currentTime + 0.095 * i
      const tick = notes.length === 1
      a.frequency.setValueAtTime(n, t)
      if (tick) a.frequency.exponentialRampToValueAtTime(n * 0.63, t + 0.045)
      a.connect(g).connect(audio.destination)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(u.volume * (tick ? 0.00048 : 0.00075), t + 0.005)
      g.gain.exponentialRampToValueAtTime(0.00001, t + (tick ? 0.06 : 0.29))
      a.start(t)
      a.stop(t + 0.31)
    })
  } catch {
    /* Effects are optional on audio-restricted devices. */
  }
}

async function start() {
  setup()
  const [geo] = await Promise.all([
    fetch('/geo.json').then((r) => r.json()),
    loadFleet(),
    loadBoats(),
    loadScoreboard(),
    loadSignArt(),
  ])
  let canvas = document.getElementById('map'),
    w
  if (!location.search.includes('compat') && document.createElement('canvas').getContext('webgl2')) {
    try {
      w = new World(canvas, geo, u.low)
      w.detail = detailView(w, geo)
    } catch (error) {
      console.warn('Using the compatible renderer', error)
      const fresh = canvas.cloneNode(false)
      canvas.replaceWith(fresh)
      canvas = fresh
    }
  }
  w ??= new Fallback(canvas, geo, u.low)
  w.planner = cityPlanner(geo, s, w.isWater)
  u.fallback = !!w.fallback
  w.reduce = u.reduce
  w.stadium2028 = u.stadium2028
  if (w.fallback) {
    document.body.classList.add('compat')
    const compass = document.querySelector('[data-action=north]')
    compass.title = 'Fixed map orientation'
    compass.setAttribute('aria-label', compass.title)
  }
  await Promise.all([
    w.ready,
    document.fonts.load('700 18px "Barlow Condensed"'),
    document.fonts.load('400 30px "Yellowtail"'),
    document.fonts.load('400 16px "Fugaz One"'),
    document.fonts.load('700 14px "Nunito Sans Variable"'),
  ])
  addBoats(w)
  installLighting(w, geo.roads)
  addKismet(w)
  addTraffic(w, geo.roads)
  const map = new Overlay(w)
  const showArrival = arrivalTitles(document.getElementById('arrival'))
  const showPrint = approachPrints(document.getElementById('arrivalPrint'))
  let pass = career(s), newStamp, cabin, intercom
  function updateRide(now, rate) {
    const train = w.follow === 'train' && onboard(w)
    const city = replay?.city ?? s
    const gameDay = eventIn(city) === 0
    const arrival = replay?.train ?? (train || (gameDay && stadiumArrival(w, intercom?.announcing)))
    const listening = !u.title && !u.panel && !u.modal && !u.layers && u.tool === 'inspect'
    const active = rate > 0 && !w.goal && !document.hidden && (listening || !!replay)
    if (!replay) showArrival(s, train, active, now, u.reduce)
    if (active && arrival && audio && u.intercom) intercom ??= createIntercom(audio)
    const speaking = intercom?.update(city, arrival, active ? rate : 0, u.intercom ? u.volume / 100 : 0)
    const audible = intercom && u.intercom && u.volume
    const sight = w.fallback && listening && !w.goal && w.follow === 'landmark' && w.sight
    showPrint(city, !replay && active && train, rate, audible ? intercom.exitCue(train) : undefined, u.reduce, w.night >= .65, sight)
    // Ease in during the caller's shout. Only the response lifts their arms.
    const cue = replay && (!audio || !u.intercom || !u.volume)
      ? replay.silentCue()
      : intercom?.fanCue(arrival, 2)
    updateTrainFans(w, gameDay, arrival, cue)
    updateScoreboards(w, gameDay, arrival, cue)
    if (!active || !train || !audio || !u.sound || !u.volume) return cabin?.dispose()
    cabin ??= createRideSound(audio)
    // Dip the rolling noise under the PA and restore it before the bell.
    const volume = (u.volume / 100) * (speaking ? .44 : 1)
    cabin.update({ active: true, volume, speed: train.speed, stop: train.stop, doors: train.doors })
  }
  const briefing = new BriefingCamera(w)
  function resetAudio() {
    intercom?.dispose()
    cabin?.dispose()
  }
  // Load the richer river scene only when a player asks to ride. The
  // planner keeps its own scene, train clock and any unfinished route.
  function enterCrossing() {
    if (w.fallback) {
      toast('The Acosta ride needs WebGL 2. The city map is still available.')
      return
    }
    resetAudio()
    syncIntroRide(false, true)
    const dialog = document.createElement('dialog')
    dialog.id = 'crossing'
    dialog.setAttribute('aria-label', 'San Marco to Central via the Acosta Bridge')
    dialog.innerHTML = `<div role="status">Boarding at San Marco…</div>
      <button class="endCrossing" aria-label="Exit ride">Exit ride <span aria-hidden="true">×</span></button>`
    document.body.append(dialog)
    dialog.append(document.getElementById('credit'))
    dialog.showModal()
    function close() {
      crossingRide?.close?.()
      crossingRide = null
      document.getElementById('hud').append(document.getElementById('credit'))
      dialog.close()
      dialog.remove()
      inkDirty = w.dirty = true
      if (location.hash === '#acosta' || location.hash === '#landmarks') history.replaceState(null, '', location.pathname + location.search)
      map.resize()
      render()
    }
    dialog.querySelector('button').onclick = close
    dialog.oncancel = e => { e.preventDefault(); close() }
    dialog.onkeydown = e => e.stopPropagation()
    crossingRide = { closeDialog: close }
    const soundContext = enable => {
      if (enable) play([])
      return audio
    }
    import('./showcase.js')
      .then(module => module.makeCrossing(w, geo, u, dialog, soundContext))
      .then(ride => {
        if (dialog.open && ride) crossingRide = { ...ride, closeDialog: close }
      })
      .catch(error => {
        console.error(error)
        if (dialog.open) dialog.querySelector('[role="status"]').textContent =
          'The ride could not load. Exit and try again.'
      })
  }
  const replays = ['everbank-replay', 'bay-street', 'stadium-2028', 'riverside']
  function enterReplay(view) {
    const create = view === 'riverside' ? westReplay : everbankReplay
    resetAudio()
    replay = create(w, geo, {
      full: view !== 'everbank-replay' && !w.fallback,
      preview: view === 'stadium-2028' && !w.fallback,
      start: () => play([]),
      resetAudio,
      exit: () => {
        leaveReplay()
        if (replays.includes(location.hash.slice(1))) {
          history.replaceState(null, '', location.pathname + location.search + (u.saved ? '#city' : ''))
          u.title = !u.saved
          openView()
        }
      },
    })
  }
  function leaveReplay() {
    replay.close()
    replay = null
    inkDirty = true
  }
  u.startBriefing = (dialog, clips, media) => briefing.start(s, u.mayorAdvice, dialog, clips, media, u.type)
  // Grandfather existing cities without replaying all their past milestones.
  let riderRecord = Math.max(
    metrics(s).riders,
    s.bestDay,
    levels[s.metroLevel].riders,
    s.step ? levels[1].riders : 0,
  )
  function pendingNotice() {
    if (s.visits.at(-1)?.pending) return 'visit'
    return Object.keys(s.hearings).find(id => s.hearings[id].pending)
  }
  function canVisit() {
    return (
      s.status === 'playing' &&
      !u.title &&
      !u.modal &&
      !u.preview &&
      !mapInUse() &&
      !document.hidden &&
      pendingNotice()
    )
  }
  let fitDraft = false
  let inkDirty = true,
    previousSpeed = 1
  const locate = (id) => get(s, id) || proposals.find((p) => p.id === id)
  function quote() {
    u.quote = u.origin && u.end ? survey(s, u.origin, u.end, u.via, u.type, w.isWater, w.planner) : null
  }
  function render(full = true) {
    quote()
    if (u.preview?.quote?.metrics) {
      const { origin, end, via } = u.preview
      u.preview.quote = survey(s, origin, end, via, u.type, w.isWater, w.planner)
    }
    w.ridership = metrics(s)
    if (canVisit()) {
      if (u.nightPreview) previewNight(false)
      const notice = pendingNotice()
      if (notice === 'visit') u.modal = 'visit'
      else showHearing(notice)
      document.getElementById('toast').hidden = true
    }
    if (u.modal === 'council' && u.pledgeChoice && s.hearings[u.hearingId]?.start == null) {
      const request = requestFor(u.hearingId, u.pledgeChoice)
      const draft = u.returnDraft?.plan
      u.councilQuote = draft?.end?.id === request.at
        ? survey(s, draft.origin, draft.end, draft.via, draft.type, w.isWater, w.planner)
        : hearingQuote(s, request, u, w)
    }
    u.mayorAdvice = null
    if (u.modal === 'visit' || u.modal === 'brief') {
      const link =
        u.modal === 'visit' ? visitLink(s, s.visits.at(-1)) : advice(s, w.ridership, s.stops.at(-1))
      u.mayorAdvice = link
      u.mayorQuote = link?.kind === 'link' ? survey(s, link.from, link.stop, [], u.type, w.isWater, w.planner) : null
    }
    // The title screen suspends city updates. Seed the clock before the
    // first playable frame, even if the player opens a menu immediately.
    const { minutes, peak } = serviceClock(s)
    updateClock(minutes, peak, u.nightPreview)
    renderUI(s, u, w.ridership)
    updateCameraBar(s, u, w)
    if (fitDraft) {
      if (u.panel === 'build' && u.origin && u.end) {
        const panel = document.getElementById('panel').getBoundingClientRect()
        const below = w.w <= 720 && w.h > 560
        const guide = document.getElementById('firstRoute')
        const topEdge = below && !guide.hidden ? guide : document.querySelector('header')
        const area = {
          left: below ? 0 : panel.right,
          right: below ? w.w : w.w - 52,
          top: topEdge.getBoundingClientRect().bottom,
          bottom: below ? panel.top : document.getElementById('tools').getBoundingClientRect().top,
        }
        const path = u.quote?.path || [get(s, u.origin), ...u.via, u.end]
        const endHeight = get(s, u.end.id) ? 23 : u.end.id.startsWith('new') ? 0 : 1
        w.follow = false
        w.fly(buildView(w, path, endHeight, area), fitDraft === 'resize')
      }
      fitDraft = false
    }
    if (newStamp && !u.modal && !u.title && !document.hidden && s.status === 'playing') {
      celebrate(newStamp, u.reduce)
      newStamp = null
    }
    if (full) {
      document.body.dataset.tool = u.tool
      map.refresh(s, u)
    }
    inkDirty = true
  }
  function setTool(tool = 'inspect', panel = tool === 'inspect' ? null : tool) {
    if (u.preview) editor.cancel()
    if (w.follow === 'river') {
      w.follow = false
      w.home(true)
    }
    if (w.platform) w.dirty = true
    if (w.regionMap && panel !== 'metro') {
      w.regionMap = false
      w.dirty = true
      if (!w.goal) w.apply()
    }
    if (tool !== 'inspect' && w.follow === 'landmark') w.follow = false
    w.platform = null
    Object.assign(u, {
      returnDraft: draftForPanel(u, w, panel),
      tool,
      panel,
      planningRoute: null,
      hearingTarget: null,
      projectHearing: null,
      letter: null,
      mailOrigin: null,
      opened: null,
      grant: null,
      selected: null,
      end: null,
      origin: null,
      hover: null,
      via: [],
      edits: [],
      bending: false,
      layers: false,
    })
  }
  function report(inline = false) {
    const rewards = checkGoals(s)
    const next = career(s)
    newStamp = recognition(pass, next) || newStamp
    pass = next
    const total = rewards.reduce((sum, r) => sum + r.reward, 0)
    const { riders } = metrics(s)
    recordVisit(s, riders, riderRecord, total, w.isWater, w.planner)
    riderRecord = Math.max(riderRecord, riders)
    if (rewards.length) {
      if (!inline && total) toast(money(total) + ' in grants received')
      play([523, 659, 784, 1046])
    }
  }
  function commit(message, network = true, inline = false) {
    if (network) w.rebuild(s)
    else w.dirty = true
    if (inline) document.getElementById('toast').hidden = true
    else if (message) toast(message)
    report(inline)
    save()
  }
  function focus(p, scale = w.scale) {
    if (!p) return
    w.follow = false
    const dx = innerWidth > 720 && u.panel ? 145 : 0
    const dy = innerWidth <= 720 && u.panel ? -innerHeight * (u.tool === 'build' ? 0.2 : 0.14) : 0
    w.fly({
      x: p.x - (dx * w.co + (dy * w.si) / w.st) / scale,
      z: p.z - (-dx * w.si + (dy * w.co) / w.st) / scale,
      scale,
    })
  }
  function previewNight(enabled) {
    u.nightPreview = enabled
    if (enabled) u.speed = 0
    w.minutes = null
    w.dirty = true
  }
  function visit(sight, instant = false) {
    // The yacht only appears on home dates. A visit between games opens
    // the marked lighting preview without changing finances or demand.
    if (sight.kind === 'vessel') {
      if (eventIn(s) !== 0) previewNight(true)
      Object.assign(
        w.kismet,
        kismetPose(u.nightPreview ? 1090 : 420 + (s.elapsed * 720) / secondsPerDay, true),
      )
    }
    setTool()
    u.top = false
    w.follow = 'landmark'
    w.sight = sight
    w.fly(sightView(w, sight), instant)
  }
  function crossing() {
    if (w.fallback)
      return visit(
        sights.find((t) => t.id === 'acosta'),
        true,
      )
    setTool()
    u.top = false
    w.follow = 'river'
    w.fly({ x: -339, z: 465, rotation: -0.3, pitch: 0.56, scale: 1.18 }, true)
  }
  function ride(instant = false, stopId) {
    const target = stopId || w.platform || u.selected || (stadiumView(w) === 'boards' && 'stadium')
    const stop = !instant && get(s, target)
    const incoming = stop?.id === 'stadium' && stadiumArrival(w, intercom?.announcing)
    if (incoming) {
      w.rideIndex = w.trains.indexOf(incoming)
      instant = true
    } else if (stop) {
      const candidates = w.trains.filter(t => t.line.stops.has(stop.id))
      const closest = candidates.sort((a, b) =>
        distance(a.model.position, stop) - distance(b.model.position, stop))[0]
      if (!closest) return toast('No train on this line yet. Add one in Trains or try again shortly.')
      w.rideIndex = w.trains.indexOf(closest)
    } else w.rideIndex = !instant && w.follow === 'train' ? nextLine(w) : 0
    cabin?.dispose()
    setTool()
    u.top = false
    const { model } = onboard(w)
    w.follow = 'train'
    if (stopId) u.speed = previousSpeed = 1
    // Pick the side that keeps the uncovered platform in the foreground.
    w.closeUp(model.position, Math.atan(Math.tan(model.rotation.y)), instant)
  }
  function tour(mode, instant = false) {
    u.top = false
    const same = w.follow === mode
    const fromStadium = w.follow === 'gameday'
    setTool()
    w.follow = mode
    if (mode === 'gameday') {
      const portrait = w.h > w.w
      w.fly(
        {
          x: 2015,
          z: 302,
          rotation: portrait ? -0.38 : -0.085,
          pitch: 0.9,
          scale: Math.min(w.w / (portrait ? 365 : 460), w.h / 330, 3.9),
        },
        instant,
      )
      return
    }
    if (mode === 'bridge') {
      const portrait = w.h > w.w && !w.fallback
      w.fly(
        {
          x: 148,
          z: 155,
          rotation: portrait ? -0.41 : -2.01,
          pitch: 1.24,
          scale: Math.min(portrait ? w.h / 300 : w.w / 300, portrait ? w.w / 132 : w.h / 190, 3.9),
        },
        instant,
      )
      return
    }
    const boats = mode === 'boat'
    const items = boats ? w.boats : w.cars
    w.tracking = same ? (w.tracking + 1) % items.length : boats ? 0 : Math.min(7, items.length - 1)
    if (!boats && !same && (w.peak || fromStadium)) {
      // Join the prevailing flow on Bay Street or the east approach to downtown.
      const east = fromStadium ? Math.sign(w.gameTraffic) : w.peak === 'morning' ? -1 : 1
      let nearest = Infinity
      items.forEach((car, i) => {
        if (!car.visible || (fromStadium ? !onBayStreet(car) : car.road !== 'secondary')) return
        if (east && east * Math.cos(car.yaw) < 0.78) return
        const distance = fromStadium
          ? Math.hypot(car.x - 1840, car.z - 345)
          : Math.hypot(car.x - 850, car.z - 23)
        if (distance < nearest) {
          nearest = distance
          w.tracking = i
        }
      })
    }
    if (!boats) {
      while (!items[w.tracking].visible) w.tracking = (w.tracking + 1) % items.length
    }
    const item = items[w.tracking]
    const pos = boats ? item.boat.position : item
    const pitch = boats ? 0.59 : 0.69
    const yaw = boats ? item.boat.rotation.y : item.yaw
    const rotation = w.fallback ? -0.65 : Math.atan(Math.tan(yaw)) - (boats ? 0.46 : 0.68)
    const tilt = w.fallback ? 0.56 : pitch
    const elevation = boats ? (item.kind === 'sail' ? 16 : 8) : item.y + 2
    const h = elevation / Math.tan(tilt)
    w.fly(
      {
        x: pos.x - Math.sin(rotation) * h,
        z: pos.z - Math.cos(rotation) * h,
        scale: boats
          ? Math.min(w.w / 133, w.h / 82, 13)
          : Math.min(w.w / (w.w < 720 ? 28 : 40), w.h / 26, w.fallback ? 20 : 34),
        pitch: tilt,
        rotation,
      },
      instant,
    )
  }
  function showMetro(route, instant = false) {
    setTool('inspect', 'metro')
    w.regionMap = true
    if (!route && s.metroLevel >= 3) {
      route = Object.keys(extensions).find((key) => !s.completedMetro.includes(key)) || 'beaches'
    }
    u.corridor = Object.hasOwn(itineraries, route) ? route : 'regency'
    u.top = !w.fallback
    w.follow = false
    const campusMap = u.corridor === 'campuses'
    const mobile = w.w <= 720 && w.h > 560
    const rotation = w.fallback ? -0.65 : 0
    const cos = Math.cos(rotation),
      sin = Math.sin(rotation)
    const stops = routeStops(s, u.corridor, mobile).map(locate)
    const xs = stops.map((p) => p.x * cos - p.z * sin)
    const zs = stops.map((p) => p.x * sin + p.z * cos)
    const minX = Math.min(...xs),
      maxX = Math.max(...xs)
    const minZ = Math.min(...zs),
      maxZ = Math.max(...zs)

    // The route list docks below the map in portrait. Keep the end stations
    // above it, including the north and south extremes of the campus map.
    const top = mobile ? 117 : Math.min(98, w.h * 0.2)
    const bottom = mobile ? w.h * 0.56 - 114 : w.h - Math.min(116, w.h * 0.23)
    const width = Math.max(100, w.w - (mobile ? 66 : campusMap ? 400 : 450))
    const height = Math.max(76, bottom - top)
    const fitX = width / (maxX - minX + 310)
    const fitZ = height / (maxZ - minZ + 490)
    const pitch = w.fallback
      ? 0.56
      : campusMap
        ? Math.asin(Math.max(0.51, Math.min(0.97, fitZ / fitX)))
        : 1.32
    const st = Math.sin(pitch)
    const scale = Math.min(0.48, fitX, fitZ / st)
    const x = (minX + maxX) / 2 - (mobile ? 0 : 134) / scale
    const y = (minZ + maxZ) / 2 + (w.h - top - bottom) / (2 * scale * st)
    w.fly({ x: x * cos + y * sin, z: -x * sin + y * cos, scale, rotation, pitch }, instant)
  }
  function planMetro(id) {
    const p = locate(id)
    if (!p) return
    if (get(s, id)) return inspect(p, true)
    if (!unlocked(s, p)) {
      focus(p, Math.max(0.22, w.scale))
      toast(lockReason(requiredLevel(p)))
      return
    }
    const route = u.planningRoute || u.corridor
    const line = itineraries[route]
    const previous = line[line.indexOf(id) - 1]
    const from = route !== 'campuses' && get(s, previous)
    plan(p, from?.id)
    u.planningRoute = route
  }
  function framePlan() {
    const a = get(s, u.origin)
    // Wait for the quote panel to lay out before measuring the free map.
    if (a && u.end) fitDraft = true
    else if (a) focus(a, Math.max(0.3, Math.min(0.62, w.scale)))
  }
  function plan(p, from) {
    if (get(s, p.id)) {
      inspect(p, true)
      return
    }
    setTool('build')
    u.origin = from || nearest(s.stops, p).id
    u.end = p
    framePlan()
  }
  function showHearing(id) {
    if (!Object.hasOwn(hearings, id)) return
    u.modal = 'council'
    u.hearingId = id
    const site = u.end?.id || u.opened?.id || u.selected
    u.pledgeChoice = preferredChoice(s, id, site)
    u.councilQuote = null
  }
  function hearingPlan(at, direct, area = u.hearingId) {
    if (u.returnDraft?.plan.end?.id === at) resumeDraft()
    if (u.mailOrigin?.panel === 'build' && u.end?.id === at) closeMail()
    if (u.panel === 'build' && u.origin && u.end?.id === at) {
      u.projectHearing = area
      u.hearingTarget = at
      return
    }
    const [from, to] = hearingRoute(s, at, direct)
    if (!from) return
    setTool('build')
    u.hearingTarget = at
    u.projectHearing = area
    u.origin = from
    u.end = locate(to)
    framePlan()
  }
  function inspect(p, move) {
    setTool('inspect', 'station')
    u.selected = p.id
    const pt = w.screen(p)
    if (move || pt.x < 340 || innerWidth < 720) focus(p, Math.min(2.3, Math.max(0.48, w.scale)))
  }
  function select(p) {
    if (u.tool === 'build' && u.origin) rememberPlan(u)
    if (u.tool !== 'build') inspect(p, false)
    else if (!u.origin && get(s, p.id)) {
      u.origin = p.id
      u.hover = null
    } else if (!u.origin) plan(p)
    else if (p.id === u.origin) {
      u.end = null
      u.via = []
      u.bending = false
    } else {
      u.end = p
      u.bending = false
      u.hover = null
    }
  }
  function land(p) {
    if (!u.origin) return toast('Choose a blue station as your starting point.')
    rememberPlan(u)
    if (u.bending) {
      if (u.via.length < 10) u.via.push(p)
      else toast('Up to ten bends per link.')
      u.bending = false
    } else u.end = customStop(s, p)
    play()
    render()
  }
  function openMail(id) {
    if (u.panel !== 'letters') u.mailOrigin = { panel: u.panel, tool: u.tool }
    u.panel = 'letters'
    u.tool = 'inspect'
    u.letter = id
    u.layers = false
  }
  function closeMail() {
    Object.assign(u, u.mailOrigin, { letter: null, mailOrigin: null })
  }
  function resumeDraft() {
    if (u.mailOrigin?.panel === 'build') {
      closeMail()
      return true
    }
    const draft = u.returnDraft
    if (!draft) return false
    setTool('build')
    Object.assign(u, draft.plan)
    w.follow = false
    if (u.end && (draft.width !== w.w || draft.height !== w.h)) fitDraft = 'resize'
    else w.fly(draft.camera)
    return true
  }
  function closePanel() {
    if (u.panel === 'letters') closeMail()
    else if (!resumeDraft()) setTool()
  }
  function closeMenus() {
    u.modal = null
    u.back = []
  }
  function send(command) {
    if (u.preview || replay || crossingRide) return
    const [cmd, id] = command.split(':')
    if (w.streetLens && ['left', 'right', 'north', 'tilt', 'layers'].includes(cmd)) {
      w.perspective[w.follow] = false
      w.dirty = true
    }
    if (w.follow === 'river' && ['left', 'right', 'north', 'tilt', 'layers'].includes(cmd)) {
      w.follow = false
      w.dirty = true
    }
    if (!u.title && s.status !== 'playing' && !['restart', 'continue', 'title'].includes(cmd)) return
    // Restore the old camera before resuming a draft. If the player accepts
    // the recommendation, let the plan open from the view they're looking at.
    if (briefing.active) {
      const planning = ['visitPlan', 'tutorial', 'briefNext'].includes(cmd)
      briefing.stop(planning)
      if (planning) u.top = false
    }
    if (!['sound', 'confirm', 'dismiss', 'escape', 'council', 'choose'].includes(cmd)) {
      play(['launch', 'load', 'depart'].includes(cmd) ? [523, 784] : [410])
    }
    if (
      u.nightPreview &&
      [
        'speed',
        'pause',
        'depart',
        'restart',
        'build',
        'metro',
        'metroplan',
        'ride',
        'river',
        'network',
        'home',
        'focus',
        'gameday',
        'bridge',
        'traffic',
        'boat',
      ].includes(cmd)
    )
      previewNight(false)
    // Only acknowledge a briefing after the player has acted on it. A
    // reload with the letter open should offer the same help on Continue.
    if (u.modal === 'brief' && ['tutorial', 'briefNext', 'explore', 'dismiss', 'escape'].includes(cmd)) {
      u.briefed = true
      save()
    }
    if ((u.modal === 'visit' && ['visitPlan', 'dismiss', 'escape'].includes(cmd)) || cmd === 'continue') {
      const visit = s.visits.at(-1)
      if (visit?.pending) {
        visit.pending = false
        u.briefed = true
        save()
      }
    }
    if (u.modal === 'council' && ['dismiss', 'escape'].includes(cmd)) {
      const review = s.hearings[u.hearingId]
      if (review?.pending) {
        review.pending = false
        save()
      }
    }
    switch (cmd) {
      case 'hearings':
        setTool('inspect', 'hearings')
        break
      case 'hearingMap':
        if (u.modal !== 'council') return
        closeMenus()
        showMetro(hearings[u.hearingId].route)
        break
      case 'hearingStep':
        hearingPlan(id, null, u.projectHearing)
        break
      case 'council':
        showHearing(id)
        break
      case 'choose':
        if (u.modal === 'council' && choicesFor(s, u.hearingId).includes(id)) u.pledgeChoice = id
        break
      case 'pledge': {
        const area = u.hearingId
        if (u.modal !== 'council' || !signPledge(s, area, u.pledgeChoice)) return
        u.speed = 0
        const { at, rules } = requestFor(area, u.pledgeChoice)
        if (!get(s, at)) {
          closeMenus()
          hearingPlan(at, rules.link)
        }
        save()
        break
      }
      case 'councilGo': {
        const area = u.hearingId
        if (u.modal !== 'council' || s.hearings[area]?.award !== null) return
        const { at, rules } = requestFor(area, s.hearings[area].choice)
        closeMenus()
        if (u.nightPreview) previewNight(false)
        u.speed = 0
        if (id === 'play') u.speed = previousSpeed = 3
        else if (id === 'route') hearingPlan(at, rules.link)
        else if (id === 'link') hearingPlan(rules.link, at)
        else if (id === 'other') hearingPlan(rules.also)
        else if (id === 'district') {
          const next = proposals.find(p => p.district === locate(at).district && !get(s, p.id) && unlocked(s, p))
          if (next) hearingPlan(next.id)
        }
        else if (id === 'station') inspect(get(s, at), true)
        else if (id === 'money' || id === 'trains') setTool(id)
        break
      }
      case 'visitPlan': {
        const visit = s.visits.at(-1)
        const link = visitLink(s, visit)
        closeMenus()
        if (link) plan(link.stop, link.from)
        else showMetro(visit.story)
        break
      }
      case 'brief':
        if (u.modal) u.back.push(u.modal)
        u.modal = 'brief'
        break
      case 'briefNext':
        closeMenus()
        setTool('inspect', 'goals')
        send('suggest')
        return
      case 'lighting':
        previewNight(!u.nightPreview)
        break
      case 'gamenight':
        previewNight(true)
        visit(sights.find((sight) => sight.id === 'csx'))
        break
      case 'close':
        closePanel()
        break
      case 'inspect':
        setTool()
        break
      case 'build':
      case 'stations':
      case 'trains':
      case 'money':
      case 'lines':
        if (cmd === 'build' && resumeDraft()) break
        if (u.panel === cmd) closePanel()
        else {
          const from = u.selected
          setTool(cmd)
          if (cmd === 'build') {
            u.origin = from
            if (from) framePlan()
            else if (w.w > 720) focus({ x: 0, z: 0 }, Math.min((w.w - 420) / 3870, w.h / 2520))
            else focus({ x: 0, z: 0 }, Math.min(w.w / 2800, w.h / 2520))
          }
        }
        break
      case 'metro':
        showMetro(id)
        break
      case 'metroplan':
        planMetro(id)
        break
      case 'station':
        if (u.panel === 'metro') planMetro(id)
        else select(locate(id))
        break
      case 'stop':
        inspect(locate(id), true)
        break
      case 'dest':
        plan(locate(id))
        break
      case 'suggest': {
        const step = advice(s, metrics(s), u.panel === 'goals' ? s.stops.at(-1) : get(s, u.origin))
        if (step.kind === 'link') plan(step.stop, step.from)
        else if (step.kind === 'upgrade') inspect(step.stop, true)
        else if (step.kind === 'metro') showMetro()
        else setTool(step.kind === 'fleet' ? 'trains' : 'money')
        break
      }
      case 'explore':
        closeMenus()
        setTool()
        w.follow = false
        w.home()
        break
      case 'lesson':
        u.back.push(u.modal)
        u.modal = 'lesson'
        break
      case 'practice':
        if (u.modal !== 'lesson' || !canGuide(s,u)) return
        closeMenus()
        u.title = false
        u.briefed = true
        u.practice = true
        u.speed = 0
        setTool()
        w.follow = false
        w.home()
        save()
        break
      case 'endPractice':
        u.practice = false
        break
      case 'tutorial':
        closeMenus()
        u.title = false
        save()
        plan(locate('brooklyn'), 'lavilla')
        break
      case 'focus': {
        const stop = id || u.selected
        const station = w.stations.get(stop)
        if (!station) return
        const switchView = stop === 'stadium' && !!stadiumView(w)
        setTool()
        w.platform = stop
        w.follow = false
        u.top = false
        w.closeUp(station.position, station.rotation.y, switchView)
        break
      }
      case 'landmark': {
        const step = id === 'prev' ? -1 : id === 'next' ? 1 : 0
        const index = (sights.indexOf(w.sight) + step + sights.length) % sights.length
        visit(step ? sights[index] : sights.find((sight) => sight.id === id) || sights[0])
        break
      }
      case 'lens':
        if (w.perspective && Object.hasOwn(w.perspective, w.follow)) {
          w.perspective[w.follow] = !w.perspective[w.follow]
          w.dirty = true
        }
        break
      case 'boat':
      case 'traffic':
      case 'bridge':
      case 'gameday':
        tour(cmd)
        break
      case 'acosta':
        enterCrossing()
        return
      case 'futureVenue':
        enterReplay('stadium-2028')
        return
      case 'westRide':
        enterReplay('riverside')
        return
      case 'bayRide':
      case 'everbankReplay':
        enterReplay(cmd === 'bayRide' ? 'bay-street' : 'everbank-replay')
        return
      case 'board': {
        // A cut keeps the PA and train moving together for the whole chant.
        const switchView = !!stadiumView(w)
        setTool()
        u.top = false
        w.follow = false
        w.fly(stadiumOverview(w), switchView)
        break
      }
      case 'depart':
        u.speed = previousSpeed = 1
        break
      case 'river':
        crossing()
        break
      case 'ride':
        ride(false, id)
        break
      case 'network':
        setTool()
        w.follow = false
        u.top = false
        w.home()
        break
      case 'extend': {
        const a = u.selected
        setTool('build')
        u.origin = a
        framePlan()
        break
      }
      case 'bend':
        u.bending = !u.bending
        break
      case 'destination':
        document.getElementById('to').focus()
        return
      case 'insert': {
        if (u.via.length >= 10) return
        const points = [get(s, u.origin), ...u.via, u.end]
        const a = points[+id],
          b = points[+id + 1]
        if (!a || !b || distance(a, b) < 80) return toast('Drag the handle farther out to fit a bend.')
        rememberPlan(u)
        u.via.splice(+id, 0, bendPosition(u.quote?.path, a, b))
        u.bending = false
        break
      }
      case 'straighten':
        rememberPlan(u)
        u.via.splice(+id, 1)
        u.bending = false
        break
      case 'undo':
        u.bending = false
        u.hover = null
        if (u.edits.length) Object.assign(u, u.edits.pop())
        else if (u.via.length) u.via.pop()
        else if (u.end) u.end = null
        else u.origin = null
        break
      case 'elevated':
      case 'tunnel':
        u.type = cmd
        break
      case 'confirm': {
        quote()
        if (!u.quote?.next || u.quote.price > s.cash) return
        const q = u.quote
        const before = metrics(s)
        const grants = s.grants
        const story = localLetter(q.dest)
        const resolved =
          (story && !connected(s, story) && connected(q.next, story) && story) ||
          letters.find((entry) => !entry.place && !connected(s, entry) && connected(q.next, entry))
        // Opening a pledged station starts the review. Leave time to
        // adjust service before its first 7 PM check.
        if (s.hearings !== q.next.hearings) u.speed = 0
        s = q.next
        const { planningRoute, hearingTarget, projectHearing } = u
        setTool('build')
        u.planningRoute = planningRoute
        if (hearingTarget && !get(s, hearingTarget)) {
          u.hearingTarget = hearingTarget
          u.projectHearing = projectHearing
        }
        u.origin = q.dest.id
        commit(null, true, true)
        u.opened = {
          id: q.dest.id,
          hearing: q.dest.id === hearingTarget && s.hearings[projectHearing] ? projectHearing : null,
          station: !!q.stationPrice,
          price: q.price,
          riders: q.metrics.riders - before.riders,
          grant: s.grants - grants,
          letter: resolved?.id,
        }
        if (s.grants === grants) play([610, 820])
        framePlan()
        break
      }
      case 'upgrade': {
        const n = get(s, u.selected)
        if (n.upgraded || s.cash < accessCost) return
        n.upgraded = true
        s.cash -= accessCost
        const grants = s.grants
        commit(null, true, true)
        if (s.grants > grants) u.grant = { id: n.id, amount: s.grants - grants }
        else toast(n.name + ' upgraded')
        break
      }
      case 'demolish':
        u.modal = 'remove'
        break
      case 'remove': {
        const n = get(s, u.selected),
          edges = connections(s, u.selected)
        if (n.original !== false || edges.length !== 1) return
        s.cash += Math.round(edges[0].price * 0.6)
        s.edges = s.edges.filter((e) => e !== edges[0])
        s.stops = s.stops.filter((p) => p !== n)
        w.planner = cityPlanner(geo, s, w.isWater)
        u.modal = null
        setTool()
        commit(n.name + ' removed')
        break
      }
      case 'buy':
        if (s.cash >= trainCost && s.trains < 40) {
          s.trains++
          s.cash -= trainCost
          commit('Train added to service')
        }
        break
      case 'sell':
        if (s.trains > 1) {
          s.trains--
          s.cash += 750000
          commit('Train sold')
        }
        break
      case 'pricier':
      case 'cheaper':
        s.fare = Math.min(5, Math.max(0, s.fare + (cmd === 'pricier' ? 0.25 : -0.25)))
        commit(null, false)
        break
      case 'waterfront':
        setTool('inspect', 'waterfront')
        focus({ x: 1850, z: 375 }, Math.min(2.3, w.w / 610))
        break
      case 'letter':
        openMail(id)
        break
      case 'letters':
        if (u.panel === 'letters' && !u.letter) closeMail()
        else openMail(null)
        break
      case 'goals':
      case 'stadium':
        setTool('inspect', cmd)
        if (cmd === 'stadium')
          focus({ x: 2010, z: 196 }, Math.min(1.25, (w.w > 720 ? w.w - 280 : w.w) / 1070))
        break
      case 'visit':
        if (id === 'stadium') {
          send('stadium')
          return
        }
        plan(locate(id))
        break
      case 'pause':
        u.speed = u.speed ? 0 : previousSpeed
        if (!u.speed) save()
        break
      case 'speed':
        u.speed = Number(id)
        if (u.speed) previousSpeed = u.speed
        else save()
        break
      case 'in':
      case 'out':
        w.zoom(cmd === 'in' ? 1.36 : 1 / 1.36)
        break
      case 'home':
        w.platform = null
        w.follow = false
        u.top = false
        w.home()
        break
      case 'left':
      case 'right':
        if (!w.fallback) w.fly({ rotation: w.rotation + ((cmd === 'right' ? 1 : -1) * Math.PI) / 6 })
        break
      case 'north':
        if (!w.fallback) w.fly({ rotation: 0 })
        else toast('North is fixed in the compatible view.')
        break
      case 'tilt':
        u.top = !u.top
        w.fly({ pitch: u.top ? 1.47 : 0.56 })
        break
      case 'layers':
        u.layers = !u.layers
        break
      case 'sound':
      case 'intercom':
      case 'voice':
      case 'residentVoice':
      case 'reduce':
      case 'stadium2028':
      case 'low':
      case 'labels':
      case 'routes':
      case 'demand':
        u[cmd] = !u[cmd]
        if (cmd === 'stadium2028') {
          w.stadium2028 = u.stadium2028
          w.dirty = true
          w.renderer.shadowMap.needsUpdate = true
        }
        if (cmd === 'sound') play([660, 880])
        // The intercom can be the only audio the player has enabled.
        if (cmd === 'intercom' && u.intercom && !u.sound) play([])
        if (cmd === 'reduce') {
          w.reduce = u.reduce
          w.dirty = true
        }
        if (cmd === 'low') {
          w.low = u.low
          w.renderer.shadowMap.enabled = !u.low
          w.renderer.shadowMap.needsUpdate = true
          w.resize()
        }
        save()
        break
      case 'menu':
        save()
        u.modal = 'menu'
        break
      case 'title':
        save()
        closeMenus()
        u.practice = false
        u.title = true
        previewNight(false)
        u.speed = 0
        document.getElementById('toast').hidden = true
        if (location.hash) history.replaceState(null, '', location.pathname + location.search)
        break
      case 'load':
        closeMenus()
        if (!u.briefed && !s.visits.at(-1)?.pending && s.status === 'playing') u.modal = 'brief'
        u.title = false
        u.speed = 0
        w.dirty = true
        break
      case 'launch':
        if (u.saved) u.modal = 'reset'
        else {
          u.title = false
          w.dirty = true
          u.briefed = false
          u.modal = 'brief'
          save()
        }
        break
      case 'help':
      case 'settings':
      case 'reset':
        if (u.modal) u.back.push(u.modal)
        u.modal = cmd
        break
      case 'dismiss':
      case 'escape':
        if (u.modal) u.modal = u.back.pop() || null
        else if (u.title) return
        else if (u.layers) u.layers = false
        else if (u.nightPreview) previewNight(false)
        else if (u.panel === 'letters') {
          if (u.letter) u.letter = null
          else closeMail()
        } else if (u.panel || u.tool !== 'inspect') closePanel()
        else {
          save()
          u.modal = 'menu'
        }
        break
      case 'restart': {
        u.practice = false
        u.briefed = false
        s = newGame()
        pass = career(s)
        newStamp = null
        w.planner = cityPlanner(geo, s, w.isWater)
        riderRecord = 0
        closeMenus()
        u.title = false
        u.speed = 0
        previousSpeed = 1
        w.clock = 0
        w.stations.clear()
        w.goal = null
        setTool()
        u.type = 'elevated'
        commit(null)
        ride(true)
        u.modal = 'brief'
        break
      }
      case 'continue':
        closeMenus()
        s.status = 'playing'
        setTool()
        save()
        break
    }
    render()
  }
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button')
    if (!button || button.disabled) return
    if (button.dataset.stop) send('station:' + button.dataset.stop)
    else if (button.dataset.action) send(button.dataset.action)
  })
  document.getElementById('dialog').addEventListener('cancel', (e) => {
    e.preventDefault()
    send('escape')
  })
  document.addEventListener('input', (e) => {
    if (e.target.id === 'volume') {
      u.volume = +e.target.value
      document.getElementById('volumeValue').textContent = u.volume + '%'
      save()
    }
  })
  document.addEventListener('change', (e) => {
    const { id, value } = e.target
    if (u.preview) return
    if (id === 'volume') return play([580])
    if (id === 'corridor') return send('metro:' + value)
    if (id === 'sight') return send('landmark:' + value)
    if (id === 'to' || id === 'from') rememberPlan(u)
    if (id === 'from') {
      u.origin = value || null
      u.via = []
      u.bending = false
      if (!value || value === u.end?.id) u.end = null
    } else if (id === 'to') {
      if (!u.origin && value)
        u.origin = nearest(
          s.stops.filter((n) => n.id !== value),
          locate(value),
        ).id
      u.end = value ? locate(value) : null
    } else return
    framePlan()
    render()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      crossingRide?.pause?.()
      replay?.pause()
      intercom?.pause()
      cabin?.dispose()
      save()
    }
  })
  window.addEventListener('pagehide', save)
  window.addEventListener('resize', () => {
    if (crossingRide) return crossingRide.resize?.()
    w.resize()
    if (replay) {
      map.resize()
      replay.resize()
      return
    }
    if (briefing.active) briefing.resize()
    else if (u.panel === 'build' && u.end) fitDraft = 'resize'
    else if (u.panel === 'metro') showMetro(u.corridor, true)
    else if (w.follow === 'river') w.dirty = true
    else if (w.follow === 'train') {
      const { model } = onboard(w)
      w.closeUp(model.position, Math.atan(Math.tan(model.rotation.y)), true)
    }
    else if (w.platform) {
      const station = w.stations.get(w.platform)
      w.closeUp(station.position, station.rotation.y, true)
    } else if (w.follow === 'landmark') {
      w.fly(sightView(w, w.sight), true)
    } else if (w.follow === 'bridge' || w.follow === 'gameday') {
      tour(w.follow, true)
    } else if (w.follow) {
      w.tracking--
      tour(w.follow, true)
    }
    map.resize()
    render()
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    save()
    location.replace(location.pathname + '?compat' + (replay ? '#everbank-replay' : ''))
  })
  const redraw = () => {
    inkDirty = true
  }
  const editor = trackEditor(map, u, () => s, render, redraw, play)
  const mapInUse = bindInput(w, u, send, land, redraw, editor)
  w.clock = s.elapsed
  w.rebuild(s)
  function openView() {
    u.practice = false
    let view = location.hash.slice(1)
    if (view === 'riverside' && w.fallback) {
      view = 'city'
      history.replaceState(null, '', location.pathname + location.search + '#city')
      toast('The Avondale ride needs WebGL 2. The city map is still available.')
    }
    if (crossingRide) crossingRide.closeDialog()
    if (replay) leaveReplay()
    else if (!view && !u.title) save()
    briefing.stop()
    closeMenus()
    u.title = !view
    if (u.title) u.speed = 0
    if (view === 'acosta' || view === 'landmarks') {
      u.title = true
      u.speed = 0
      render()
      enterCrossing()
      return
    }
    if (replays.includes(view)) {
      enterReplay(view)
      return
    }
    if (view === 'how-to-play') {
      // A shared lesson link should be safe to open over an existing save.
      u.title = true
      u.speed = 0
      u.back = ['help']
      u.modal = 'lesson'
      history.replaceState(null, '', location.pathname + location.search)
      render()
      return
    }
    previewNight(view.startsWith('night/'))
    if (view === 'night/river') crossing()
    else if (view === 'perspective' || view === 'night/perspective') {
      if (w.perspective) w.perspective.train = true
      ride(true)
    }
    else if (view === 'night/traffic' || view === 'night/boat') tour(view.slice(6), true)
    else if (view.startsWith('night/'))
      visit(
        sights.find((sight) => sight.id === view.slice(6)) || sights.find((sight) => sight.id === 'csx'),
        true,
      )
    else if (view.startsWith('platform/') && get(s, view.slice(9))) send('focus:' + view.slice(9))
    else if (view.startsWith('landmark/'))
      visit(sights.find((sight) => sight.id === view.slice(9)) || sights[0], true)
    else if (view === 'metro' || view.startsWith('metro/')) showMetro(view.slice(6), true)
    else if (view === 'stadium') send('board')
    else if (view === 'hearings') setTool('inspect', 'hearings')
    else if (view === 'goals') setTool('inspect', 'goals')
    else if (view === 'fscj' || view === 'fscj-south' || view.startsWith('hearing/')) {
      const area = view === 'fscj' ? downtown : view === 'fscj-south' ? south : view.slice(8)
      if (view === 'fscj-south' && !unlocked(s, locate(south))) showMetro('southeast', true)
      else {
        setTool('inspect', 'hearings')
        if (s.status === 'playing' && !pendingNotice() && Object.hasOwn(hearings, area)) {
          showHearing(area)
          const request = requestFor(area, u.pledgeChoice)
          if (request && get(s, request.at)) inspect(get(s, request.at), true)
          else if (request) hearingPlan(request.at, request.rules.link)
        }
      }
    }
    else if (view === 'commute') tour('bridge', true)
    else if (view === 'gameday') tour('gameday', true)
    else if (view === 'build') {
      if (u.tool !== 'build') send('build')
    } else if (view === 'boat' || view === 'traffic') tour(view, true)
    else if (view === 'mayor') {
      ride(true)
      if (s.status === 'playing' && !s.visits.at(-1)?.pending) u.modal = 'brief'
    } else if (view === 'river') crossing()
    else if (view === 'city') send('network')
    else ride(true)
    render()
  }
  window.addEventListener('hashchange', openView)
  openView()
  if (!u.title && !replay) await w.detail?.preload()
  let prev = performance.now(),
    lastDraw = -100
  function frame(now) {
    const dt = Math.min(0.12, (now - prev) / 1000)
    prev = now
    if (crossingRide) {
      crossingRide.draw?.(dt)
      requestAnimationFrame(frame)
      return
    }
    if (w.low) w.detail?.frame(now)
    if (replay) {
      const running = replay.update(dt)
      updateRide(now, running ? 1 : 0)
      if (w.dirty || running) {
        updateLighting(w, w.kismetMinutes)
        updateKismet(w)
        w.draw()
        map.draw(replay.city, {})
      }
      requestAnimationFrame(frame)
      return
    }
    if (u.title) {
      intercom?.dispose()
      cabin?.dispose()
      requestAnimationFrame(frame)
      return
    }
    // A service day can end while a player is dragging track. Finish the
    // gesture before opening the dialog, even if they release off the map.
    if (canVisit()) render(false)
    const speed = u.modal || s.status !== 'playing' || document.hidden ? 0 : [0, 1, 3, 8][u.speed]
    const previousLevel = s.metroLevel
    if (advanceTime(s, dt * speed)) {
      report()
      if ((get(s, 'arena') || get(s, 'stadium')) && eventIn(s) === 0)
        toast('Game day! Check your train capacity.')
      if (s.metroLevel > previousLevel) {
        const tier = levels[s.metroLevel]
        toast(tier.name + ' unlocked · ' + money(tier.grant) + ' grant')
      }
      render(s.metroLevel > previousLevel)
      save()
    }
    const { minutes, peak } = serviceClock(s)
    if (minutes !== w.minutes || peak !== w.peak) {
      w.minutes = minutes
      w.peak = peak
      w.gameTraffic = gameTraffic(s, minutes)
      updateClock(minutes, peak, u.nightPreview)
    }
    w.homeGame = !!u.nightPreview || eventIn(s) === 0
    w.kismetMinutes = u.nightPreview ? 1090 : 420 + (s.elapsed * 720) / secondsPerDay
    briefing.update()
    w.update(dt, speed)
    updateRide(now, s.status === 'playing' ? speed : 0)
    if (w.dirty || speed) {
      updateLighting(w, w.kismetMinutes)
      updateKismet(w)
      if (w.follow === 'landmark' && w.sight.kind === 'vessel' && !w.goal && w.kismet.visible) {
        const view = sightView(w, w.sight)
        if (w.x !== view.x || w.z !== view.z) w.fly({ x: view.x, z: view.z }, true)
      }
    }
    const changed = w.dirty
    if (changed) map.layout(s, u)
    if (changed || ((w.follow || w.platform) && speed)) updateCameraBar(s, u, w)
    if (changed || (speed && now - lastDraw > (u.low ? 49 : 32))) {
      w.draw()
      lastDraw = now
      inkDirty = true
    }
    if (inkDirty) {
      map.draw(s, briefing.active ? {} : u)
      inkDirty = false
    }
    requestAnimationFrame(frame)
  }
  frame(prev)
  document.getElementById('boot').remove()
}

start().catch((error) => {
  console.error(error)
  const boot = document.getElementById('boot')
  boot.innerHTML = 'Jacksonville could not load. <a href="/?compat">Open the compatible map view</a>'
})
