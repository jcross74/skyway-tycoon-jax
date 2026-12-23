import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  choicesFor, hearingFor, hearings, maximum, meetsPledge, requestFor, requestLevel, scoreReview, signPledge,
} from '../src/council.js'
import { advanceDay, get, newGame, recover } from '../src/game.js'
import { hearingQuote, hearingRoute } from '../src/hearing-route.js'
import { requiredLevel } from '../src/metro.js'
import { cityPlanner } from '../src/routing.js'
import { namedStops } from '../src/service-map.js'
import alignments from '../src/street-alignments.json' with { type: 'json' }

const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
// The routing suite checks shoreline crossings. Here we isolate service and
// council accounting from the price of building over water.
const world = { isWater: () => false, planner: cityPlanner(geo, newGame()) }
const ui = { type: 'elevated' }
const campuses = ['fscj-downtown', 'fscj-south']
const stops = [...namedStops.values()]
const days = { weekdays: 5, weekends: 2, daily: 7, game: 1 }
const reload = s => recover(JSON.stringify(s), () => null)

test('every named stop belongs to one of 28 districts or the two separate campus hearings', () => {
  const districts = new Set(stops.map(p => p.district))
  assert.equal(districts.size, 28)
  assert.equal(Object.keys(hearings).length, 30)
  const districtNames = Object.entries(hearings).filter(([id]) => !campuses.includes(id)).map(([, h]) => h.name)
  assert.deepEqual(new Set(districtNames), districts)
  for (const p of stops) {
    const id = hearingFor(p)
    if (campuses.includes(p.id)) assert.equal(id, p.id)
    else assert.equal(hearings[id]?.name, p.district, p.id)
  }
  assert.equal(hearingFor({ district: 'Jacksonville' }), undefined)
})

test('each district offers two distinct requests when all required stops unlock', () => {
  for (const [id, hearing] of Object.entries(hearings)) {
    const choices = Object.keys(hearing.requests)
    assert.equal(choices.length, 2, id)
    const [a, b] = Object.values(hearing.requests)
    for (const field of ['group', 'name', 'quote', 'rate', 'rules']) assert.notDeepEqual(a[field], b[field], id)
    assert.equal(requestFor(id, 'constructor'), undefined)
    assert.equal(signPledge(newGame(), id, 'unknown'), false)
    for (const choice of choices) {
      const label = id + '/' + choice
      const r = requestFor(id, choice)
      for (const field of ['group', 'name', 'quote', 'reply']) assert.ok(r[field]?.trim(), label)
      assert.equal(hearingFor(namedStops.get(r.at)), id, label)
      assert.ok(Object.hasOwn(days, r.days) && Number.isSafeInteger(r.rate) && r.rate > 0, label)
      assert.equal(maximum(r), days[r.days] * r.rate, label)
      const ids = [r.at, r.rules.also, r.rules.link].filter(Boolean)
      assert.ok(ids.every(key => namedStops.has(key)), label)
      const level = Math.max(...ids.map(key => requiredLevel(namedStops.get(key))))
      assert.equal(requestLevel(r), level, label)
      if (level > 0) {
        const locked = { ...newGame(), metroLevel: level - 1 }
        assert.equal(choicesFor(locked, id).includes(choice), false, label)
        assert.equal(signPledge(locked, id, choice), false, label)
        assert.deepEqual(locked.hearings, {})
      }
      assert.ok(choicesFor({ metroLevel: level }, id).includes(choice), label)
    }
  }
})

// Use the ballot's actual preview, including intermediate stations. Only
// adopting the returned city can spend the quoted cost or start a review.
function connect(s, request) {
  const { at, rules } = request
  if (get(s, at)) return s
  const route = hearingRoute(s, at, rules.link)
  assert.ok(get(s, route[0]), at)
  assert.equal(route.at(-1), at)
  for (let i = 1; i < route.length; i++) {
    const [a, b] = route.slice(i - 1, i + 1)
    assert.ok(namedStops.has(b) && requiredLevel(namedStops.get(b)) <= s.metroLevel, b)
    assert.ok(alignments[a + '/' + b] || alignments[b + '/' + a], a + ' to ' + b)
  }
  const before = structuredClone(s)
  const q = hearingQuote(s, request, ui, world)
  assert.deepEqual(s, before, 'Preview mutated the city at ' + at)
  assert.ok(q?.next, at + ' ' + q?.error)
  assert.equal(q.sections, route.length - 1)
  assert.equal(q.next.cash, s.cash - q.price)
  assert.ok(q.price > 0 && q.next.cash >= 0)
  assert.ok(route.every(key => get(q.next, key)), at)
  return q.next
}

test('all 60 requests can earn full funding using the proposed street routes and simulated demand', () => {
  for (const [id, h] of Object.entries(hearings)) {
    for (const [choice, r] of Object.entries(h.requests)) {
      const label = id + '/' + choice
      // Give each proposal independent capital at its first eligible tier.
      let s = { ...newGame(), cash: 500_000_000, metroLevel: requestLevel(r) }
      assert.ok(signPledge(s, id, choice), label)
      assert.equal(s.hearings[id].start, get(s, r.at) ? 0 : null, label)
      s = connect(s, r)
      assert.equal(s.hearings[id].start, 0, label)
      assert.equal(signPledge(s, id, choice), false, label)
      if (r.rules.also) s = connect(s, { at: r.rules.also, rules: {} })
      if (r.rules.link) s = connect(s, { at: r.rules.link, rules: { link: r.at } })
      if (r.rules.count) {
        for (const p of stops.filter(p => p.district === h.name)) s = connect(s, { at: p.id, rules: {} })
      }
      get(s, r.at).upgraded = true
      s.fare = Math.min(2, r.rules.fare ?? 2)
      s.trains = r.rules.cost ? 6 : s.metroLevel ? 40 : 12
      // Opening Friday. The first home game falls on the seventh day.
      for (let i = 0; i < 7; i++) advanceDay(s)
      const review = s.hearings[id]
      assert.equal(review.award, maximum(r), label)
      assert.equal(review.pending, true, label)
      assert.equal(scoreReview(id, review).passed, days[r.days], label)
      assert.deepEqual(reload(s)?.hearings, s.hearings, label)

      // A passing ridership figure cannot excuse a missed fare limit, an
      // indirect connection, or any other unmet term of the same pledge.
      const sample = review.days.find(Boolean)
      for (const [key, goal] of Object.entries(r.rules)) {
        const missed = { ...sample }
        if (typeof sample[key] === 'boolean') missed[key] = false
        else if (['riders', 'fans', 'caught', 'count'].includes(key)) missed[key] = goal - 1
        else missed[key] = goal + 1
        assert.equal(meetsPledge(id, choice, missed), false, label + ' ' + key)
      }
    }
  }
})

test('parallel weekday and weekend reviews pay only for days served, once across reloads', () => {
  let s = { ...newGame(), trains: 12 }
  assert.ok(signPledge(s, 'brooklyn', 'shifts'))
  assert.ok(signPledge(s, 'riverside', 'market'))
  s = connect(s, requestFor('riverside', 'market'))
  s = connect(s, requestFor('riverside', 'shops'))
  const control = { ...structuredClone(s), hearings: {} }
  // Sunday exceeds the market fare limit. Tuesday exceeds the staff limit.
  for (const fare of [1.75, 2, 2.25, 1.75, 2, 1.75, 1.75]) {
    for (const city of [s, control]) {
      city.fare = fare
      advanceDay(city)
    }
    if (s.day === 3) s = reload(s)
    if (s.day < 7) assert.equal(s.cash, control.cash)
  }
  assert.deepEqual(scoreReview('brooklyn', s.hearings.brooklyn), { passed: 4, checked: 5, earned: 720000 })
  assert.deepEqual(scoreReview('riverside', s.hearings.riverside), { passed: 1, checked: 2, earned: 560000 })
  const total = 720000 + 560000
  assert.equal(s.cash - control.cash, total)
  assert.equal(s.history.at(-1).cash, s.cash)
  s = reload(s)
  assert.equal(signPledge(s, 'riverside', 'shops'), false)
  for (let i = 0; i < 7; i++) {
    advanceDay(s)
    advanceDay(control)
  }
  assert.equal(s.cash - control.cash, total)
  assert.equal(s.grants - control.grants, total)
  assert.equal(s.fareCents, control.fareCents)
  assert.equal(s.earnings, control.earnings)
})

test('EverBank reviews count only the next home game, including an opening on game day', () => {
  const request = requestFor('stadium', 'kickoff')
  for (const start of [6, 7]) {
    let s = { ...newGame(), day: start, trains: 12 }
    assert.ok(signPledge(s, 'stadium', 'kickoff'))
    s = connect(s, request)
    const game = start === 6 ? 6 : 20
    while (s.day < game) {
      advanceDay(s)
      assert.equal(s.hearings.stadium.award, null)
      assert.equal(s.hearings.stadium.days.at(-1), null)
    }
    s = reload(s)
    if (start === 7) s.fare = 2.5
    advanceDay(s)
    const review = s.hearings.stadium
    assert.equal(review.days.length, game - start + 1)
    assert.equal(review.days.filter(Boolean).length, 1)
    assert.ok(review.days.at(-1).fans >= 2700)
    assert.equal(review.award, start === 6 ? 2200000 : 0)
    assert.deepEqual(reload(s)?.hearings.stadium, review)
  }
})
