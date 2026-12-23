import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceDay, advanceTime, checkGoals, get, metrics, newGame, proposals,
  recover, secondsPerDay, survey,
} from '../src/game.js'
import {
  downtown, south, serviceSample, signPledge, scoreReview, meetsPledge,
} from '../src/council.js'
import { hearingOptions } from '../src/hearing.js'
import { itineraries } from '../src/metro.js'

const site = id => proposals.find(p => p.id === id)
const quote = (s, id = downtown, origin = 'rosa') =>
  survey(s, origin, site(id), [], 'elevated', () => false)
const read = s => recover(JSON.stringify(s), () => null)
const week = s => advanceTime(s, 7 * secondsPerDay)

test('opinions, route quotes and train comparisons cannot spend money or start a grant week', () => {
  const s = newGame()
  assert.equal(signPledge(s, 'fscj-north', 'access'), false)
  assert.equal(signPledge(s, downtown, 'junk'), false)
  assert.ok(signPledge(s, downtown, 'access'))
  assert.ok(signPledge(s, downtown, 'frequency'))
  const prior = structuredClone(s)
  const q = quote(s)
  hearingOptions(s, q)
  assert.deepEqual(s, prior)
  assert.equal(q.next.hearings[downtown].start, 0)
  week(s)
  assert.equal(s.hearings[downtown].start, null)
  assert.equal(s.grants, 0)
  assert.deepEqual(read(s), s)
  const built = quote(s).next
  assert.equal(built.hearings[downtown].start, 7)
  assert.equal(signPledge(built, downtown, 'access'), false)
})

test('a mixed week pays for qualifying weekdays once, independently of fares, profit and regional grants', () => {
  const s = quote(newGame()).next
  s.trains = 6
  signPledge(s, downtown, 'access')
  const control = { ...structuredClone(s), hearings: {} }
  for (const city of [s, control]) {
    get(city, downtown).upgraded = true
    city.fare = 2.25
    advanceDay(city) // Friday, students can get home but the fare is too high.
    city.fare = 2
    advanceTime(city, secondsPerDay * 5)
  }
  assert.deepEqual(s.hearings[downtown].days.slice(1, 3), [null, null])
  assert.deepEqual(scoreReview(downtown, s.hearings[downtown]), { passed: 3, checked: 4, earned: 720000 })
  assert.equal(s.cash, control.cash)
  assert.equal(s.grants, control.grants)
  const restored = read(s)
  assert.deepEqual(restored, s)
  advanceDay(restored)
  advanceDay(control)
  const result = restored.hearings[downtown]
  assert.equal(result.award, 960000)
  assert.equal(result.pending, true)
  assert.equal(restored.cash, control.cash + result.award)
  assert.equal(restored.grants, control.grants + result.award)
  assert.equal(restored.history.at(-1).cash, restored.cash)
  assert.equal(restored.fareCents, control.fareCents)
  assert.equal(restored.earnings, control.earnings)
  const saved = read(restored)
  assert.deepEqual(saved, restored)
  assert.equal(signPledge(saved, downtown, 'access'), false)
  for (const city of [saved, control]) {
    checkGoals(city)
    week(city)
  }
  assert.equal(saved.cash, control.cash + result.award)
  assert.equal(saved.grants, control.grants + result.award)
})

test('Rosa Parks funding responds to train frequency and crowding, with a final zero-dollar decision', () => {
  const city = quote(newGame()).next
  city.trains = 6
  const sample = serviceSample(city, metrics(city), downtown)
  assert.ok(meetsPledge(downtown, 'frequency', sample))
  assert.equal(meetsPledge(downtown, 'frequency', { ...sample, left: 1 }), false)
  assert.equal(meetsPledge(downtown, 'frequency', { ...sample, interval: 5.1 }), false)
  const slow = structuredClone(city)
  slow.trains = 3
  for (const s of [city, slow]) {
    signPledge(s, downtown, 'frequency')
    week(s)
    assert.equal(s.hearings[downtown].pending, true)
    assert.deepEqual(read(s), s)
    assert.equal(signPledge(s, downtown, 'access'), false)
  }
  assert.equal(city.hearings[downtown].award, 1800000)
  assert.equal(slow.hearings[downtown].award, 0)
})

test('an upgraded platform cannot supply missing seats, and a closed station misses its check', () => {
  const s = quote(newGame()).next
  get(s, downtown).upgraded = true
  s.trains = 1
  signPledge(s, downtown, 'access')
  advanceDay(s)
  assert.ok(s.hearings[downtown].days[0].caught < 110)
  s.stops.pop()
  s.edges.pop()
  advanceTime(s, 3 * secondsPerDay)
  assert.equal(s.hearings[downtown].days[3], null)
  const rebuilt = quote(read(s)).next
  assert.equal(rebuilt.hearings[downtown].start, 0)
  rebuilt.trains = 7
  advanceTime(rebuilt, 3 * secondsPerDay)
  assert.equal(rebuilt.hearings[downtown].award, 720000)
})

test('FSCJ South has its own four-minute transfer and can settle alongside Downtown', () => {
  let s = quote(newGame()).next
  s.cash = 100000000
  s.metroLevel = 3
  s.trains = 32
  const line = itineraries.southeast
  for (let i = 1; i <= line.indexOf(south); i++) s = quote(s, line[i], line[i - 1]).next
  const before = serviceSample(s, metrics(s), south)
  assert.equal(before.walk, 6)
  assert.equal(meetsPledge(south, 'access', before), false)
  assert.equal(meetsPledge(south, 'frequency', { ...before, interval: 10, left: 0 }), true)
  assert.equal(meetsPledge(south, 'frequency', { ...before, interval: 10.1, left: 0 }), false)
  get(s, south).upgraded = true
  assert.equal(serviceSample(s, metrics(s), south).walk, 3)
  signPledge(s, south, 'access')
  signPledge(s, downtown, 'frequency')
  week(s)
  assert.equal(s.hearings[south].award, 1200000)
  assert.equal(s.hearings[downtown].award, 1800000)
  assert.equal(s.grants, 3000000)
  assert.deepEqual(read(s), s)
})

test('old cities can enroll a built station prospectively, damaged reports cannot trigger a payout', () => {
  const old = quote(newGame()).next
  delete old.hearings
  old.day = 45
  const s = read(old)
  assert.deepEqual(s.hearings, {})
  assert.ok(signPledge(s, downtown, 'access'))
  assert.equal(s.hearings[downtown].start, 45)
  advanceDay(s)
  const saved = structuredClone(s)
  s.hearings[downtown].days[0].caught = 121
  assert.equal(read(s), null)
  s.hearings[downtown] = { ...saved.hearings[downtown], award: 1200000 }
  assert.equal(read(s), null)
  week(saved)
  saved.hearings[downtown].award += 1
  assert.equal(read(saved), null)
})
