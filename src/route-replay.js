import { Group } from 'three'
import { icon, speedIcon } from './icons.js'
import { stationFlow } from './passengers.js'
import './everbank-replay.css'

function timestamp(t) {
  return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
}

function controls(full, duration, cinematic, west) {
  const dialog = document.createElement('dialog')
  if (west) dialog.className = 'westRide'
  dialog.id = 'replayControls'
  dialog.setAttribute('aria-labelledby', 'replayTitle')
  dialog.innerHTML = `
    <div class="replaySign">
      <span>${west ? 'LaVilla to Avondale' : full ? 'Bay Street to EverBank' : 'Jaguars game day'}</span>
      <h2 id="replayTitle">${west ? 'LaVilla' : 'EverBank Stadium'}</h2>
    </div>
    ${
      full
        ? `${west ? '<div class="replayJump"><select aria-label="Jump to a stop or landmark"></select>' + icon('ChevronDown', 16) + '</div>' : '<button data-replay="design" role="switch" aria-label="2028 stadium design">2028 design</button>'}
    <button data-replay="lights" aria-label="Night view" role="switch" aria-checked="false">Night view</button>`
        : ''
    }
    <button data-replay="exit" aria-label="Exit replay">${icon('X', 18)} Exit replay</button>
    <div class="replayStrip">
      ${
        full
          ? `<div class="replayTimeline">
        <output>0:00</output>
        <input type="range" min="0" max="${duration}" value="0" step="any" aria-label="Ride time" aria-valuetext="0:00">
        <span>${timestamp(duration)}</span>
      </div>`
          : '<div class="replayProgress"><i></i></div>'
      }
      <button data-replay="play" autofocus></button>
      <button data-replay="restart" aria-label="Restart replay" title="Restart replay">${icon('RotateCcw', 18)}</button>
      <div role="group" aria-label="Camera">
        ${cinematic ? '<button data-replay="tour" title="Cinematic tour (4)">Cinematic</button>' : ''}
        <button data-replay="train" title="Follow the train (1)">${icon('TrainFront', 18)} Ride</button>
        ${
          west
            ? (cinematic
                ? '<button data-replay="window" title="Front window (2)">Front window</button>'
                : '') + '<button data-replay="aerial" title="Follow from above (3)">Overhead</button>'
            : `<button data-replay="platform" title="Watch the platform (2)">Platform</button>
        <button data-replay="boards" title="Watch the scoreboards (3)">Scoreboards</button>
        ${cinematic ? '<button data-replay="venue" title="Stadium flyover (5)">Flyover</button>' : ''}`
        }
      </div>
    </div>`
  document.body.append(dialog)
  dialog.append(document.getElementById('credit'))
  dialog.showModal()
  return dialog
}

// Use the city's renderer and scenery, but keep the player's trains, stops
// and passenger queues parked together while the demonstration runs.
export function parkNetwork(w) {
  const keys = [
    'network',
    'deck',
    'stations',
    'services',
    'trains',
    'ridership',
    'trackState',
    'planner',
    'clock',
    'firstGame',
    'gameTraffic',
    'peak',
    'follow',
    'platform',
    'rideIndex',
    'x',
    'z',
    'rotation',
    'pitch',
    'scale',
    'goal',
    'flightTime',
    'regionMap',
    'streetLens',
    'stadium2028',
    'boardCutaway',
    'perspective',
    'homeGame',
    'kismetMinutes',
  ]
  const parked = Object.fromEntries(keys.map((key) => [key, w[key]]))
  w.perspective = { ...w.perspective, train: false }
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

export function replayPlayer(
  w,
  {
    city,
    train,
    start,
    startClock,
    resetAudio,
    exit,
    restore,
    full,
    preview = false,
    duration,
    jumps,
    setup,
    silentCue = () => null,
    cleanup,
  },
) {
  const west = !!jumps
  const cinematic = full && !w.low
  const dialog = controls(full, duration, cinematic, west)
  const journey = setup(dialog.querySelector('h2'))
  const views = west
    ? ['train', 'window', 'aerial', 'tour']
    : ['train', 'platform', 'boards', 'tour', 'venue']
  const design = dialog.querySelector('[data-replay="design"]')
  if (preview) w.stadium2028 = true
  function showDesign() {
    design.setAttribute('aria-checked', String(w.stadium2028))
    w.renderer.shadowMap.needsUpdate = true
    w.dirty = true
  }
  if (design) showDesign()
  const slider = dialog.querySelector('input')
  const readout = dialog.querySelector('output')
  const playback = dialog.querySelector('[data-replay="play"]')
  const progress = dialog.querySelector('.replayProgress i')
  const cameras = dialog.querySelectorAll('[role="group"] button')
  let angle = preview ? (cinematic ? 'venue' : 'boards') : cinematic ? 'tour' : 'train',
    playing = false,
    time = 0,
    night = false
  function camera(view) {
    angle = view
    for (const button of cameras) button.setAttribute('aria-pressed', String(button.dataset.replay === view))
    journey.camera(view, time)
  }
  function setPlaying(run) {
    playing = run
    if (run) start()
    const label = run ? 'Pause' : time >= duration ? 'Replay' : 'Play'
    playback.setAttribute('aria-label', label)
    playback.innerHTML = speedIcon(run ? 0 : 1) + label
  }
  function seek(seconds) {
    resetAudio()
    // Native sliders can round their fractional maximum down by a few
    // decimal places. Seeking to the end should always offer Replay.
    time = seconds >= duration - 0.001 ? duration : Math.max(0, seconds)
    if (slider) slider.value = time
    w.clock = startClock + time
    w.fanShot = null
    w.dirty = true
    let seed = 0
    for (const station of w.stations.values()) station.userData.flow = stationFlow(w.clock, seed++)
    w.update(0, 0)
    camera(angle)
    setPlaying(playing && time < duration)
  }
  if (slider) slider.oninput = () => seek(slider.valueAsNumber)
  if (jumps) {
    const jump = dialog.querySelector('select')
    jump.add(new Option('Jump to…', ''))
    jump.options[0].disabled = true
    for (const [group, places] of Object.entries(jumps)) {
      if (!cinematic && group === 'Landmarks') continue
      const section = document.createElement('optgroup')
      section.label = group
      for (const [name, second] of places) section.append(new Option(name, second))
      jump.append(section)
    }
    jump.onchange = () => {
      if (jump.selectedOptions[0]?.parentElement.label === 'Landmarks') camera('tour')
      seek(Number(jump.value))
      jump.selectedIndex = 0
    }
  }
  function act(key) {
    if (key === 'exit') exit()
    else if (key === 'lights') {
      night = !night
      dialog.querySelector('[data-replay="lights"]').setAttribute('aria-checked', String(night))
      w.renderer.shadowMap.needsUpdate = true
      w.dirty = true
    } else if (key === 'design') {
      w.stadium2028 = !w.stadium2028
      showDesign()
    } else if (views.includes(key) && dialog.querySelector('[data-replay="' + key + '"]')) camera(key)
    else if (key === 'restart' || time >= duration) {
      seek(0)
      if (!playing) setPlaying(true)
    } else setPlaying(!playing)
  }
  dialog.onclick = (e) => {
    const button = e.target.closest('[data-replay]')
    if (button) act(button.dataset.replay)
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    exit()
  }
  dialog.onkeydown = (e) => {
    if (dialog.hasAttribute('aria-busy')) return
    // Tab and Enter tell bindInput that the player is navigating controls.
    if (e.key === 'Tab' || e.key === 'Enter') return
    e.stopPropagation()
    if (e.target.matches('select')) return
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (full && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault()
      seek(time + (e.key === 'ArrowRight' ? 5 : -5))
      return
    }
    // A pointer-selected camera keeps the playback shortcut. A keyboard
    // selection gets the button's native Space action, including Exit.
    if (e.key === ' ' && !document.body.classList.contains('pointerInput') && e.target.matches('button'))
      return
    const key = e.key === ' ' ? 'play' : views[Number(e.key) - 1]
    if (key) {
      e.preventDefault()
      if (!e.repeat) act(key)
    }
  }
  if (preview) seek(110)
  else {
    camera(angle)
    setPlaying(false)
  }
  // Prepare the whole platform before Play, including the passengers
  // who only come into frame as the camera pans past the train.
  if (w.detail && !w.fallback) {
    dialog.setAttribute('aria-busy', 'true')
    dialog.querySelector('.replayStrip').inert = true
    const status = document.createElement('div')
    status.className = 'replayLoading'
    status.setAttribute('role', 'status')
    status.textContent = 'Boarding passengers…'
    dialog.append(status)
    w.detail.preload(true).finally(() => {
      if (!dialog.open) return
      w.dirty = true
      dialog.removeAttribute('aria-busy')
      dialog.querySelector('.replayStrip').inert = false
      status.remove()
      playback.focus({ preventScroll: true })
    })
  }
  return {
    city,
    train,
    resize: () => camera(angle),
    pause: () => setPlaying(false),
    silentCue: () => silentCue(time),
    update(dt) {
      const step = playing ? Math.min(dt, duration - time) : 0
      if (!step && !w.dirty) return false
      time = Math.min(duration, time + step)
      journey.update(step, time, night, angle)
      if (full) {
        slider.value = time
        const text = timestamp(time)
        if (readout.textContent !== text) {
          readout.textContent = text
          slider.setAttribute('aria-valuetext', text)
        }
      } else progress.style.transform = `scaleX(${time / duration})`
      if (time >= duration && playing) {
        setPlaying(false)
        w.dirty = true
      }
      return playing
    },
    close() {
      resetAudio()
      cleanup?.()
      restore()
      document.getElementById('hud').append(document.getElementById('credit'))
      dialog.close()
      dialog.remove()
    },
  }
}
