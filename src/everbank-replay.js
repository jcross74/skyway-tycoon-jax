import { Group } from 'three'
import { eventIn, gameTraffic, newGame, pregameArrival, proposals, serviceClock, survey } from './game.js'
import { cityPlanner } from './routing.js'
import { stationFlow, dwell } from './passengers.js'
import { stadiumOverview, updateScoreboards } from './scoreboard.js'
import { icon, speedIcon } from './icons.js'
import './everbank-replay.css'

const lead = 14
const duration = lead + 4
const views = ['train', 'platform', 'boards']

function controls() {
  const dialog = document.createElement('dialog')
  dialog.id = 'replayControls'
  dialog.setAttribute('aria-labelledby', 'replayTitle')
  dialog.innerHTML = `
    <div class="replaySign">
      <span>Jaguars game day</span>
      <h2 id="replayTitle">EverBank Stadium</h2>
    </div>
    <button data-replay="exit" aria-label="Exit replay">${icon('X', 18)} Exit replay</button>
    <div class="replayStrip">
      <div class="replayProgress"><i></i></div>
      <button data-replay="play" autofocus></button>
      <button data-replay="restart" aria-label="Restart replay" title="Restart replay">${icon('RotateCcw', 18)}</button>
      <div role="group" aria-label="Camera">
        <button data-replay="train" title="Follow the train (1)">${icon('TrainFront', 18)} Ride</button>
        <button data-replay="platform" title="Watch the platform (2)">Platform</button>
        <button data-replay="boards" title="Watch the scoreboards (3)">Scoreboards</button>
      </div>
    </div>`
  document.body.append(dialog)
  dialog.append(document.getElementById('credit'))
  dialog.showModal()
  return dialog
}

// Use the city's renderer and scenery, but keep the player's trains, stops
// and passenger queues parked together while the demonstration runs.
function parkNetwork(w) {
  const keys = [
    'network', 'deck', 'stations', 'services', 'trains', 'ridership', 'trackState', 'planner',
    'clock', 'firstGame', 'gameTraffic', 'peak', 'follow', 'platform', 'rideIndex',
    'x', 'z', 'rotation', 'pitch', 'scale', 'goal', 'flightTime', 'regionMap',
  ]
  const parked = Object.fromEntries(keys.map(key => [key, w[key]]))
  w.network.visible = false
  w.network = new Group()
  w.scene?.add(w.network)
  Object.assign(w, { deck: null, stations: null, firstGame: null, goal: null, regionMap: false })
  return () => {
    w.deck.dispose()
    w.network.removeFromParent()
    Object.assign(w, parked)
    w.network.visible = true
    w.fanShot = w.cutaway = w.minutes = null
    w.clearTracks?.(w.trackState)
    w.renderer.shadowMap.needsUpdate = true
    w.apply()
  }
}

export function everbankReplay(w, geo, { start, resetAudio, exit }) {
  const base = newGame()
  const site = proposals.find(stop => stop.id === 'stadium')
  const planner = cityPlanner(geo, base, w.isWater)
  const { next: city } = survey(base, 'central', site, [], 'elevated', w.isWater, planner)
  city.day += eventIn(city)
  city.elapsed = pregameArrival - lead
  const restore = parkNetwork(w)
  w.planner = planner
  w.clock = city.elapsed
  w.rebuild(city)
  w.rideIndex = w.trains.findIndex(t => !t.stop && t.next === 'stadium' && Math.abs(t.secondsToStop - lead) < .01)
  const train = w.trains[w.rideIndex]
  // Time an emptying return service to meet the special over East Bay.
  // Use a second real fleet unit on its own guideway and timetable.
  const returning = w.trains.find(t => t !== train && t.line === train.line)
  returning.offset = train.service.stops.get('stadium') + dwell + lead - 3.3 - w.clock
  w.update(0, 0)
  const dialog = controls()
  const playback = dialog.querySelector('[data-replay="play"]')
  const progress = dialog.querySelector('.replayProgress i')
  const cameras = dialog.querySelectorAll('[role="group"] button')
  let angle = 'train', playing = false, time = 0
  // Keep the hotel beyond the roadway as the two trains pass. Ease around
  // the northbound bend so the opening doors face the viewer on arrival.
  const bayYaw = Math.atan(Math.tan(train.model.rotation.y)) + Math.PI
  const platformYaw = w.stations.get('stadium').rotation.y
  function rideYaw() {
    const u = w.reduce ? 0 : Math.max(0, Math.min(1, (time - 3) / 6))
    return bayYaw + (platformYaw - bayYaw) * u * u * (3 - 2 * u)
  }

  function camera(view) {
    angle = view
    for (const button of cameras) button.setAttribute('aria-pressed', String(button.dataset.replay === view))
    w.platform = view === 'platform' ? 'stadium' : null
    w.follow = view === 'train' ? 'train' : false
    if (view === 'boards') w.fly(stadiumOverview(w), true)
    else if (w.platform) {
      const station = w.stations.get('stadium')
      w.closeUp(station.position, station.rotation.y, true)
    } else w.closeUp(train.model.position, rideYaw(), true)
  }
  function setPlaying(run) {
    playing = run
    if (run) start()
    const label = run ? 'Pause' : time >= duration ? 'Replay' : 'Play'
    playback.setAttribute('aria-label', label)
    playback.innerHTML = speedIcon(run ? 0 : 1) + label
  }
  function restart() {
    resetAudio()
    time = 0
    w.clock = city.elapsed = pregameArrival - lead
    let seed = 0
    for (const station of w.stations.values()) station.userData.flow = stationFlow(w.clock, seed++)
    w.update(0, 0)
    camera(angle)
    setPlaying(true)
  }
  function act(key) {
    if (key === 'exit') exit()
    else if (views.includes(key)) camera(key)
    else if (key === 'restart' || time >= duration) restart()
    else setPlaying(!playing)
  }
  dialog.onclick = e => {
    const button = e.target.closest('[data-replay]')
    if (button) act(button.dataset.replay)
  }
  dialog.oncancel = e => {
    e.preventDefault()
    exit()
  }
  dialog.onkeydown = e => {
    // Tab and Enter tell bindInput that the player is navigating controls.
    if (e.key === 'Tab' || e.key === 'Enter') return
    e.stopPropagation()
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    // A pointer-selected camera keeps the playback shortcut. A keyboard
    // selection gets the button's native Space action, including Exit.
    if (e.key === ' ' && !document.body.classList.contains('pointerInput') && e.target.matches('button')) return
    const key = e.key === ' ' ? 'play' : views[Number(e.key) - 1]
    if (key) {
      e.preventDefault()
      if (!e.repeat) act(key)
    }
  }
  camera(angle)
  setPlaying(false)
  return {
    city, train,
    resize: () => camera(angle),
    pause: () => setPlaying(false),
    // Without the intercom, place the same 3.65 s response just before arrival.
    silentCue() {
      const elapsed = time - (lead - 1.5 - 3.65)
      return elapsed >= -2 && elapsed < 3.65 ? { elapsed, duration: 3.65 } : null
    },
    update(dt) {
      const step = playing ? Math.min(dt, duration - time) : 0
      if (!step && !w.dirty) return false
      time = Math.min(duration, time + step)
      city.elapsed = pregameArrival - lead + time
      w.homeGame = true
      w.minutes = w.kismetMinutes = serviceClock(city).minutes
      w.gameTraffic = gameTraffic(city)
      if (angle === 'train' && !w.fallback && w.rotation !== rideYaw() - 0.4) {
        w.rotation = rideYaw() - 0.4
        w.apply()
      }
      w.update(step, step ? 1 : 0)
      progress.style.transform = `scaleX(${time / duration})`
      if (time >= duration && playing) {
        setPlaying(false)
        w.dirty = true
      }
      return playing
    },
    close() {
      resetAudio()
      updateScoreboards(w, false)
      restore()
      document.getElementById('hud').append(document.getElementById('credit'))
      dialog.close()
      dialog.remove()
    },
  }
}
