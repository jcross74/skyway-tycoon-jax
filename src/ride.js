import { eventIn } from './service-calendar.js'
import { boardsInView } from './scoreboard.js'

export function onboard(world) {
  return world.trains[world.rideIndex] || world.trains[0]
}

export function stadiumView(world) {
  if (!world.ridership.fansByStop.stadium) return null
  if (world.follow === 'train') {
    const train = onboard(world)
    return (train?.stop || train?.next) === 'stadium' ? 'train' : null
  }
  if (world.follow) return null
  if (world.platform) return world.platform === 'stadium' ? 'platform' : null
  return boardsInView(world) ? 'boards' : null
}

// Keep an announcement with its original train across camera changes,
// even if another inbound train gets closer to the station.
export function stadiumArrival(world, announcing) {
  if (world.follow || !stadiumView(world)) return null
  let arriving = null
  for (const train of world.trains) {
    if (train.stop || train.next !== 'stadium') continue
    if (train === announcing) return train
    if (!arriving || train.secondsToStop < arriving.secondsToStop) arriving = train
  }
  return arriving
}

export function nextLine(world) {
  const current = onboard(world)
  const index = world.trains.indexOf(current)
  // Skip other trains running the same route.
  for (let offset = 1; offset < world.trains.length; offset++) {
    const i = (index + offset) % world.trains.length
    if (world.trains[i].line !== current.line) return i
  }
  return index
}

// Follow the directed length along the track, so a bend across the river
// doesn't announce the far bank as soon as the train leaves the platform.
export function rideStop(train) {
  if (train.stop) return train.stop
  return train.remaining <= Math.min(265, train.length / 2) ? train.next : train.from
}

const sights = {
  LaVilla: 'Union Terminal & the Ritz Theatre',
  Downtown: 'James Weldon Johnson Park',
  Southbank: 'Friendship Fountain & the Riverwalk',
  Brooklyn: 'Riverside Avenue',
  Riverside: 'Five Points & Memorial Park',
  Avondale: 'The Shoppes of Avondale',
  Springfield: 'Main Street & Klutho Park',
  'San Marco': 'San Marco Square & the Three Lions',
  'Stadium District': 'EverBank Stadium, Daily’s Place & the Four Seasons Hotel',
  Eastside: 'A. Philip Randolph Heritage Park',
  'New Town': 'Edward Waters University',
  Durkeeville: 'J. P. Small Memorial Stadium',
  Arlington: 'Jacksonville University',
  Regency: 'Regency Square',
  Northside: 'Gateway & FSCJ North',
  Westside: 'Kent Campus & 103rd Street',
  'Lake Shore': 'Shirley Avenue',
  'Cedar Hills': 'The shops on Wilson Boulevard',
  Southside: 'Philips Highway & University Boulevard',
  Baymeadows: 'FSCJ Deerwood Center',
  'Town Center': 'St. Johns Town Center',
  UNF: 'University of North Florida',
  Intracoastal: 'Beach Boulevard & San Pablo Road',
  'Jacksonville Beach': 'Jacksonville Beach Pier',
  'Neptune Beach': 'Along the coast on A1A',
  'Atlantic Beach': 'Beaches Town Center',
  Airport: 'Jacksonville International Airport',
  Cecil: 'Cecil Airport & FSCJ Cecil Center',
}

export function arrivalTitles(element) {
  let lastArea, lastTrain, until = 0
  return (s, train, running, now, reduce) => {
    if (!element.hidden && (!train || !running || !train.model.visible || now >= until)) element.hidden = true
    if (!train) {
      lastTrain = null
      return
    }
    if (!running || !train.model.visible) return
    const id = rideStop(train)
    const stop = s.stops.find(p => p.id === id)
    if (!stop) return
    // Joining an existing service gets one establishing title. After that,
    // only a change of neighborhood warrants another, even on the way back.
    const joined = lastTrain !== train
    lastTrain = train
    if (!joined && lastArea === stop.district) return
    lastArea = stop.district
    const label = joined && train.stop ? 'Now boarding' : joined && stop.id === train.from ? 'On board in' : 'Now entering'
    element.querySelector('span').textContent = label
    element.querySelector('strong').textContent = lastArea
    element.querySelector('small').textContent =
      lastArea === 'Stadium District' && eventIn(s) === 0
        ? 'Jaguars game day at EverBank Stadium'
        : Object.hasOwn(sights, lastArea) ? sights[lastArea] : stop.name
    element.hidden = false
    until = now + 3400
    for (const animation of element.getAnimations()) animation.cancel()
    if (!reduce) element.animate([
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none', offset: .14 },
      { opacity: 1, transform: 'none', offset: .8 },
      { opacity: 0, transform: 'none' },
    ], { duration: 3400, easing: 'ease', fill: 'forwards' })
  }
}
