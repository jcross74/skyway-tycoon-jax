import {
  levels,
  lockReason,
  extensions,
  routeStops,
  unlocked,
  requiredLevel,
  regionalGoal,
  awardStops,
  itineraries,
  corridors,
  isCampus,
  routeAward,
} from './metro.js'
import { sights } from './sights.js'
import { onboard, stadiumView } from './ride.js'
import { career } from './career.js'
import { icon, art, speedIcon } from './icons.js'
import {
  targets,
  eventIn,
  kickoff,
  finalWhistle,
  waterfront,
  get,
  proposals,
  connections,
  metrics,
  milestones,
  trainCost,
  accessCost,
} from './game.js'
import { syncIntroRide } from './introRide.js'
import { canGuide, filmLength, guideFirstRoute, lessonView, playLesson, routeGuide } from './first-route.js'
import { connected, letters, letterFor, localLetter, localStop, placeName, requestState } from './letters.js'
import { advice, fareForecast, upgradeForecast } from './advice.js'
import { projectForecast } from './project-forecast.js'
import { hearingOptions, testimony } from './hearing.js'
import { briefings, stories, visitLink } from './mayor.js'
import { speakAtHearing } from './resident-speech.js'
import { animatePortrait } from './portrait.js'
import { linesFor } from './world.js'

import { number, dollars, money } from './format.js'
export { number, dollars, money } from './format.js'
import { councilDialog, councilLink, councilList, hearingDirectory, hearingsButton, stationHearing } from './council-ui.js'
import { namedStops } from './service-map.js'
import { downtown, south, hearingFor } from './council.js'
const mi = (n) => (n / 1609.344).toFixed(2) + ' mi'
// Track is priced to the nearest thousand. A small bend can change the
// quote by less than the $10,000 rounding used in the HUD.
const cost = (n) => n >= 1e6 && n % 10000 ? '$' + (n / 1e6).toFixed(3) + 'M' : money(n)
const positive = (n) => (n >= 0 ? '+' : '') + money(n)
const nchange = (n) => (n >= 0 ? '+' : '') + number(n)
const escape = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const el = (id) => document.getElementById(id)
const tools = {
  inspect: 'Inspect',
  build: 'Build',
  stations: 'Stations',
  lines: 'Lines',
  trains: 'Trains',
  money: 'Finances',
}
const toolIcons = {
  inspect: 'Search',
  build: 'TrainTrack',
  stations: 'MapPin',
  lines: 'Route',
  trains: 'TrainFront',
  money: 'Coins',
  trophy: 'Trophy',
}
const toolIcon = (key) => icon(toolIcons[key], 26, 1.8)
const button = (key, name, glyph, cls = 'square') =>
  `<button data-action="${key}" class="${cls}" title="${name}" aria-label="${name}">${icon(glyph)}</button>`
const action = (key, text, disabled = false, cls = 'primary') =>
  `<button data-action="${key}" class="${cls}" ${disabled ? 'disabled' : ''}>${text}</button>`
const row = (label, value, cls = '') =>
  `<div class="row"><span>${label}</span><strong class="${cls}">${value}</strong></div>`
const bar = (v, max) => `<div class="bar"><i style="width:${Math.min(100, (100 * v) / max)}%"></i></div>`
// Let the illustration identify the department. Keep variable station names
// on a wider, quieter patch of sky so long place names can wrap.
function title(name, scene = 'skyline', close = 'close') {
  const length = name.replace(/&\w+;/g, ' ').length
  const fit = length > 22 ? 'long' : length > 14 ? 'wide' : length > 10 ? 'medium' : 'short'
  return `<div class="paneltitle landscape ${scene}" data-fit="${fit}"><h2>${name}</h2>${button(close, 'Close', 'X', 'close')}</div>`
}
const toggle = (key, label, on) =>
  `<button class="row toggle" data-action="${key}" role="switch" aria-checked="${on}">${label}<span></span></button>`
const speedLabels = ['Pause', 'Play', 'Fast forward', 'Maximum speed']
const options = (arr, id) =>
  arr
    .map((p) => `<option value="${p.id}" ${p.id === id ? 'selected' : ''}>${escape(p.name)}</option>`)
    .join('')
function stat(cls, label, img, target) {
  return `<button class="stat ${cls}" data-action="${target}"><i>${icon(img, 23, 2.5)}</i><span>${label}<strong id="${cls}"></strong></span></button>`
}

export function setup() {
  el('hud').innerHTML = `
    <header>
      <div class="stats card">
        <button class="brand" data-action="menu" aria-haspopup="dialog" aria-label="Pause menu" title="Pause menu (Esc)"><img src="/skyway-title.webp" alt="">${icon('Menu', 23, 2.8)}</button>
        ${stat('funds', 'Funds', 'Wallet', 'money')}
        ${stat('riders', 'Daily riders', 'UsersRound', 'stations')}
        ${stat('net', 'Profit / mo.', 'TrendingUp', 'money')}
      </div>
      <div id="goalwrap"><button id="goal" data-action="goals" title="City milestones"></button><button id="letters" data-action="letters" aria-label="Letters to the mayor" title="Letters to the mayor">${icon('Mail', 19)}<span>Letters</span></button></div>
      <div class="topright card">
        <div class="time">
          <button class="date" data-action="lighting" title="Preview game night">
            <i id="sun">${icon('Sun', 25)}</i><i id="moon" hidden>${icon('Moon', 25)}</i>
            <span class="clock">
              <span id="date"></span>
              <span id="serviceTime"></span>
              <span id="rush" hidden></span>
            </span>
          </button>
          <div class="speeds" role="group" aria-label="Simulation speed">${speedLabels.map((name, i) => `<button aria-label="${name}" title="${name} · ${i ? [0, 1, 3, 8][i] + '× (' + i + ')' : 'Space'}" data-action="speed:${i}">${i < 2 ? speedIcon(i) : [0, 1, 3, 8][i] + '×'}</button>`).join('')}</div>
        </div>
        ${button('settings', 'Settings', 'Settings', 'gear')}
      </div>
    </header>
    <div id="arrival" role="status" aria-atomic="true" hidden><span></span><strong></strong><small></small></div>
    <figure id="arrivalPrint" hidden>
      <figcaption><strong></strong><small></small></figcaption>
    </figure>
    <div id="cameraBar" role="group" aria-label="View">
      <button id="platformName" data-action="stop:lavilla">${icon('TrainFront', 18)}<span></span></button>
      <div id="platformTraffic" hidden>
        <span id="platformRiders"></span>
        <span id="platformGame" hidden>Jaguars game day</span>
        <span id="platformFlow" title="Passengers getting off and on this train" hidden></span>
      </div>
      <button data-action="landmark" hidden>${icon('Landmark', 18)} Landmarks</button>
      <div id="sightNav" hidden>
        ${button('landmark:prev', 'Previous landmark', 'ChevronLeft', 'step')}
        <select id="sight" aria-label="Landmark">${options(sights)}</select>
        ${button('landmark:next', 'Next landmark', 'ChevronRight', 'step')}
      </div>
      <button data-action="boat">${icon('Ship', 18)}<span>Boats</span></button>
      <div class="roadTraffic" id="bridgeTraffic" hidden title="Cars on the full crossing, including both approaches. Inbound cars are heading downtown.">
        <span>Main Street Bridge</span>
        <span id="bridgeCounts"></span>
      </div>
      <div class="roadTraffic" id="stadiumTraffic" hidden title="Cars on both Bay Street approaches west of EverBank Stadium">
        <span id="bayTitle"></span>
        <span id="bayCounts"></span>
      </div>
      <button data-action="traffic">${icon('Car', 18)}<span>Traffic</span></button>
      <button data-action="bridge" hidden>Bridge view</button>
      <button data-action="lens" hidden>Perspective</button>
      <button data-action="depart">${icon('CirclePlay', 18)} Depart</button>
      <button data-action="river" hidden>${icon('Sun', 18)} River view</button>
      <button id="stadiumAngle" hidden></button>
      <button data-action="ride" title="Follow train (F)">${icon('TrainFront', 18)}<span>Follow train</span></button>
      <button data-action="metro:campuses" id="campusMap" hidden title="Campus map" aria-label="Campus map">${icon('GraduationCap', 18)}<span>Campus map</span></button>
      <button id="extensionMap" hidden title="Route map" aria-label="Route map">${icon('Route', 18)}<span>Route map</span></button>
      <button data-action="network">${icon('Map', 18)} City view</button>
    </div>
    
    <nav id="tools" aria-label="City tools" class="card">${Object.entries(tools)
      .map(
        ([id, name]) =>
          `<button data-action="${id}" title="${name}${id === 'build' ? ' (B)' : ''}">${toolIcon(id)}<span>${name}</span></button>`,
      )
      .join('')}</nav>
    <div id="views">
      <div class="compass card">
        <button data-action="north" title="Face north" aria-label="Face north">
          <svg width="44" height="44" viewBox="0 0 52 52" id="needle">
            <text x="26" y="12" text-anchor="middle" font-size="12" fill="currentColor" font-weight="900">N</text>
            <path fill="#ed5948" d="M26 14L18 32l8-3 8 3z"/><path fill="#345372" d="M18 33l8-3 8 3-8 12z"/>
          </svg>
        </button>
      </div>
      <div class="card cluster">${button('layers', 'Map layers', 'Layers')}${button('home', 'Center on Downtown', 'LocateFixed')}</div>
      <div class="card cluster zoom">${button('in', 'Zoom in', 'Plus')}${button('out', 'Zoom out', 'Minus')}</div>
      <div class="card rotate">${button('left', 'Rotate left', 'RotateCcw')}${button('right', 'Rotate right', 'RotateCw')}</div>
    </div>
    <div id="panel" class="card" hidden></div>
    <div id="layerpanel" class="card" hidden></div>
    ${routeGuide()}
    <aside id="stampNotice" role="status" aria-atomic="true" hidden></aside>
    <div id="toast" role="status" hidden></div>
    <div id="credit"><a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></div>
    `
}
export function updateCameraBar(s, u, w) {
  const bar = el('cameraBar')
  el('views').hidden = w.follow === 'river'
  bar.hidden = !!u.panel || u.tool !== 'inspect'
  const train = onboard(w)
  if (!train || bar.hidden) return
  const name = el('platformName')
  const trainView = w.follow === 'train'
  const platform = !w.follow && w.platform && get(s, w.platform)
  const angle = stadiumView(w)
  const switchView = el('stadiumAngle')
  if ((bar.dataset.stadium || null) !== angle) {
    switchView.hidden = !angle
    if (angle) {
      bar.dataset.stadium = angle
      switchView.dataset.action = angle === 'boards' ? 'focus:stadium' : 'board'
      switchView.textContent = angle === 'boards' ? 'Platform' : 'Scoreboards'
    } else {
      delete bar.dataset.stadium
      delete switchView.dataset.action
    }
  }
  bar.classList.toggle('platform', !!platform)
  name.hidden = !trainView && !platform
  if (trainView || platform) {
    const stop = platform || get(s, train.stop || train.next)
    const text = (trainView && !train.stop ? 'To ' : '') + stop.name
    if (name.lastChild.textContent !== text) name.lastChild.textContent = text
    if (name.dataset.action !== 'stop:' + stop.id) name.dataset.action = 'stop:' + stop.id
  }
  el('platformTraffic').hidden = !platform
  if (platform) {
    const count = w.ridership.byStop[platform.id]
    const label = number(count) + (count === 1 ? ' rider today' : ' riders today')
    const riders = el('platformRiders')
    if (riders.textContent !== label) riders.textContent = label
    const gameDay = w.ridership.fansByStop[platform.id] > 0
    el('platformGame').hidden = !gameDay
    const exchange = w.stations.get(platform.id).userData.flow.exchange
    const flow = el('platformFlow')
    const detail = exchange && !gameDay ? `${exchange.off} off · ${exchange.on} on` : ''
    if (flow.textContent !== detail) {
      flow.textContent = detail
      flow.hidden = !detail
    }
  }
  const bridge = w.follow === 'bridge'
  const bay = w.follow === 'gameday'
  el('stadiumTraffic').hidden = !bay
  if (bay) {
    const cars = w.bayStreetCars()
    const arrival = cars.filter((car) => Math.cos(car.yaw) > 0).length
    const title = el('bayTitle')
    const phase = eventIn(s)
      ? ''
      : w.minutes < kickoff
        ? 'Pregame'
        : w.minutes < finalWhistle
          ? 'In play'
          : 'Postgame'
    const location = phase ? 'Bay St · ' + phase : 'Bay Street'
    if (title.textContent !== location) title.textContent = location
    const counts = el('bayCounts')
    const text = `${arrival} to stadium · ${cars.length - arrival} away`
    if (counts.textContent !== text) counts.textContent = text
  }
  bar.querySelector('[data-action=bridge]').hidden = w.follow !== 'traffic'
  const lens = bar.querySelector('[data-action=lens]')
  lens.hidden = !w.hdActive || !Object.hasOwn(w.perspective || {}, w.follow)
  if (!lens.hidden) {
    const label = w.perspective[w.follow] ? 'Overhead' : 'Perspective'
    if (lens.textContent !== label) lens.textContent = label
  }
  el('bridgeTraffic').hidden = !bridge
  if (bridge) {
    let inbound = 0,
      outbound = 0
    for (const car of w.mainStreetCars) {
      if (!car.visible) continue
      if (car.inbound) inbound++
      else outbound++
    }
    const counts = el('bridgeCounts')
    const text = `${inbound} inbound · ${outbound} outbound`
    if (counts.textContent !== text) counts.textContent = text
  }
  const depart = bar.querySelector('[data-action=depart]')
  const visiting = w.follow === 'landmark'
  bar.querySelector('[data-action=landmark]').hidden = !!w.follow || !!platform || w.scale >= 0.65
  el('sightNav').hidden = !visiting
  const extension = visiting && (w.sight.id === 'beaches-town' ? 'beaches' : w.sight.id)
  const showRoute = !!extensions[extension]
  el('extensionMap').hidden = !showRoute
  if (showRoute) el('extensionMap').dataset.action = 'metro:' + extension
  el('campusMap').hidden = !visiting || showRoute || !(w.sight.id === 'centennial' || isCampus(w.sight))
  if (visiting && el('sight').value !== w.sight.id) el('sight').value = w.sight.id
  depart.hidden = !w.follow || visiting || u.speed > 0
  const label = trainView && train.stop ? ' Depart' : ' Play'
  if (depart.lastChild.textContent !== label) depart.lastChild.textContent = label
  for (const mode of ['boat', 'traffic']) {
    const toolIcons = {
      inspect: 'Search',
      build: 'TrainTrack',
      stations: 'MapPin',
      lines: 'Route',
      trains: 'TrainFront',
      money: 'Coins',
      trophy: 'Trophy',
    }
    const toolIcon = (key) => icon(toolIcons[key], 26, 1.8)
    const button = bar.querySelector('[data-action=' + mode + ']')
    button.hidden =
      !!platform || (!!w.follow && w.follow !== mode && !((bridge || bay) && mode === 'traffic'))
    const active = w.follow === mode
    const kind = active && mode === 'boat' ? w.boats[w.tracking].kind : ''
    const title =
      mode === 'boat'
        ? active
          ? { sail: 'Sailboat', taxi: 'Water taxi', ferry: 'Ferry' }[kind] + '  ›'
          : 'Boats'
        : active
          ? Math.round(w.cars[w.tracking].speed / 0.44704) + ' mph  ›'
          : bridge || bay
            ? 'Follow car'
            : 'Traffic'
    if (button.lastChild.textContent !== title) button.lastChild.textContent = title
    button.title = active
      ? mode === 'boat'
        ? 'Next boat'
        : 'Next car'
      : mode === 'boat'
        ? 'Follow a boat'
        : 'Follow a car'
  }
  bar.querySelector('[data-action=river]').hidden =
    w.fallback || angle === 'train' ||
    !(
      trainView ||
      (visiting && w.sight.id === 'acosta') ||
      (!w.follow && !platform && w.scale < 0.65 && w.w > 720)
    )
  const ride = bar.querySelector('[data-action=ride]')
  ride.hidden = trainView ? w.services.length < 2 : !!w.follow && w.follow !== 'river'
  const labelRide = trainView ? 'Next line' : 'Follow train'
  if (ride.lastChild.textContent !== labelRide) {
    ride.lastChild.textContent = labelRide
    ride.title = labelRide + ' (F)'
  }
  bar.querySelector('[data-action=network]').hidden = w.scale < 0.65 && !w.follow && !platform
}
function clockTime(minutes) {
  const hour = Math.floor(minutes / 60)
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}
export function updateClock(minutes, peak, preview = false) {
  const evening = preview || minutes >= 1050
  el('sun').hidden = evening
  el('moon').hidden = !evening
  const time = clockTime(preview ? 1090 : minutes)
  const display = el('serviceTime')
  if (display.textContent !== time) display.textContent = time
  const rush = el('rush')
  const label = preview ? 'Exit' : peak === 'morning' ? 'AM rush' : peak === 'evening' ? 'PM rush' : ''
  if (rush.textContent !== label) {
    rush.textContent = label
    rush.hidden = !label
  }
}
export function updateStats(s, u, m) {
  document.body.classList.toggle('paused', !u.speed)
  el('funds').textContent = money(s.cash)
  el('riders').textContent = number(m.riders)
  el('net').textContent = positive(m.profit)
  el('net').className = m.profit < 0 ? 'loss' : 'gain'
  const dateButton = el('date').closest('button')
  dateButton.title = u.nightPreview ? 'Return to the service clock' : 'Preview game night'
  dateButton.setAttribute('aria-pressed', String(!!u.nightPreview))
  el('date').textContent = u.nightPreview
    ? 'Game night preview'
    : new Date(Date.UTC(2027, 0, 1 + s.day)).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
  if (!u.nightPreview) {
    const days = eventIn(s)
    dateButton.title +=
      ' · ' +
      (days === 0
        ? 'Game day at EverBank Stadium'
        : days + (days === 1 ? ' day' : ' days') + ' until the next home game')
  }
  document.querySelectorAll('.speeds button').forEach((b, i) => b.setAttribute('aria-pressed', i === u.speed))
  const goal = milestones(s, m)[s.step] ?? regionalGoal(s)
  const progress = goal?.tickets
    ? dollars(goal.value) + ' / $' + goal.goal / 1000 + 'K'
    : goal && number(goal.value) + ' / ' + number(goal.goal)
  const pass = career(s)
  el('goal').title = `City milestones · Level ${pass.level} · ${pass.title}`
  el('goal').innerHTML =
    toolIcon('trophy') +
    `<span class="level" aria-label="Level ${pass.level}">Lv. ${pass.level}</span>` +
    `<div class="target"><b>${goal?.title ?? 'All milestones reached'}</b>
      ${goal ? `<div class="goalrow">${bar(goal.value, goal.goal)}<span>${progress}</span></div>` : ''}</div>
      ${goal?.reward ? `<small>+$${goal.reward / 1e6}M</small>` : ''}`
}

export function showEstimate(s, u, baseline) {
  const { origin, end, quote: q } = u.preview
  const update = (id, text) => {
    const node = el(id)
    if (node.textContent !== text) node.textContent = text
  }
  update('planFrom', get(s, origin).name)
  update('planTo', end?.name || 'Choose a destination')
  el('planNumbers').hidden = !q?.metrics
  el('planHelp').classList.toggle('loss', !!q?.error || q?.price > s.cash)
  update('planHelp', q?.error || (q?.price > s.cash ? 'Over budget' : 'Release to review.'))
  if (!q?.metrics) return
  update('planLength', (u.type === 'tunnel' ? 'Tunnel' : 'Elevated') + ' · ' + mi(q.metres))
  update('planPrice', cost(q.price))
  update('planRiders', nchange(q.metrics.riders - baseline.riders))
  update('planProfit', positive(q.metrics.profit - baseline.profit))
}
function neighborhoodNote(s, stop) {
  const e = localLetter(stop)
  if (!e || connected(s, e)) return ''
  return `<button data-action="letter:${e.id}" class="letterLink">${icon('Mail', 16)} <span>${e.subject} <small>Rider letter · ${e.sender}</small></span>${icon('ChevronRight', 15)}</button>`
}
function suggestionLabel(step) {
  return step.kind === 'link'
    ? 'Plan ' + escape(step.stop.name)
    : step.kind === 'upgrade'
      ? 'Review ' + escape(step.stop.name) + ' upgrade'
      : step.kind === 'fleet'
        ? 'Manage trains'
        : step.kind === 'fares'
          ? 'Review fares'
          : 'View regional routes'
}
function openingResult(s, u, m, from) {
  const opened = u.opened
  if (!opened || opened.id !== from?.id || u.end) return ''
  const goal = milestones(s, m)[s.step]
  const step = advice(s, m, from)
  const fare = !u.planningRoute && !u.hearingTarget && step.kind === 'upgrade' && fareForecast(s, m)
  const note = u.opened.letter && letterFor(u.opened.letter)
  const status = fare && step.count >= goal.goal && goal.reward
    ? `${number(goal.goal - m.riders)} more riders would earn the $${goal.reward / 1e6}M grant. An upgrade or a lower fare could get you there.`
    : step.kind === 'fleet'
      ? number(step.count) + ' riders need seats.'
      : step.kind === 'upgrade'
        ? 'Upgrading ' + escape(step.stop.name) + ' could bring you to ' + number(step.count) + ' daily riders.'
        : goal && s.step === 0
          ? number(Math.max(0, goal.goal - m.riders)) + ' more riders for the $8M grant.'
          : ''
  return `<div class="outcome" role="status">
    <h3>${icon('Check', 16)} ${opened.station ? escape(from.name) + ' opened' : 'Link opened'}</h3>
    <b>${nchange(opened.riders)} daily riders</b> · ${cost(opened.price)} spent
    ${opened.grant ? `<p>City grant received · ${money(opened.grant)}</p>` : ''}
    ${u.hearingTarget ? action('hearingStep:' + u.hearingTarget, 'Continue to ' + namedStops.get(u.hearingTarget).name + icon('ArrowRight', 16), false, 'nextMove') : ''}
    ${!u.planningRoute && !u.hearingTarget ? `${status ? `<p>${status}</p>` : ''}${action('suggest', suggestionLabel(step) + icon('ArrowRight', 16), false, 'nextMove')}` : ''}
    ${fare ? action('money', 'Compare a $' + fare.fare.toFixed(2) + ' fare' + icon('ArrowRight', 16), false, 'nextMove') : ''}
    ${opened.station ? action('ride:' + from.id, icon('TrainFront', 16) + ' Ride this line', false, 'rideLink') : ''}
    ${note ? `<blockquote>“${note.reply}”<cite>${note.sender} · ${placeName(note)}</cite></blockquote>` : ''}
    ${opened.hearing && opened.hearing !== hearingFor(from) ? councilLink(s, opened.hearing) : ''}
    ${stationHearing(s, from)}
  </div>`
}
function publicHearing(s, quote) {
  const options = hearingOptions(s, quote)
  const [group, question] = testimony(quote.dest, s)
  const line = (label, read) => `<tr><th scope="row">${label}</th>${options.map(o => `<td>${read(o)}</td>`).join('')}</tr>`
  const event = options.some(o => o.weekday.riders !== o.game.riders || o.weekday.unserved !== o.game.unserved)
  return `<details class="hearing">
    <summary>Compare service ${icon('ChevronDown', 17)}</summary>
    <blockquote>“${question}”<cite>${group}</cite></blockquote>
    <table aria-label="Citywide service forecast">
      <thead><tr><th scope="col">Citywide</th>${options.map(o => `<th scope="col">${o.name}</th>`).join('')}</tr></thead>
      <tbody>
      ${line('Up front', o => cost(o.cost))}
      ${line('Monthly costs', o => money(o.monthly))}
      ${line('Cost per ride', o => o.perRide === null ? '—' : '$' + o.perRide.toFixed(2))}
      ${line('Train interval', o => o.weekday.wait + ' min')}
      ${line('Daily capacity', o => number(o.weekday.capacity))}
      ${line('Weekday riders', o => number(o.weekday.riders))}
      ${line('Left behind', o => number(o.weekday.unserved))}
      ${event ? line('Game day riders', o => number(o.game.riders)) + line('Left behind', o => number(o.game.unserved)) : ''}
      </tbody>
    </table>
    <p>Cost per ride covers trains and upkeep at weekday ridership.</p>
    ${options.length === 3 ? `<p>Building uses your current fleet. Buying a train keeps this draft open.</p>
    ${action('buy', 'Buy one train · ' + money(trainCost), s.cash < trainCost, 'soft')}` : '<p>Your fleet has reached the 40-train limit.</p>'}
  </details>`
}

function buildHelp(u, from, cash) {
  if (u.bending) return 'Tap the map to place a bend.'
  if (!from) return 'Drag from a blue station to a green +, or pick both stops above.'
  if (!u.quote) return 'Pick a destination or tap dry land for a new stop.'
  if (u.quote.error) return 'Move the stop or drag + to change the route.'
  if (u.quote.price > cash) return 'Try a shorter route or save up for this one.'
  const brooklyn = from.id === 'lavilla' && u.end?.id === 'brooklyn' && u.type === 'elevated' && !u.via.length
  return brooklyn ? 'Via Water Street and Riverside Avenue.' : 'Drag the + on the track to adjust the route.'
}

function routeForecast(p, m) {
  const { shortfall, balance, awards, goal, label } = projectForecast(p.next, p.metrics)
  const delta = p.metrics.riders - m.riders
  const profit = p.metrics.profit - m.profit
  return `<div class="sheet estimate${p.stationPrice && !p.water ? ' withStation' : ''}">
    ${row('Track · ' + mi(p.metres), cost(p.track))}
    ${p.water > 0 ? row('Over water', mi(p.water)) : ''}
    ${p.stationPrice ? row('New station', money(p.stationPrice)) : ''}
    ${row('Daily riders', delta ? nchange(delta) : 'No change', delta > 0 ? 'gain' : delta < 0 ? 'loss' : '')}
    ${p.metrics.unserved ? row('Riders left waiting', number(p.metrics.unserved), 'loss') : ''}
    ${row('Monthly profit', positive(profit), profit >= 0 ? 'gain' : 'loss')}
    ${awards.map(g => row(g.bonus ? escape(g.title) : 'City grant on opening', positive(g.reward), 'gain')).join('')}
    ${shortfall ? row('Still needed', dollars(shortfall), 'loss') : row('Cash after opening', dollars(balance))}
  </div>
  ${goal ? `<div class="routeForecast">
    <span>${label}</span><strong>${number(goal.value)} / ${number(goal.goal)}</strong>
    ${bar(goal.value, goal.goal)}
  </div>` : ''}`
}

function building(s, u, m) {
  const p = u.quote
  const from = get(s, u.origin)
  const confirmLabel = p && !p.error && (s.cash >= p.price ? 'Build for ' : 'Cost ') + cost(p.price)
  const siteList = proposals.filter((p) => !get(s, p.id) && unlocked(s, p))
  const next =
    u.planningRoute &&
    u.planningRoute !== 'campuses' &&
    routeStops(s, u.planningRoute)
      .map((id) => siteList.find((p) => p.id === id) || get(s, id))
      .find((p) => !p || !get(s, p.id))
  const other = s.stops.filter((n) => n.id !== u.origin)
  return (
    title('Build track', 'viaduct') +
    `<div id="trackEstimate">
      <div class="itinerary"><b id="planFrom"></b><b id="planTo"></b></div>
      <div id="planNumbers" class="sheet">
        <div class="row"><span id="planLength"></span><strong id="planPrice"></strong></div>
        <div class="row"><span>Daily riders</span><strong id="planRiders"></strong></div>
        <div class="row"><span>Monthly profit</span><strong id="planProfit"></strong></div>
      </div>
      <span id="planHelp"></span>
    </div>
    <div class="body">
    ${!u.briefed && !from && !u.end ? `<button data-action="brief" class="mayorNote"><img alt="" src="/mayor.webp"><span><strong>Mayor’s briefing</strong>${milestones(s, m)[s.step]?.title || 'Plan a regional route'}.</span>${icon('ChevronRight', 17)}</button>` : ''}
    ${openingResult(s, u, m, from)}
    ${u.planningRoute && !u.end && next ? action('metroplan:' + next.id, 'Plan ' + next.name, false, 'soft') : ''}
    <div class="planStops">
    <label><span>From</span><select id="from"><option value="">Open station</option>${options(s.stops, u.origin)}</select></label>
    <label><span>To</span><select id="to"><option value="">Site or stop</option>${u.end?.id.startsWith('new') && !get(s, u.end.id) ? options([u.end], u.end.id) : ''}
    <optgroup label="Proposed stations">${options(siteList, u.end?.id)}</optgroup><optgroup label="Open stations">${options(other, u.end?.id)}</optgroup></select></label>
    </div>
    ${!p || p.error || u.bending ? `<p>${buildHelp(u, from, s.cash)}</p>` : ''}
    <div class="planActions">
    <div class="segment">${['elevated', 'tunnel'].map((v) => action(v, v === 'elevated' ? 'Elevated' : 'Tunnel', false, v === u.type ? 'active' : '')).join('')}</div>
    <div class="pair">${action('bend', icon('Waypoints', 16) + (u.bending ? 'Tap map…' : 'Add bend'), !from || u.via.length >= 10, u.bending ? 'active' : 'soft')}${action('undo', icon('Undo2', 16) + 'Undo', !from && !u.end, 'soft')}</div>
    </div>
    ${
      p?.error
        ? `<p class="loss">${p.error}</p>`
        : p
          ? `
      ${routeForecast(p, m)}
      ${action('confirm', icon('Hammer', 17) + confirmLabel, s.cash < p.price)}
      ${u.bending ? '' : `<p class="routeNote">${buildHelp(u, from, s.cash)}</p>`}
      ${p.price > s.cash ? fareChoice(s, m, true) : ''}
      ${p.metrics.unserved > 0 ? '<p class="loss">Capacity reached. Add trains to serve more riders.</p>' : ''}
      ${neighborhoodNote(s, u.end)}
      ${stationHearing(s, p.dest)}
      ${publicHearing(s, p)}`
          : `<p class="fine">${u.type === 'elevated' ? 'Bridges cost extra over water.' : 'Tunnels cost a flat rate across water and land.'} A new station costs $1.4M.</p>`
    }
    ${u.end && isCampus(u.end) ? campusHint(u.end, p?.error) : ''}
    ${u.end?.id === 'eastbay' ? '<div class="hint">Serves the Four Seasons and Jaguars offices at One Tower Court.</div>' : ''}
    ${u.end?.id === 'stadium' && !s.stadiumGrant && !(p?.price <= s.cash) ? '<div class="hint">The $4M stadium grant comes after you pay for construction.</div>' : ''}
    ${!p || p.error || u.planningRoute ? action('metro:' + (u.planningRoute || 'regency'), icon('Route', 17) + (u.planningRoute ? ' Return to route map' : ' Metro expansion'), false, 'soft') : ''}
    </div>`
  )
}

function campusHint(p, error) {
  const intro =
    p.id === 'uf-lavilla'
      ? 'Plans for the new UF Jacksonville facilities in LaVilla are included in this forecast. '
      : ''
  const route =
    error && Object.keys(itineraries).find((key) => key !== 'campuses' && itineraries[key].includes(p.id))
  return `<p class="fine">${intro}Campus demand peaks on class days. Weekend demand is 47% of the weekday estimate.</p>
    ${route ? action('metro:' + route, 'Show route · ' + corridors[route], false, 'soft') : ''}`
}
function station(s, u, m) {
  const p = get(s, u.selected)
  const links = connections(s, p.id)
  const after = !p.upgraded && upgradeForecast(s, p)
  const funding = after && projectForecast({ ...s, cash: s.cash - accessCost }, after)
  const platform = `<div class="sheet">${row('Daily riders', number(m.byStop[p.id]))}${row('Connections', links.length)}
      ${row('Platform', p.upgraded ? 'Upgraded' : 'Standard')}</div>`
  return (
    title(escape(p.name), p.id === 'stadium' ? 'gameday' : 'skyline') +
    `<div class="body">
    <div class="row"><span>${icon('MapPin', 16)} ${escape(p.district)}</span>${action('focus', 'Platform view', false, 'inline')}</div>
    ${funding.grant ? '' : platform}
    ${
      u.grant?.id === p.id
        ? `<div class="outcome" role="status"><h3>${icon('Check', 16)} ${money(u.grant.amount).replace('.00M', 'M')} grant earned</h3><p>At 7 PM, today’s riders and fares count toward regional routes.</p>
      ${!u.speed ? action('speed:1', speedIcon(1) + ' Run service', false, 'nextMove runService') : ''}</div>`
        : ''
    }
    ${
      p.upgraded
        ? '<p>Elevators and sheltered platforms raise demand by 35%.</p>'
        : `<p>Elevators and shelter raise local demand by 35%.${funding.grant ? '' : ` The network would carry <strong>${number(after.riders)} riders a day</strong>.`}</p>
          ${funding.grant ? `<div class="sheet">
            ${row('Daily riders after upgrade', number(after.riders))}
            ${row('Monthly profit', dollars(after.profit), after.profit > 0 ? 'gain' : 'loss')}
            ${row('Grants earned', positive(funding.grant), 'gain')}
            ${row('Cash after upgrade', dollars(funding.balance))}
          </div>` : ''}
          ${action('upgrade', 'Upgrade · ' + money(accessCost).replace('.0K', 'K'), s.cash < accessCost, funding.grant ? 'primary' : 'soft')}`
    }
    ${funding.grant ? '<h3>Current station</h3>' + platform : ''}
    ${p.id === downtown ? '<p>The station upgrade includes a 6:58 PM train for evening classes.</p>'
      : p.id === south ? '<p>The station upgrade cuts the walk from Route 23 to Route 34 to three minutes.</p>' : ''}
    ${action('extend', icon('TrainTrack', 18) + ' Build from here', false, funding.grant ? 'soft' : 'primary')}
    ${p.id === 'eastbay' ? action('waterfront', 'Show waterfront demand', false, 'soft') : p.id === 'stadium' || p.id === 'arena' ? action('stadium', 'Game day forecast', false, 'soft') : ''}
    ${stationHearing(s, p)}
    ${isCampus(p) ? campusHint(p) : ''}
    <h3>Direct connections</h3>
    ${links
      .map((e) => {
        const q = get(s, e.a === p.id ? e.b : e.a)
        return action('stop:' + q.id, escape(q.name) + icon('ChevronRight', 16), false, 'list')
      })
      .join('')}
    ${p.original === false && links.length === 1 ? action('demolish', icon('Trash2', 16) + ' Remove terminus', false, 'remove') : ''}
    </div>`
  )
}
function bayRide(u) {
  return u.fallback ? '' : action('bayRide', icon('TrainFront', 18) + ' Ride Bay Street to EverBank', false, 'soft')
}

function stadiumPanel(s, m, u) {
  const built = get(s, 'stadium')
  const days = eventIn(s)
  const game = metrics({ ...s, day: s.day + days })
  return (
    title('Stadium District', 'gameday') +
    `<div class="body">
    <div class="event">${art('football')}<div><b>EverBank Stadium</b><br>${days ? 'Home game in ' + days + ' day' + (days > 1 ? 's' : '') : 'Game day today'}</div></div>
    ${built ? action('focus:stadium', icon('TrainFront', 18) + ' Watch the platform') : action('dest:stadium', 'Plan stadium connection')}
    ${u.fallback ? '' : toggle('stadium2028', '2028 stadium design', u.stadium2028)}
    ${u.fallback ? '' : action('futureVenue', icon('CirclePlay', 18) + ' Preview the 2028 stadium', false, 'soft')}
    ${bayRide(u)}
    ${action('everbankReplay', icon('CirclePlay', 18) + ' Replay the game-day arrival', false, 'soft')}
    <p class="fine">Watch the crowd answer “DUUUVALLL!” Your city pauses for the 18-second replay.</p>
    <p>Home games bring 3,000 extra potential riders to the stadium and 900 to Veterans Arena every other week.</p>
    ${
      built
        ? `<div class="sheet">${row('Stadium riders today', number(m.byStop.stadium))}${row('Game day overflow', number(game.unserved))}</div>
      ${action('trains', 'Manage trains', false, 'soft')}${action('stop:stadium', 'Inspect station', false, 'soft')}`
        : `<p>Extend east from Central via the Florida Theatre, Shipyards and Veterans Arena, or build a direct connection.</p>
        ${s.stadiumGrant ? '' : '<div class="hint">The city awards $4M when the station opens.</div>'}
        ${!get(s, 'arena') ? action('dest:arena', 'Plan arena connection', false, 'soft') : ''}`
    }
    ${councilLink(s, 'stadium')}
    <p>Fans arrive along Bay Street before the ${clockTime(kickoff)} kickoff and head home after ${clockTime(finalWhistle)}.</p>
    ${action('gameday', icon('Car', 18) + ' Watch Bay Street traffic', false, 'soft')}
    ${action('gamenight', icon('Moon', 18) + ' Preview game night', false, 'soft')}
    ${action('landmark:kismet', '<span>Kismet at the marina</span>' + icon('ChevronRight', 15), false, 'soft')}
    ${action('board', '<span>View stadium boards</span>' + icon('ChevronRight', 15), false, 'soft')}
    ${action('landmark:dailys', '<span>Daily’s Place & VyStar venues</span>' + icon('ChevronRight', 15), false, 'soft')}
    ${action('waterfront', '<span>Four Seasons & Jaguars offices</span>' + icon('ChevronRight', 15), false, 'soft')}
    </div>`
  )
}
function waterfrontPanel(s, m) {
  const w = waterfront(s),
    open = get(s, 'eastbay')
  return (
    title('East Bay Street') +
    `<div class="body">
    <p>Across from EverBank Stadium, One Tower Court houses the Jaguars’ business offices. The Four Seasons hotel, residences and marina draw visitors along the river.</p>
    <h3>Potential trips today</h3>
    <div class="sheet">${row('One Tower Court', number(w.offices))}${row('Four Seasons & marina', number(w.hotel))}${row('Other local trips', '380')}${row('Total', number(w.total))}</div>
    <p>Office trips peak on weekdays. Hotel demand rises on weekends and game days.</p>
    ${open ? row('Riders served', number(m.byStop.eastbay)) + action('stop:eastbay', 'Inspect station') : action('dest:eastbay', 'Plan East Bay Street station')}
    ${action('landmark:offices', '<span>Visit the Shipyards</span>' + icon('ChevronRight', 15), false, 'soft')}
    ${action('stadium', 'Stadium District', false, 'soft')}
  </div>`
  )
}
function fareChoice(s, m, link = false) {
  const option = fareForecast(s, m)
  if (!option) return ''
  const goal = option.reward ? 'earn the ' + money(option.reward).replace('.00M', 'M') + ' grant' : 'win the campaign'
  return `<p class="hint">At a <strong>$${option.fare.toFixed(2)} fare</strong>, your current lines could carry ${number(option.riders)} riders a day and ${goal}. Monthly profit would be ${dollars(option.profit)}.</p>
    ${link ? action('money', 'Review fares', false, 'soft') : ''}`
}
function finances(s, m) {
  return (
    title('Finances', 'grove') +
    `<div class="body">
    ${row('Available funds', dollars(s.cash))}
    <h3>Ticket price</h3>
    <div class="counter">${button('cheaper', 'Lower fare', 'Minus')}<b>$${s.fare.toFixed(2)}</b>${button('pricier', 'Raise fare', 'Plus')}</div>
    ${fareChoice(s, m)}
    <p>Lower fares attract riders. The city adds $1.40 per boarding.</p>
    <h3>30 days at today’s ridership</h3>
    <div class="sheet">${row('Fares', dollars(m.fares))}${row('City support', dollars(m.subsidy))}${row('Fleet', dollars(-m.running))}${row('Upkeep', dollars(-m.upkeep))}${row('Net profit', dollars(m.profit), m.profit >= 0 ? 'gain' : 'loss')}</div>
    ${row('Fares collected', dollars(s.fareCents / 100))}
    ${row('Grants earned', dollars(s.grants))}
    ${councilList(s, true)}
    ${row('Operating total', dollars(s.earnings))}
    <p>At 7 PM the city settles the day’s earnings and updates regional grants. If the balance falls below zero, the city takes over.</p></div>`
  )
}
function trains(s, m) {
  const extra = s.trains < 40 && metrics({ ...s, trains: s.trains + 1 })
  const event = metrics({ ...s, day: s.day + eventIn(s) })
  return (
    title('Train fleet', 'viaduct') +
    `<div class="body">
    <div class="event">${toolIcon('trains')}<div><b>${s.trains} trains in service</b><br>Every ${m.wait} minutes on average</div></div>
    ${row('Daily capacity', number(m.riders) + ' / ' + number(m.capacity))}${bar(m.riders, m.capacity)}
    ${row('Riders left behind', number(m.unserved), m.unserved ? 'loss' : '')}
    ${get(s, 'stadium') || get(s, 'arena') ? row('Game day overflow', number(event.unserved)) : ''}
    <p>Each train adds 1,600 spaces a day and costs $33,500 a month to run.</p>
    ${extra ? `<h3>With one more train</h3>
    ${row('Daily riders', nchange(extra.riders - m.riders))}
    ${row('Monthly profit', positive(extra.profit - m.profit))}
    ${action('buy', 'Buy train · ' + money(trainCost), s.cash < trainCost)}` : '<p class="hint">You’ve reached the fleet limit of 40 trains.</p>'}
    ${councilList(s, true)}
    ${action('sell', 'Sell train · +$750K', s.trains <= 1, 'soft')}</div>`
  )
}
// Follow each service in travel order, including extensions from either end.
// The line uses the same distinction as the route drawn over the city.
function lineGuide(s, ids, name) {
  const segments = ids.slice(1).map((id, i) => {
    const previous = ids[i]
    const edge = connections(s, id).find((e) => e.a === previous || e.b === previous)
    return edge?.price ? 'extension' : 'original'
  })
  const stops = ids.map((id, i) => {
    const track = `<i class="dot" aria-hidden="true" data-in="${segments[i - 1] || ''}" data-out="${segments[i] || ''}"></i>`
    return action('stop:' + id, track + escape(get(s, id).name) + icon('ChevronRight', 16), false, 'list')
  })
  return `<section class="lineGuide"><h3>${name}</h3>${stops.join('')}</section>`
}
function lines(s, m) {
  return (
    title('Skyway lines', 'viaduct') +
    `<div class="body">
    ${row('Network length', mi(m.metres))}
    ${row('Stations', s.stops.length)}
    <div class="key"><i></i>Original track<i></i>Expansion</div>
    <p>Extend a terminus to continue a line. Branches get their own shuttle.</p>
    ${linesFor(s)
      .map((ids, i) => lineGuide(s, ids, ['Northbank', 'Southbank'][i] || 'Shuttle ' + (i - 1)))
      .join('')}
    </div>`
  )
}
function transitPass(s) {
  const { level, title, book, earned, remaining } = career(s)
  const hint = remaining ? `${remaining} more to level up` : 'Highest rank'
  return `<details class="transitPass">
    <summary>
      <span class="passHead">Skyway pass <span>Level ${level}</span></span>
      <strong>${title}</strong>
      <span class="punches" aria-hidden="true">${book.map(item => `<i class="${item.earned ? 'punched' : ''}">${item.earned ? icon('Check', 12) : ''}</i>`).join('')}</span>
      <span class="passCount">${earned.length}/${book.length} stamps · ${hint}</span>
      ${icon('ChevronDown', 18)}
    </summary>
    <ul>${book.map(item => `<li class="${item.earned ? 'earned' : ''}">
      <i>${icon(item.icon, 19)}</i><div><b>${item.name}</b><span>${item.goal}</span></div>
      ${item.earned ? `<span aria-label="Earned">${icon('Check', 17)}</span>` : ''}
    </li>`).join('')}</ul>
  </details>`
}
function nextRegion(s, u) {
  const goal = regionalGoal(s)
  if (!goal) return '<h3>All ten regional routes complete</h3>'
  const { tier, route } = goal
  if (!tier) return action('metro:' + route, 'Plan ' + corridors[route] + icon('ArrowRight', 16))
  const free = s.fare === 0 && s.fareCents < tier.fares * 100
  return `<section class="nextRegion">
    <h3>Next grant · $${tier.grant / 1e6}M</h3>
    <strong>${tier.name}</strong>
    ${row('Best day', number(s.bestDay) + ' / ' + number(tier.riders))}
    ${row('Fares collected', dollars(Math.floor(s.fareCents / 100)) + ' / ' + dollars(tier.fares))}
    <p>${free ? 'Set a fare to earn this grant. Free rides still count toward your best day.' : 'At 7 PM the city checks both totals. Spending cash won’t reduce them.'}</p>
    ${free ? action('money', 'Review fares') : u.speed ? '' : action('speed:1', speedIcon(1) + ' Run service')}
    ${action('metro:' + route, 'View ' + corridors[route] + icon('ArrowRight', 16), false, 'nextMove')}
  </section>`
}
function goals(s, m, u) {
  const step = advice(s, m, s.stops.at(-1))
  const regional = s.step >= milestones(s, m).length
  return (
    title('City milestones', 'grove') +
    `<div class="body">
    ${regional ? nextRegion(s, u) : ''}
    ${transitPass(s)}
    ${step.kind === 'metro' ? '' : `<h3>Mayor Brooks recommends</h3>${action('suggest', suggestionLabel(step) + icon('ArrowRight', 16))}`}
    <h3>City grants</h3>
    ${milestones(s, m)
      .map(
        (g, i) =>
          `<div class="milestone ${s.step === i ? 'current' : ''}"><i>${s.step > i ? icon('Check', 16) : i + 1}</i><div>${g.title}<small>${g.reward ? money(g.reward) + ' grant' : 'Finish with service to all six'}</small></div></div>`,
      )
      .join('')}
    ${action('brief', 'Mayor’s briefing' + icon('ChevronRight', 17), false, 'soft')}
    <h3>Neighborhood hearings</h3>${councilList(s)}
    ${action('letters', icon('Mail', 18) + ' Letters to the mayor', false, 'soft')}
    ${action('metro', icon('Route', 18) + ' Metro expansion', false, 'soft')}
    <h3>Regional routes</h3>
    ${Object.keys(awardStops)
      .map((key) => {
        const tier = Math.max(...awardStops[key].map(id => requiredLevel(namedStops.get(id))))
        const status = s.completedMetro.includes(key)
          ? 'Grant earned'
          : s.metroLevel >= tier
            ? 'Unlocked'
            : 'Tier ' + tier
        return action(
          'metro:' + key,
          corridors[key] + '<strong>' + status + '</strong>' + icon('ChevronRight', 15),
          false,
          'list',
        )
      })
      .join('')}
    <h3>Neighborhoods served</h3>
    ${targets
      .map((d) => {
        const letter = letters.find((e) => e.place === d)
        const served = connected(s, letter)
        return action(
          served ? 'stop:' + localStop(s, letter).id : 'visit:' + letter.id,
          icon(served ? 'Check' : 'MapPin', 16) + d + icon('ChevronRight', 16),
          false,
          'list',
        )
      })
      .join('')}
    <p>Open EverBank Stadium to serve the Stadium District. Extend south of the original San Marco station to reach the neighborhood.</p>
  </div>`
  )
}
function metroPanel(s, u) {
  const route = u.corridor
  const stops = routeStops(s, route).map((id) => get(s, id) || proposals.find((p) => p.id === id))
  const next = stops.find((p) => !get(s, p.id))
  const extension = extensions[route]
  const locked = extension && s.metroLevel < extension.tier
  const tier = levels[locked ? extension.tier : s.metroLevel + 1]
  const project = awardStops[route]
  const completed = project.filter((id) => get(s, id)).length
  const progress = (name, value, target, format) =>
    `<div>${row(name, format(value) + ' / ' + format(target))}${bar(value, target)}</div>`
  const funding = tier
    ? `
    <h3>${locked ? 'Tier ' + extension.tier : 'Next grant'} · ${money(tier.grant)}</h3>
    <b>${tier.name}</b>
    ${progress('Best day', s.bestDay, tier.riders, number)}
    ${progress('Fares', s.fareCents / 100, tier.fares, extension ? (v) => dollars(Math.floor(v)) : money)}
    <p class="fine">${extension ? 'Best service day and total fares update at 7 PM.' : 'Both totals update at the end of service. Spending cash won’t reduce your progress.'}</p>
    `
    : '<b class="gain">All expansion areas open</b>'
  return (
    title('Metro expansion', route === 'beaches' ? 'beach' : 'skyline') +
    `
    <div class="body metro">
    <select id="corridor" aria-label="Expansion route">${Object.entries(corridors)
      .map(([id, name]) => `<option value="${id}" ${id === route ? 'selected' : ''}>${name}</option>`)
      .join('')}</select>
    ${extension ? action('landmark:' + route, icon('Eye', 17) + extension.tour, false, 'soft') : ''}
    ${next && unlocked(s, next) && route !== 'campuses' ? action('metroplan:' + next.id, 'Plan ' + next.name) : ''}
    ${route !== 'campuses' ? hearingsButton() : ''}
    ${route === 'campuses' ? councilList(s) : route === 'north' ? councilLink(s, downtown)
      : route === 'southeast' && unlocked(s, proposals.find(p => p.id === south)) ? councilLink(s, south) : ''}
    ${letterFor(route) ? `<button data-action="letter:${route}" class="letterLink">${icon('Mail', 16)}<span>${letterFor(route).subject}<small>Rider letter · ${letterFor(route).sender}</small></span>${icon('ChevronRight', 15)}</button>` : ''}
    <div class="funding">${funding}</div>
    ${extension ? '<p class="fine">' + extension.note + '</p>' : ''}
    <h3>${completed} of ${project.length} stops · ${s.completedMetro.includes(route) ? 'Grant earned' : money(routeAward) + ' grant'}</h3>
    <p class="fine">${route === 'campuses' ? 'Select a campus to plan a station. Use the eye to visit any site, even before it unlocks.' : extension ? 'Open every stop in bold for the route grant.' : 'Follow the dashed line or choose your own alignment. Open every stop in bold to earn the grant.'}</p>
    <div class="itineraryList">${stops
      .map((p) => {
        const open = get(s, p.id),
          level = requiredLevel(p),
          locked = !open && !unlocked(s, p)
        const name = project.includes(p.id) ? '<b>' + escape(p.name) + '</b>' : escape(p.name)
        const status = open ? 'Open' : locked ? 'Tier ' + level : number(p.demand)
        const plan = action(
          'metroplan:' + p.id,
          icon(open ? 'Check' : locked ? 'LockKeyhole' : 'Plus', 15) + name + '<small>' + status + '</small>',
          false,
          'routeStop ' + (open ? 'served' : locked ? 'locked' : ''),
        )
        if (route !== 'campuses') return plan
        const sight = p.id === 'waters' ? 'centennial' : p.id
        return `<div class="campusRow">${plan}${button('landmark:' + sight, 'Visit ' + escape(p.name), 'Eye', 'tourCampus')}</div>`
      })
      .join('')}</div>
    ${route === 'campuses' ? action('metro:cecil', icon('GraduationCap', 17) + ' FSCJ Cecil · Separate grant', false, 'soft') : ''}
    ${route === 'beaches' ? action('landmark:beaches-town', icon('Eye', 17) + ' Visit Beaches Town Center', false, 'soft') : ''}
    <h3>Expansion requirements</h3>
    ${levels
      .slice(1)
      .map(
        (g, i) =>
          `<div class="tier"><b>${i + 1} · ${g.name}</b><p class="fine">${number(g.riders)} riders in a day · ${money(g.fares)} in fares · ${i < s.metroLevel ? 'Unlocked' : money(g.grant) + ' grant'}</p></div>`,
      )
      .join('')}
    </div>`
  )
}
function correspondence(s, u, m) {
  const entry = letterFor(u.letter)
  const state = requestState(s)
  if (entry) {
    const served = connected(s, entry)
    const stop = entry.place && localStop(s, entry)
    const n = entry.place ? 0 : awardStops[entry.id].filter((id) => get(s, id)).length
    const resume =
      u.mailOrigin?.tool === 'build' &&
      (entry.place ? localLetter(u.end) === entry : u.planningRoute === entry.id)
    const cmd = resume
      ? 'close'
      : entry.place
        ? stop
          ? 'stop:' + stop.id
          : 'dest:' + entry.id
        : 'metro:' + entry.id
    const label = resume
      ? 'Return to plan'
      : entry.place
        ? stop
          ? 'See ' + escape(stop.name)
          : 'Plan ' + escape(proposals.find((p) => p.id === entry.id).name)
        : 'See route map'
    return (
      title(
        placeName(entry),
        entry.id === 'stadium' ? 'gameday' : entry.id === 'beaches' ? 'beach' : 'skyline',
      ) +
      `<div class="body correspondence">
      <div class="letterhead"><button class="backMail" data-action="letters">${icon('ChevronLeft', 15)} All letters</button></div>
      <article>
        <h3>${entry.subject}</h3>
        <p>${entry.request}</p>
        <cite>${entry.sender}<small>${entry.role}</small></cite>
        ${served ? `<h4>A reply from ${entry.sender}</h4><p>${entry.reply}</p>` : ''}
      </article>
      ${
        stop
          ? row('Riders at ' + escape(stop.name), number(m.byStop[stop.id]))
          : entry.place
            ? row('Requested service', entry.place)
            : row('Stations open', n + ' of ' + awardStops[entry.id].length)
      }
      ${action(cmd, label + icon('ArrowRight', 17))}
      ${entry.place ? stationHearing(s, namedStops.get(entry.id)) : hearingsButton()}
      </div>`
    )
  }
  const part = (regional) =>
    letters
      .filter((e) => (regional ? !e.place : !!e.place))
      .map((entry) => {
        const done = connected(s, entry)
        return `<button class="mailRow" data-action="letter:${entry.id}">
        ${icon(done ? 'Check' : 'Mail', 17)}
        <span>${entry.subject}<small>${placeName(entry)} · ${done ? 'Connected' : entry.sender}</small></span>
        ${icon('ChevronRight', 16)}</button>`
      })
      .join('')
  const copy =
    state.done === 0
      ? 'Residents describe gaps in service. Compare the ridership and cost of each route in Build.'
      : state.done < 6
        ? 'Replies are coming in. A check marks each neighborhood you’ve reached.'
        : state.regional < 10
          ? 'All six neighborhoods have service. Now the council is taking requests from across the county.'
          : 'Every neighborhood and regional request has service. Read the replies from the people who ride your trains.'
  return (
    title('Letters to the mayor', 'grove') +
    `<div class="body mailList">
    <p class="chapter">${state.chapter}</p><p>${copy}</p>
    ${hearingsButton()}
    <h3>Neighborhoods · ${state.done} of 6</h3><div>${part(false)}</div>
    <h3>Regional lines · ${state.regional} of 10</h3><div>${part(true)}</div>
    <p class="fine">The mayor and correspondents are fictional.</p></div>`
  )
}
function content(s, u, m) {
  if (u.panel === 'hearings') return title('Public hearings', 'viaduct') + hearingDirectory(s)
  if (u.panel === 'letters') return correspondence(s, u, m)
  if (u.panel === 'metro') return metroPanel(s, u)
  if (u.panel === 'build') return building(s, u, m)
  if (u.panel === 'station') return station(s, u, m)
  if (u.panel === 'goals') return goals(s, m, u)
  if (u.panel === 'waterfront') return waterfrontPanel(s, m)
  if (u.panel === 'stadium') return stadiumPanel(s, m, u)
  if (u.panel === 'money') return finances(s, m)
  if (u.panel === 'trains') return trains(s, m)
  if (u.panel === 'lines') return lines(s, m)
  if (u.panel === 'stations')
    return (
      title('Stations') +
      `<div class="body">
    ${u.fallback ? '' : action('acosta',icon('TrainFront',18) + ' Ride the Acosta Bridge', false, 'soft')}
    ${bayRide(u)}
    ${u.fallback ? '' : action('westRide',icon('TrainFront',18) + ' Ride through Riverside to Avondale', false, 'soft')}
    ${action('metro', icon('Route', 18) + ' Metro expansion')}
    ${action('metro:campuses', icon('GraduationCap', 18) + ' Colleges & universities', false, 'soft')}
    ${hearingsButton()}
    ${action('stadium', art('football') + 'Stadium District', false, 'soft')}
    ${action('landmark:dailys', icon('Landmark', 18) + ' Explore landmarks', false, 'soft')}
    <h3>${s.stops.length} open · riders per day</h3>
    ${s.stops.map((p) => action('stop:' + p.id, escape(p.name) + '<strong>' + number(m.byStop[p.id]) + '</strong>' + icon('ChevronRight', 15), false, 'list')).join('')}
    <h3>Expansion sites · local demand</h3>
    ${proposals
      .filter((p) => !get(s, p.id) && unlocked(s, p))
      .map((p) =>
        action(
          'dest:' + p.id,
          escape(p.name) + '<strong>' + number(p.demand) + '</strong>' + icon('Plus', 15),
          false,
          'list',
        ),
      )
      .join('')}</div>`
    )
  return ''
}
const menuItem = (cmd, text, featured = false, detail = '') =>
  `<button class="menuItem ${featured ? 'featured' : ''}" data-action="${cmd}"><span>${text}${detail ? `<small>${detail}</small>` : ''}</span></button>`

function updateOpening(u) {
  if (u.title) el('rideControl').hidden = u.reduce || u.rideError
  syncIntroRide(u.title && !u.reduce && !u.rideEnded, !!u.modal)
}
function bindOpening(u) {
  const control = el('rideControl')
  const setPlayback = (ended) => {
    u.rideEnded = ended
    control.innerHTML = ended ? icon('RotateCcw', 16) + 'Replay ride' : 'Skip ride' + icon('ArrowRight', 16)
  }
  u.rideError = false
  setPlayback(false)
  el('titleScreen')
    .querySelector('video')
    .addEventListener('introend', (e) => {
      setPlayback(true)
      if (e.detail.reason === 'error') control.hidden = u.rideError = true
      // Keep the final frame decoded until the crossfade completes.
    })
  control.onclick = () => {
    syncIntroRide(false, false)
    setPlayback(!u.rideEnded)
    updateOpening(u)
  }
}
function titleView(s, u) {
  const root = el('titleScreen')
  document.body.classList.toggle('atTitle', u.title)
  document.body.classList.toggle('still', u.reduce)
  if (root.hidden !== !u.title) {
    for (const key of ['hud', 'markers', 'map', 'ink']) el(key).inert = u.title
    root.hidden = !u.title
    root.innerHTML = u.title
      ? `
      <video class="introRide" muted playsinline aria-hidden="true"></video>
      <div class="titleBoard">
        <h1><img src="/skyway-title.webp" alt="Skyway Tycoon"></h1>
        <nav aria-label="Main menu" class="menuList">
          ${u.saved ? menuItem('load', 'Continue', true, el('date').textContent + '  ·  ' + s.stops.length + ' stations') : ''}
          ${menuItem('launch', 'New game', !u.saved)}
          ${menuItem('help', 'How to play')}
          ${u.fallback ? '' : menuItem('acosta', 'Ride the Acosta Bridge')}
          ${menuItem('settings', 'Settings')}
        </nav>
        ${!u.storage ? '<small>Progress lasts until you reload.</small>' : ''}
      </div>
      <button id="rideControl" hidden></button>`
      : ''
    if (u.title) {
      root.querySelector('.featured').focus({ preventScroll: true })
      bindOpening(u)
    }
  }
  updateOpening(u)
}
function portrait() {
  return `<div class="mayorPortrait">
    <div class="print"><img alt="Mayor Evelyn Brooks"></div>
    <button class="portraitControl" hidden type="button">${speedIcon(0)}${speedIcon(1)}${icon('RotateCcw', 17)}<span></span></button>
    <button class="portraitText" hidden type="button">Show full text</button>
    <button class="portraitVoice" hidden type="button">${icon('Volume2', 19)}${icon('VolumeX', 19)}</button>
  </div>`
}
const office = '<div class="office">Mayor Evelyn Brooks · Jacksonville</div>'

function mayorQuote(...keys) {
  const text = keys.map((key) => briefings[key]).join(' ')
  return `<p data-voice="${keys.join(' ')}">“${escape(text)}”</p>`
}

function forecast(quote, m) {
  if (!quote?.metrics) return ''
  const change = quote.metrics.riders - m.riders
  const excess = quote.metrics.unserved
  return `<span>Cost ${cost(quote.price)} · ${nchange(change)} daily riders projected</span>
    ${excess ? `<span>With the current fleet, ${number(excess)} riders would still need seats.</span>` : ''}`
}

function milestoneVisit(s, u, m) {
  const visit = s.visits.at(-1)
  const voice = Object.hasOwn(stories, visit.story) ? visit.story : 'complete'
  const link = visitLink(s, visit)
  const regional = Object.hasOwn(corridors, visit.story)
  const heading = link?.stop.district || (regional ? corridors[visit.story] : 'A city connected')
  const award = visit.grant ? ` · $${visit.grant / 1e6}M in grants earned` : ''
  const draft = u.end || u.via.length || u.bending
  let details, label
  if (link) {
    label = 'Plan ' + escape(link.stop.name)
    details = `<strong>${escape(get(s, link.from).name)} → ${escape(link.stop.name)}</strong>${forecast(u.mayorQuote, m)}`
  } else if (regional) {
    label = 'View route map'
    const route = routeStops(s, visit.story).map((id) => get(s, id) || proposals.find((p) => p.id === id))
    const tier = Math.max(...route.map(requiredLevel))
    const remaining = route.filter((p) => !get(s, p.id))
    details = `<strong>${remaining.length} more ${remaining.length === 1 ? 'stop' : 'stops'} on this route</strong>
      <span>${tier > s.metroLevel ? lockReason(tier) + ' Totals update at 7 PM.' : 'The route is open for planning. Review each section before you build.'}</span>`
  } else {
    details = `<strong>${number(m.riders)} daily riders</strong><span>${number(m.capacity)} seats per day</span>`
  }
  return `${portrait()}<div class="body brief visit">
    ${office}
    <h2>${heading}</h2>
    <div class="ridershipMark">${icon('Trophy', 18)} ${number(visit.riders)} daily riders${award}</div>
    ${mayorQuote(voice)}
    <div class="assignment">${details}</div>
    ${label && !draft ? action('visitPlan', label + icon('ArrowRight', 19)) : ''}
    ${action('dismiss', draft ? 'Return to my plan' : 'Back to my city', false, label && !draft ? 'textAction' : 'primary')}
    </div>`
}
function mayorBrief(s, u, m) {
  const next = u.mayorAdvice
  const first = next.kind === 'link' && next.stop.id === 'brooklyn' && next.from === 'lavilla'
  const goal = milestones(s, m)[s.step]
  const served = requestState(s).done
  let voice, instruction
  if (first) {
    voice = 'brooklyn'
    instruction = 'You can move the track before you pay.'
  } else if (next.kind === 'link') {
    const from = escape(get(s, next.from).name)
    voice = Object.hasOwn(stories, next.stop.id) ? next.stop.id : 'local'
    instruction = `Review the route from <strong>${from}</strong> to <strong>${escape(next.stop.name)}</strong>. Check how much it costs and how it changes monthly profit.`
  } else if (next.kind === 'fleet') {
    voice = 'fleet'
    instruction = `<strong>${number(next.count)} ${next.count === 1 ? 'rider is' : 'riders are'} left waiting each day.</strong> Open <strong>Trains</strong> to see how another train would affect capacity and monthly profit.`
  } else if (next.kind === 'upgrade') {
    voice = 'upgrade'
    instruction = `Review the upgrade at <strong>${escape(next.stop.name)}</strong>. It could bring the network to <strong>${number(next.count)} daily riders</strong>.`
  } else if (next.kind === 'fares') {
    voice = 'fares'
    instruction =
      'Open <strong>Finances</strong>. Compare fares and costs, then adjust the ticket price until monthly profit turns positive.'
  } else {
    voice = 'metro'
    instruction =
      'Open <strong>Metro expansion</strong> to compare routes. Ridership and ticket sales unlock the next round of funding.'
  }
  const target = goal
    ? `<strong>${goal.title}</strong><span>${s.step === 1 || s.step === 2 ? number(served) + ' of ' + goal.goal + ' neighborhoods served' : number(m.riders) + ' daily riders now'}${goal.reward ? ' · $' + goal.reward / 1e6 + 'M city grant' : ''}</span>`
    : `<strong>All six neighborhoods connected</strong><span>${number(m.riders)} daily riders · ${money(s.cash)} available</span>`
  const plan = first ? 'Review LaVilla → Brooklyn' : suggestionLabel(next)
  const independent = first && !u.panel && !u.back.length && s.stops.length === 8 && !u.briefed
  return `${portrait()}
    <div class="body brief${first ? ' opening' : ''}">
      ${office}
      <h2>${first ? 'Your first line' : 'Your next move'}</h2>
      ${mayorQuote(voice)}
      ${independent ? '' : `<p>${instruction}</p>`}
      <div class="assignment">${target}${forecast(u.mayorQuote, m)}</div>
      ${goal ? `<p>You have <strong>${money(s.cash).replace('.00M', 'M')}</strong>. Win by serving all six neighborhoods with <strong>15,000 daily riders</strong> at a profit.</p>` : ''}
      ${independent ? `${action('lesson',icon('CirclePlay',22) + 'Show me how to play' + '<span>' + filmLength + ' sec</span>')}
        <div class="routeChoices">${action('tutorial',plan,false,'textAction')}${action('explore','Explore freely',false,'textAction')}</div>` :
        action(first ? 'tutorial' : 'briefNext', plan + icon('ArrowRight',19)) +
        action('dismiss',u.back.length ? 'Back to pause menu' : 'Back to my city',false,'textAction')}
    </div>`
}
function dialogBody(s, u, m) {
  if (u.title && !u.modal) return ''
  if (u.modal === 'council') return councilDialog(s, u)
  if (u.modal === 'brief') return mayorBrief(s, u, m)
  if (u.modal === 'lesson') return lessonView(canGuide(s,u))
  if (u.modal === 'visit') return milestoneVisit(s, u, m)
  if (u.modal === 'menu') {
    return `<div class="pauseArt" aria-hidden="true"><img src="/skyway-title.webp" alt=""></div>
      <div class="body menuBody">
      <div class="cityName">Jacksonville, Florida</div>
      <h2>Paused</h2>
      <div class="menuList">
      ${menuItem('dismiss', 'Resume', true)}
      ${menuItem('brief', 'Mayor’s briefing')}
      ${menuItem('help', 'How to play')}
      ${menuItem('settings', 'Settings')}
      ${menuItem('reset', 'New game')}
      ${menuItem('title', u.storage ? 'Save & exit to title' : 'Return to title')}
      </div>
      <p class="fine">${u.storage ? 'Your city saves in this browser.' : 'Storage unavailable. Progress lasts until reload.'}</p></div>`
  }
  if (!u.title && s.status === 'won') {
    const visit = s.visits.at(-1)
    const next = visit?.pending && Object.hasOwn(stories, visit.story) ? visit.story : 'metro'
    return `${portrait()}<div class="body brief visit">${office}
      <h2>Jacksonville is connected!</h2>
      <div class="ridershipMark">${icon('Trophy', 18)} ${number(m.riders)} daily riders · 15,000 goal met</div>
      ${mayorQuote('victory', next)}
      ${action('continue', 'Keep building' + icon('ArrowRight', 19))}
      ${action('restart', 'Start a new game', false, 'textAction')}</div>`
  }
  if (!u.title && s.status === 'lost')
    return `<div class="landscape endArt skyline" aria-hidden="true"></div><div class="body end"><h2>The city has taken over</h2>
      <p>The Skyway ran out of funds. Keep a cash reserve and check train expenses before expanding.</p>
      ${action('restart', 'Start a new game')}</div>`
  if (u.modal === 'help') {
    const canPlan = !get(s, 'brooklyn') && s.status === 'playing'
    return (
      title('How to play', 'viaduct', 'dismiss') +
      `<div class="body guide">
        ${action('lesson', icon('CirclePlay') + 'Watch the walkthrough · ' + filmLength + ' sec')}
        <p>Connect Brooklyn, Riverside, Avondale, Springfield, San Marco and the Stadium District. Carry 15,000 riders a day at a profit to win.</p>
        <h3>Build your first link</h3>
        <p>Open <strong>Build</strong> and pick two stops from the lists, or drag from a station to a <strong>+</strong> on the map.${canPlan ? ' Try linking LaVilla to Brooklyn first.' : ''}</p>
        <p>Drag the <strong>+</strong> on the track to bend the line and watch the price change. Planning is free. Select the gold button with the price to build.</p>
        <p>Elevated tracks follow streets where possible. If a building turns red, move the stop or add a bend to go around it.</p>
        <h3>Get to know the toolbar</h3>
        <dl class="toolKey">
          ${Object.entries({
            inspect:'Select a stop on the map to see who rides there.',
            build:'Plan track, adjust bends and check the price.',
            stations:'Compare demand and find public hearings.',
            lines:'See which stops each train serves.',
            trains:'Add a train when riders are left waiting.',
            money:'Set fares and check your monthly profit.',
          }).map(([key,copy]) => `<div><dt>${toolIcon(key)}${tools[key]}</dt><dd>${copy}</dd></div>`).join('')}
        </dl>
        <p>Open <strong>Compare service</strong> to see whether a new line or another train would carry more people. You can check <strong>Finances</strong> and return to your route without losing your edits.</p>
        <h3>Neighborhood hearings</h3>
        <p>Choose All public hearings under Stations. Compare two requests and back one. Your choice becomes final when the stop opens, or right away if it’s open. The council checks service at 7 PM on the listed days. Most grants pay after a week. Game-day grants depend on the next Jaguars home game.</p>
        <h3>Ride your line</h3>
        <p>Choose Ride this line when a station opens. Use Next line to switch trains or City view to return to the map.</p>
        <p>Open the trophy to check city grants and your Skyway pass. Each new stamp brings you closer to a promotion. Your first comes with your first stretch of track.</p>
        <p>Select Play to run service. At 7 PM your fares and best day count toward regional routes.</p>
        <h3>City controls</h3>
        <div class="shortcuts">
        ${row('Start or pause service', 'Space')}${row('Change speed', '1 / 2 / 3')}
        ${row('Build track / Metro expansion', 'B / M')}
        ${row('Follow train / Center map', 'F / H')}
        ${row('Close tool or pause menu', 'Esc')}
        </div>
        <p>Drag to pan. Scroll or pinch to zoom. ${u.fallback ? 'The compatible view uses a fixed angle.' : 'Right-drag to orbit or tilt.'}</p>
        ${canPlan ? action('tutorial', 'Review LaVilla → Brooklyn') : action('dismiss', 'Back')}
      </div>`
    )
  }
  if (u.modal === 'reset' || u.modal === 'remove') {
    const reset = u.modal === 'reset'
    return (
      title(reset ? 'Start over?' : 'Remove this station?', 'skyline', 'dismiss') +
      `<div class="body"><p>${reset ? 'Your current city and its saved progress will be replaced. You can’t undo this.' : 'The station and its track will be removed. You’ll recover 60% of the original construction cost.'}</p>
    ${action(reset ? 'restart' : 'remove', reset ? 'Start new game' : 'Remove station')}${action('dismiss', 'Cancel', false, 'soft')}</div>`
    )
  }
  if (u.modal === 'settings')
    return (
      title('Settings', 'beach', 'dismiss') +
      `<div class="body preferences">
      <h3>Audio</h3>
      ${toggle('sound', 'Sound effects', u.sound)}
      ${toggle('intercom', 'Station announcements', u.intercom)}
      ${toggle('voice', 'Mayor’s voice', u.voice)}
      ${toggle('residentVoice', 'Residents’ voices', u.residentVoice)}
      <label>Volume<input type="range" id="volume" value="${u.volume}" min="0" max="100"><output id="volumeValue" for="volume">${u.volume}%</output></label>
      <h3>Display</h3>
      ${toggle('reduce', 'Reduce motion', u.reduce)}
      ${toggle('low', 'Low graphics mode', u.low)}
      ${u.fallback ? '<p class="fine">The compatible renderer uses a fixed camera angle.</p>' : ''}
      <h3>Map</h3>
      ${toggle('labels', 'Map labels', u.labels)}
      ${toggle('routes', 'Route overlay', u.routes)}
      ${toggle('demand', 'Rider demand', u.demand)}
      ${action('dismiss', 'Done')}
      </div>`
    )
  return ''
}
export function renderUI(s, u, m) {
  updateStats(s, u, m)
  titleView(s, u)
  const activeTool = ['letters', 'goals'].includes(u.panel)
    ? null
    : ['metro', 'stadium', 'waterfront'].includes(u.panel)
      ? 'stations'
      : u.tool
  for (const b of el('tools').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset.action === activeTool))
  }
  const panel = el('panel')
  const end = u.returnDraft?.plan.end
  const back = u.returnDraft && u.panel && u.panel !== 'letters' && u.panel !== 'build'
    ? action('build', icon('ChevronLeft', 16) + (end ? 'Back to ' + escape(end.name) + ' route'
      : u.returnDraft.plan.opened ? 'Back to station opening' : 'Back to route'), false, 'draftLink')
    : ''
  const html = content(s, u, m) + back
  panel.hidden = !html
  if (html) {
    const old = panel.querySelector('.body')
    const scroll =
      u.panel === panel.dataset.kind &&
      panel.dataset.letter === (u.letter || '') &&
      panel.dataset.opened === (u.opened?.id || '') &&
      (u.panel !== 'station' || panel.dataset.station === u.selected) &&
      old &&
      (u.panel !== 'metro' || el('corridor')?.value === u.corridor)
        ? old.scrollTop
        : 0
    if (panel._html !== html) {
      const active = document.activeElement
      const keepFocus = !document.body.classList.contains('pointerInput') &&
        panel.dataset.kind === u.panel && panel.contains(active)
      const hearingOpen = old?.querySelector('.hearing')?.open
      const passOpen = old?.querySelector('.transitPass')?.open
      panel.innerHTML = html
      if (hearingOpen) panel.querySelector('.hearing')?.setAttribute('open', '')
      if (passOpen) panel.querySelector('.transitPass')?.setAttribute('open', '')
      panel._html = html
      panel.dataset.kind = u.panel
      panel.dataset.letter = u.letter || ''
      panel.dataset.opened = u.opened?.id || ''
      panel.dataset.station = u.selected || ''
      panel.querySelector('.body').scrollTop = scroll
      if (keepFocus) {
        const target = active.id ? el(active.id) : active.dataset.action &&
          [...panel.querySelectorAll('[data-action]')].find(n => n.dataset.action === active.dataset.action)
        if (target && !target.disabled) target.focus({ preventScroll: true })
      }
    }
  }
  if (u.preview) showEstimate(s, u, m)
  el('goal').setAttribute('aria-expanded', String(u.panel === 'goals'))
  el('letters').setAttribute('aria-expanded', String(u.panel === 'letters'))
  el('layerpanel').hidden = !u.layers
  el('views').querySelector('[data-action=layers]').setAttribute('aria-expanded', String(u.layers))
  if (u.layers)
    el('layerpanel').innerHTML =
      title('Map layers', 'skyline', 'layers') +
      `<div class="body">
    ${toggle('labels', 'Map labels', u.labels)}${toggle('routes', 'Route overlay', u.routes)}
    ${toggle('demand', 'Rider demand', u.demand)}
    ${u.demand ? '<p>Orange areas have potential riders. Red shows the busiest sites.</p>' : ''}
    ${action('tilt', u.top ? '3D view' : 'Overhead view', false, 'soft')}</div>`
  const dialog = el('dialog')
  guideFirstRoute(s,u)
  const body = dialogBody(s, u, m)
  if (body) {
    if (dialog._html !== body) {
      const previous = dialog.dataset.kind
      const priorHearing = dialog.querySelector('.hearingArt')?.textContent
      const key = document.activeElement?.dataset.action
      const scroll = dialog.querySelector('.body')?.scrollTop || 0
      dialog.dataset.kind = u.modal || 'end'
      dialog.stopMedia?.()
      dialog.innerHTML = body
      dialog.stopMedia = u.modal === 'lesson' ? playLesson(dialog,u) :
        u.modal === 'council' ? speakAtHearing(dialog, u) : animatePortrait(dialog, u)
      dialog.querySelector('h2').id = 'dialogTitle'
      dialog._html = body
      if (!dialog.open) dialog.showModal()
      const same = previous === dialog.dataset.kind && priorHearing === dialog.querySelector('.hearingArt')?.textContent
      const next = same && key && dialog.querySelector(`[data-action="${key}"]`)
      const first = ['reset', 'remove'].includes(u.modal) ? '.body [data-action=dismiss]' : '.body button:enabled'
      const target = next || dialog.querySelector('.petition[aria-pressed=true]') || dialog.querySelector(first)
      target.focus({ preventScroll: true })
      // showModal may scroll a short landscape view to the portrait controls.
      if (!same && dialog.classList.contains('onLocation')) dialog.scrollTop = 0
      if (same) dialog.querySelector('.body').scrollTop = scroll
    }
  } else if (dialog.open) {
    dialog.stopMedia?.()
    dialog.stopMedia = null
    dialog.close()
    dialog.replaceChildren()
    dialog._html = null
  }
}
let noticeTimer
export function celebrate({ stamp, caption, promotion }, reduce) {
  const notice = el('stampNotice')
  clearTimeout(noticeTimer)
  notice.innerHTML = `<i>${icon(stamp.icon, 24)}</i><div><span>${promotion || 'Pass stamped'}</span>
    <strong>${caption}</strong></div>${icon('Check', 19)}`
  notice.hidden = false
  if (!reduce) notice.querySelector('i').animate([
    { opacity: 0, transform:'scale(1.65) rotate(-24deg)' },
    { opacity: 1, transform:'scale(.9) rotate(-8deg)', offset:.72 },
    { transform:'rotate(-10deg)' },
  ], { duration: 340, easing: 'ease-out' })
  noticeTimer = setTimeout(() => { notice.hidden = true }, 3600)
}
let timer
export function toast(msg) {
  clearTimeout(timer)
  const t = el('toast')
  t.textContent = msg
  t.hidden = false
  timer = setTimeout(() => {
    t.hidden = true
  }, 3300)
}
