import { namedStops } from './service-map.js'
import { eventIn } from './service-calendar.js'

// Each entry describes one platform, not the entire neighborhood. In
// particular, the original San Marco stop is on the Southbank.
const exits = new Map(Object.entries({
  lavilla: 'the Prime Osborn Convention Center and the regional bus terminal',
  jefferson: 'the Federal Reserve Bank and Duval County Courthouse',
  central: 'the Center for the Performing Arts, Riverfront Plaza, and the Northbank Riverwalk',
  johnson: 'City Hall, the Main Library, and the Museum of Contemporary Art',
  rosa: 'the bus terminal and the downtown campus of FSCJ',
  sanmarco: 'Friendship Fountain and the Southbank Riverwalk',
  riverplace: 'Riverplace Tower and Treaty Oak Park',
  kings: 'the park and ride garage and the Southbank Hotel',
  brooklyn: 'the Winston Family YMCA and the Northbank Riverwalk',
  arts: 'the Saturday arts market and the Cummer Museum of Art and Gardens',
  fivepoints: 'Riverside Park and concerts at Five on Park Street',
  memorial: 'the riverfront and the statue of Life',
  stockton: 'the historic Church of the Good Shepherd',
  parkking: 'Riverside Baptist Church and the restaurants along King Street',
  vincent: 'the hospital and medical offices on King Street',
  willow: 'Willow Branch Park and the rose garden',
  edgewood: 'Adams Park and the shops on St. Johns Avenue',
  avondale: 'Boone Park and the cafés on St. Johns Avenue',
  klutho: 'the historic trolley tracks and the Springfield disc golf course',
  main: 'Springfield’s historic homes along West Fourth Street',
  eighth: 'the historic Klutho House and Strings Sports Brewery',
  health: 'the main hospital and the Proton Therapy Institute',
  ritz: 'the Ritz Museum and LaVilla School of the Arts',
  waters: 'the university library in Centennial Hall',
  durkee: 'the S-Line Rail Trail and J. P. Small Memorial Stadium',
  baptist: 'Wolfson Children’s Hospital and Baptist MD Anderson Cancer Center',
  library: 'Southside Park and live music at Jack Rabbits',
  square: 'the historic San Marco Theatre and Three Lions Fountain',
  florida: 'Decca Live and SIP on the Rooftop',
  shipyards: 'the Jacksonville Naval Museum aboard the USS Orleck',
  arena: 'the Jacksonville History Center and VyStar Ballpark, home of the Jumbo Shrimp',
  eastbay: 'the Four Seasons Hotel, One Tower Court, and Metropolitan Park',
  stadium: 'Daily’s Place and the Four Seasons Hotel',
  randolph: 'Buster Ford Checkerboard Park and Heritage Park',
  'uf-lavilla': 'the Emerald Trail and Lift Every Voice and Sing Park',
  'fscj-downtown': 'the Downtown Campus gallery and auditorium',
  mathews: 'Lot A on the east side of EverBank Stadium',
  university: 'the shops at College Park',
  arlington: 'the historic Arlington Crossroads',
  ju: 'Swisher Theater and Terry Concert Hall',
  arlingtonrd: 'Christ the King Church and School',
  regency: 'the Regency Square transit hub',
  boulevard: 'McNair Park and the historic Brentwood bandstand',
  gateway: 'Gateway Town Center and the bus plaza',
  rowe: 'the Lake Forest Post Office on Edgewood Avenue',
  riverview: 'Riverview Park on the Trout River',
  'fscj-north': 'the dental clinic and campus library',
  'fscj-kent': 'the campus art gallery and library',
  shirley: 'Cardinal Park in Lake Shore',
  wilson: 'Cedar Hills Shopping Center',
  philips: 'Douglas Anderson School of the Arts',
  emerson: 'Walmart on Philips Highway and Blue Line buses',
  jtb: 'the Philips Highway commuter lot',
  baymeadows: 'Redwire’s offices and buses to St. Johns Town Center',
  'fscj-deerwood': 'the campus library and Deerwood Village',
  bluff: 'the market and restaurants at Apna Bazar',
  'fscj-south': 'the campus library and the Wilson Center for the Arts',
  unf: 'Carpenter Library, the Student Union, and Coxwell Amphitheater',
  towncenter: 'the shops and restaurants along Midtown Parkway',
  dunn: 'Highlands Regional Library',
  duval: 'Pecan Park Road and International Airport Boulevard',
  rivercity: 'the shops and restaurants on City Center Boulevard',
  'airport-rd': 'the hotels along the airport service road',
  airport: 'airline check-in and the airport art gallery',
  ricker: 'the shops at Oak Hill Village',
  middleburg: 'Lynn Park on Lambing Road',
  connie: 'the go-kart track at the 103rd Street Sports Complex',
  'cecil-commerce': 'the Amazon fulfillment center on 103rd Street',
  cecil: 'the campus library and commercial driver training',
  kernan: 'the shops at Kernan Square',
  hodges: 'the Target shopping center on Beach Boulevard',
  sanpablo: 'Intracoastal Plaza',
  penman: 'Penman Park and the ball fields at Wingate Park',
  beaches: 'the boardwalk, Seawalk Pavilion, and the Beaches Museum',
  neptune: 'Jarboe Park and beach access at Davis Street',
  'beaches-town': 'the oceanfront and the Lemon Bar',
}).map(([id, places]) => [id, 'Exit here for ' + places + '.']))

// Riders can walk to these bus stops, but the destination requires a transfer.
const transfers = {
  cesery: 'Route 50 to Deerwood Village',
  townsend: 'Route 23 to the south campus of FSCJ',
  capper: 'the First Coast Flyer Green Line to Armsdale Park and Ride',
  blanding103: 'Route 30 to Cecil Center',
  morse: 'the First Coast Flyer Orange Line to Orange Park Mall',
  universityhub: 'the First Coast Flyer Blue Line to Avenues Walk',
  southside: 'the First Coast Flyer Red Line to Jacksonville Beach',
}
for (const [id, route] of Object.entries(transfers)) exits.set(id, 'Transfer here for ' + route + '.')

export function exitSite(stop) {
  if (namedStops.has(stop.id)) return exits.has(stop.id) ? stop.id : null
  // A player-built stop can serve the same site. Keep the match local
  // so a numbered platform across the river never gives the wrong exit.
  let closest = null, distance = 125
  for (const id of exits.keys()) {
    const site = namedStops.get(id)
    if (site.district !== stop.district) continue
    const metres = Math.hypot(site.x - stop.x, site.z - stop.z)
    if (metres < distance) {
      closest = id
      distance = metres
    }
  }
  return closest
}

export function exitRecording(stop) {
  const site = exitSite(stop)
  return site && 'exit-' + site
}

// The game's custom stops are named after their district and numbered.
// Reuse a station recording where the two names are the same.
const districts = new Map(['Jacksonville', ...Array.from(namedStops.values(), p => p.district)]
  .map(name => [name, 'district-' + name.toLowerCase().replaceAll(' ', '-')]))
for (const { id, name } of namedStops.values()) {
  if (districts.has(name)) districts.set(name, id)
}

export function announcementParts(stop) {
  if (namedStops.has(stop.id)) return [stop.id]
  const area = districts.get(stop.district)
  const digits = stop.name.match(/ (\d+)$/)?.[1]
  if (!area || !digits) return []
  const n = Number(digits)
  const numbers = n <= 20 ? [n] : n < 100 ? [n - n % 10, n % 10].filter(Boolean) : [...digits]
  return [area, ...numbers.map(value => 'number-' + value)]
}

// Used by the offline voice renderer and media tests.
export function intercomScript() {
  const lines = new Map(Array.from(namedStops, ([id, stop]) => [id, 'Next stop, ' + stop.name + '.']))
  for (const [name, id] of districts) lines.set(id, 'Next stop, ' + name + '.')
  lines.set('stadium', 'Arriving at EverBank Stadium.')
  for (const [id, directions] of exits) lines.set('exit-' + id, directions)
  lines.set('duuuval', 'DUUUVALLL!')
  lines.set('duuuval-fans', 'DUUUVALLL!')
  for (let i = 0; i <= 90; i += i < 20 ? 1 : 10) lines.set('number-' + i, i + '.')
  return lines
}

async function decode(context, key) {
  const response = await fetch('/intercom/' + key + '.mp3')
  if (!response.ok) throw new Error('Missing announcement for ' + key)
  return context.decodeAudioData(await response.arrayBuffer())
}

// At EverBank the fans start answering as the leader holds the last syllable.
// Positive offsets add silence. Negative offsets mix the two voices together.
const offsets = [0, .14, .14, -.38]
export const platformDelay = -offsets[3]

// Bring the platform in as the caller finishes. Two short, unequal paths
// from the same crowd spread the sound across the platform without another
// shout. Read the original samples so the reflections never feed back.
function mixPlatform(joined, fans) {
  const rate = joined.sampleRate
  const offset = joined.length - fans.length
  const start = Math.round(platformDelay * rate)
  for (let ch = 0; ch < joined.numberOfChannels; ch++) {
    const track = joined.getChannelData(ch)
    const near = fans.getChannelData(ch % fans.numberOfChannels)
    const far = fans.getChannelData((ch + 1) % fans.numberOfChannels)
    const first = Math.round(rate * (ch ? .037 : .023))
    const second = Math.round(rate * (ch ? .061 : .079))
    for (let i = start; i < fans.length; i++) {
      const swell = Math.min(1, (i - start) / (1.6 * rate), (fans.length - 1 - i) / (.14 * rate))
      const platform = .49 * near[i - first] + .33 * far[i - second]
      const sample = track[offset + i] + swell * platform
      // Leave headroom for the carriage sound on unusually loud peaks.
      const excess = Math.max(0, Math.abs(sample) - .8)
      track[offset + i] = excess ? Math.sign(sample) * (.8 + .1 * excess / (.1 + excess)) : sample
    }
  }
}

function join(context, clips, delays = []) {
  if (clips.length === 1) return clips[0]
  const gaps = clips.map((_, i) => Math.round(context.sampleRate * (delays[i] ?? 0)))
  const length = clips.reduce((n, clip, i) => n + gaps[i] + clip.length, 0)
  const channels = clips.some(clip => clip.numberOfChannels === 2) ? 2 : 1
  const joined = context.createBuffer(channels, length, context.sampleRate)
  let offset = 0
  for (const [i, clip] of clips.entries()) {
    offset += gaps[i]
    // Center the mono PA while keeping the fans on both sides of the car.
    for (let ch = 0; ch < channels; ch++) {
      const samples = clip.getChannelData(clip.numberOfChannels === 2 ? ch : 0)
      if (gaps[i] >= 0) {
        joined.copyToChannel(samples, ch, offset)
      } else {
        const track = joined.getChannelData(ch)
        const overlap = -gaps[i]
        for (let j = 0; j < overlap; j++) track[offset + j] += samples[j]
        joined.copyToChannel(samples.slice(overlap), ch, offset + overlap)
      }
    }
    offset += clip.length
  }
  return joined
}

async function preloadExtra(context, leg, part, key) {
  try {
    leg[part] = await decode(context, key)
  } catch {
    // A missing clip never silences the parts that come before it.
  }
}

function preload(context, stop, leg) {
  const parts = announcementParts(stop)
  if (!parts.length) return
  const exit = exitRecording(stop)
  Promise.all(parts.map(key => decode(context, key))).then(clips => {
    leg.name = join(context, clips)
  }).catch(() => {
    // The visible destination and station bell still work without audio.
  })
  if (exit) preloadExtra(context, leg, 'exit', exit)
}

// The animation clock decides when to speak. Audio runs at normal pitch
// even at 3× and 8×. Only the current approach owns a decoded recording.
export function createIntercom(context) {
  let leg
  function sameApproach(train) {
    return leg && leg.train === train && !train.stop && leg.line === train.line && leg.next === train.next
  }

  function fanCue(train, lead = 0) {
    if (!sameApproach(train) || leg.fanStart == null || (!leg.source && !leg.paused)) return null
    const position = leg.source ? context.currentTime - leg.start : leg.offset
    if (position < leg.fanStart - lead || position >= leg.clip.duration) return null
    return { elapsed: position - leg.fanStart, duration: leg.fans.duration }
  }

  // Read the audio clock so speed changes, a paused clip and the crowd
  // response cannot advance the landmarks ahead of the spoken directions.
  function exitCue(train) {
    if (!sameApproach(train) || !leg.source || !leg.exitIncluded) return null
    const elapsed = context.currentTime - leg.start - leg.name.duration - offsets[1]
    if (elapsed >= leg.exit.duration) return null
    return { elapsed, duration: leg.exit.duration }
  }

  function pause() {
    if (!leg?.source) return
    const now = context.currentTime
    leg.offset = now - leg.start
    leg.paused = true
    leg.output.gain.setTargetAtTime(0, now, .008)
    leg.source.stop(now + .04)
    leg.source = null
  }

  function dispose() {
    pause()
    leg = null
  }

  function update(city, train, rate, volume) {
    if (leg && !sameApproach(train)) dispose()
    if (!train || train.stop || !rate || !volume) {
      pause()
      if (leg && !volume) leg.paused = false
      return false
    }
    // Preload one destination. A late response can only fill the old leg,
    // never trigger playback on a new line, in a menu or after arrival.
    const seconds = train.secondsToStop / rate
    const homeGame = train.next === 'stadium' && eventIn(city) === 0
    // Allow for the full EverBank directions and the game-day response.
    if (!leg && seconds > (homeGame ? 15 : 12)) return false
    if (!leg) {
      const stop = city.stops.find(p => p.id === train.next)
      if (!stop) return false
      leg = { train, line: train.line, next: train.next, offset: 0 }
      preload(context, stop, leg)
    }
    if (leg.source) return context.currentTime - leg.start < leg.clip.duration
    leg.paused = false
    if (!leg.clip) {
      if (homeGame && !leg.requestedChant) {
        leg.requestedChant = true
        preloadExtra(context, leg, 'chant', 'duuuval')
        preloadExtra(context, leg, 'fans', 'duuuval-fans')
      }
      if (!leg.name) return false
      // Keep the name and directions ahead of the chant on short approaches.
      // Commit once so a late recording can't change the call on resume.
      const clips = [leg.name]
      let duration = leg.name.duration
      for (const clip of [leg.exit, homeGame && leg.chant, leg.fans]) {
        const gap = offsets[clips.length]
        if (!clip || seconds < duration + gap + clip.duration + .4) break
        // A truncated recording can't safely cover the overlap.
        if (gap < 0 && -gap >= Math.min(clips.at(-1).duration, clip.duration)) break
        clips.push(clip)
        duration += gap + clip.duration
      }
      if (seconds > Math.max(5.5, duration + 1.5)) return false
      leg.exitIncluded = !!leg.exit && clips[1] === leg.exit
      leg.clip = join(context, clips, offsets)
      // The crowd ends with the joined clip. Count back from its last sample
      // so the cue includes the overlap with the lead, even after a resample.
      if (clips.at(-1) === leg.fans) {
        leg.fanStart = (leg.clip.length - leg.fans.length) / context.sampleRate
        mixPlatform(leg.clip, leg.fans)
      }
    }
    const remaining = leg.clip.duration - leg.offset
    if (remaining <= 0 || seconds < remaining + .25) return false

    const source = context.createBufferSource()
    const output = context.createGain()
    source.buffer = leg.clip
    source.connect(output).connect(context.destination)
    const now = context.currentTime
    output.gain.value = 0
    output.gain.setTargetAtTime(volume, now, .008)
    source.start(now, leg.offset)
    leg.start = now - leg.offset
    leg.source = source
    leg.output = output
    return true
  }
  return {
    update, pause, dispose, fanCue, exitCue,
    get announcing() {
      if (!leg?.source && !leg?.paused) return null
      const position = leg.source ? context.currentTime - leg.start : leg.offset
      return position < leg.clip.duration ? leg.train : null
    },
  }
}
