// Service agreements are campaign rules. HEARING-SOURCES.md distinguishes
// the simulated targets and grants from the residents' original suggestions.
import { localHearings } from './local-hearings.js'
import { regionalHearings } from './regional-hearings.js'
import { campusHearings } from './campus-hearings.js'
import { eventIn, isWeekend } from './service-calendar.js'
import { namedStops } from './service-map.js'
import { requiredLevel } from './metro.js'

export const downtown = 'fscj-downtown'
export const south = 'fscj-south'
export const eveningClass = 120
export const hearings = { ...localHearings, ...regionalHearings, ...campusHearings }
export const closureReply = 'We had to make other plans when the station was closed.'
const districts = new Map(Object.entries({ ...localHearings, ...regionalHearings }).map(([id, item]) => [item.name, id]))
export const hearingFor = stop => {
  if (!stop) return
  return Object.hasOwn(campusHearings, stop.id) ? stop.id : districts.get(stop.district)
}

export function requestFor(id, choice) {
  if (!Object.hasOwn(hearings, id)) return
  const requests = hearings[id].requests
  if (Object.hasOwn(requests, choice)) return requests[choice]
}

export function requestLevel(request) {
  const { at, rules } = request
  return Math.max(...[at, rules.also, rules.link].filter(Boolean).map(key => requiredLevel(namedStops.get(key))))
}
export function choicesFor(s, id) {
  if (!Object.hasOwn(hearings, id)) return []
  return Object.keys(hearings[id].requests).filter(choice => requestLevel(requestFor(id, choice)) <= s.metroLevel)
}

// A stop can host several requests. Keep the selected group consistent
// across the station sheet, the service comparison and the hearing.
export function preferredChoice(s, id, site) {
  const choices = choicesFor(s, id)
  return s.hearings[id]?.choice || choices.find(key => requestFor(id, key).at === site) || choices[0]
}

// A game-day pledge runs until the next actual home game, including today.
// Other reviews last a week regardless of the day on which the station opens.
export const duration = (request, day) => request.days === 'game' ? eventIn({ day }) + 1 : 7
const serviceDays = { weekdays: 5, weekends: 2, daily: 7, game: 1 }
export const maximum = request => request.rate * serviceDays[request.days]
export function checksDay(request, day) {
  switch (request.days) {
    case 'game': return eventIn({ day }) === 0
    case 'weekends': return isWeekend(day)
    case 'weekdays': return !isWeekend(day)
    case 'daily': return true
    default: return false
  }
}

const count = n => Number.isSafeInteger(n) && n >= 0
const flag = value => typeof value === 'boolean'
const checks = {
  interval: value => Number.isFinite(value) && value >= 2,
  left: count,
  fare: value => Number.isFinite(value) && value >= 0 && value <= 5,
  caught: value => count(value) && value <= eveningClass,
  walk: value => value === 3 || value === 6,
  cost: value => Number.isFinite(value) && value >= 0,
  riders: count, fans: count, count,
  upgrade: flag, also: flag, link: flag,
}

// Only record the quantities used in this decision. The original FSCJ
// reports also show the interval and student totals across both choices.
export function serviceSample(s, m, id, choice = s.hearings[id]?.choice ?? 'access') {
  const request = requestFor(id, choice)
  const stop = request && s.stops.find(p => p.id === request.at)
  if (!stop) return null
  if (id === downtown || id === south) {
    // A six-minute walk after the 6:50 lab leaves four minutes for a train.
    // This models existing trips without crediting duplicate fare revenue.
    const share = m.riders / (m.riders + m.unserved)
    const chance = stop.upgraded ? 1 : Math.min(1, 4 / m.wait)
    return {
      interval: m.wait, fare: s.fare, left: m.unserved,
      ...(id === downtown
        ? { caught: Math.min(m.byStop[id], Math.round(eveningClass * share * chance)) }
        : { walk: stop.upgraded ? 3 : 6 }),
    }
  }
  const sample = {}
  for (const [key, goal] of Object.entries(request.rules)) {
    switch (key) {
      case 'fare': sample.fare = s.fare; break
      case 'upgrade': sample.upgrade = !!stop.upgraded; break
      case 'also': sample.also = s.stops.some(p => p.id === goal); break
      case 'count': sample.count = s.stops.filter(p => p.district === stop.district && namedStops.has(p.id)).length; break
      case 'link':
        sample.link = s.edges.some(e => (e.a === stop.id && e.b === goal) || (e.b === stop.id && e.a === goal))
        break
      case 'riders': sample.riders = m.byStop[stop.id]; break
      case 'fans': sample.fans = m.fansByStop[stop.id] || 0; break
      case 'interval': sample.interval = m.wait; break
      case 'cost': sample.cost = Math.round(100 * (m.running + m.upkeep) / (30 * m.riders)) / 100; break
      default: throw new Error('Unknown service measure ' + key)
    }
  }
  return sample
}

export function meetsRule(key, target, sample) {
  if (!sample) return false
  if (['upgrade', 'also', 'link'].includes(key)) return sample[key] === true
  if (['caught', 'riders', 'fans', 'count'].includes(key)) return sample[key] >= target
  return sample[key] <= target
}

export function meetsPledge(id, choice, sample) {
  const request = requestFor(id, choice)
  return !!request && Object.entries(request.rules).every(([key, goal]) => meetsRule(key, goal, sample))
}

export function scoreReview(id, review) {
  const request = requestFor(id, review.choice)
  const days = review.days.filter((_, i) => checksDay(request, review.start + i))
  const passed = days.filter(sample => meetsPledge(id, review.choice, sample)).length
  return { passed, checked: days.length, earned: passed * request.rate }
}

export function signPledge(s, id, choice) {
  if (s.status !== 'playing' || !choicesFor(s, id).includes(choice) || s.hearings[id]?.start != null)
    return false
  const { at } = requestFor(id, choice)
  const start = s.stops.some(p => p.id === at) ? s.day : null
  s.hearings = { ...s.hearings, [id]: { choice, start, days: [], award: null, pending: false } }
  return true
}

// A survey shares nested state with the actual city. A newly eligible
// station starts a review only on the candidate network until Build commits.
export function openHearingStation(s, stopId) {
  for (const [id, review] of Object.entries(s.hearings)) {
    if (review.start === null && requestFor(id, review.choice).at === stopId)
      s.hearings = { ...s.hearings, [id]: { ...review, start: s.day } }
  }
}

export function closeHearingDay(s, m) {
  for (const [id, review] of Object.entries(s.hearings)) {
    if (review.start === null || review.award !== null || review.start + review.days.length !== s.day) continue
    const request = requestFor(id, review.choice)
    const sample = checksDay(request, s.day) ? serviceSample(s, m, id) : null
    const next = { ...review, days: [...review.days, sample] }
    if (next.days.length === duration(request, review.start)) {
      next.award = scoreReview(id, next).earned
      next.pending = true
      s.cash += next.award
      s.grants += next.award
    }
    s.hearings = { ...s.hearings, [id]: next }
  }
}

export function validHearings(s) {
  if (!s.hearings || typeof s.hearings !== 'object' || Array.isArray(s.hearings)) return false
  return Object.entries(s.hearings).every(([id, review]) => {
    if (!review || !choicesFor(s, id).includes(review.choice)) return false
    const { start, days, pending, award } = review
    const request = requestFor(id, review.choice)
    if (!Array.isArray(days) || typeof pending !== 'boolean') return false
    if (start === null) return !days.length && award === null && !pending && !s.stops.some(p => p.id === request.at)
    const span = duration(request, start)
    if (!count(start) || days.length !== Math.min(s.day - start, span)) return false
    const fields = Object.hasOwn(campusHearings, id)
      ? ['interval', 'fare', 'left', id === downtown ? 'caught' : 'walk']
      : Object.keys(request.rules)
    if (!days.every((sample, i) => sample === null || (
      checksDay(request, start + i) && fields.every(key => checks[key](sample[key]))
    ))) return false
    return days.length === span ? award === scoreReview(id, review).earned : award === null && !pending
  })
}
