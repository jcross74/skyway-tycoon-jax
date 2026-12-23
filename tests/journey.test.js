import assert from 'node:assert/strict'
import test from 'node:test'
import { career, recognition } from '../src/career.js'
import { signPledge } from '../src/council.js'
import { advanceDay, checkGoals, newGame, proposals, recover, survey, trainCost } from '../src/game.js'
import { arrivalTitles, nextLine, onboard, rideStop } from '../src/ride.js'
import { makeService, servicePose } from '../src/world.js'

const plan = (s, from, to) => survey(s, from, proposals.find(p => p.id === to), [], 'elevated', () => false)
const reload = s => recover(JSON.stringify(s), () => null)
const stamps = s => career(s).earned.map(item => item.name)

test('the first confirmed stretch earns Dispatcher, without replaying the promotion after loading', () => {
  const s = newGame()
  const before = career(s)
  assert.equal(before.title, 'Station agent')
  assert.equal(before.level, 1)
  assert.equal(before.remaining, 1)
  assert.deepEqual(before.earned, [])
  const { next } = plan(s, 'lavilla', 'brooklyn')
  assert.deepEqual(career(s), before, 'A survey preview cannot award a stamp')
  const after = career(next)
  const notice = recognition(before, after)
  assert.equal(notice.stamp.name, 'First tracks')
  assert.equal(notice.promotion, 'Level 2 · Dispatcher')
  assert.equal(after.remaining, 2)
  const saved = reload(next)
  assert.deepEqual(career(saved), after)
  assert.equal(recognition(after, career(saved)), null)
  assert.equal(saved.cash, next.cash)
  assert.equal(saved.grants, next.grants)
})

test('city milestones combine into one notice per build and remain earned after the campaign', () => {
  let s = newGame()
  function build(from, to) {
    const before = career(s)
    s = plan(s, from, to).next
    checkGoals(s)
    return recognition(before, career(s))
  }
  build('lavilla', 'brooklyn')
  assert.equal(build('brooklyn', 'fivepoints'), null)
  const third = build('rosa', 'eighth')
  assert.equal(third.caption, 'Rush hour and 1 more')
  assert.equal(third.promotion, 'Level 3 · Line supervisor')
  assert.deepEqual(stamps(s), ['First tracks', 'Rush hour', 'Branching out'])
  build('sanmarco', 'square')
  build('fivepoints', 'avondale')
  build('central', 'arena')
  const stadium = build('arena', 'stadium')
  assert.equal(stadium.caption, 'Game day and 1 more')
  assert.equal(stadium.promotion, '')
  assert.deepEqual(stamps(s).slice(-2), ['Game day', 'Six for six'])
  const before = career(s)
  s.trains += 6
  s.cash -= 6 * trainCost
  checkGoals(s)
  assert.equal(s.status, 'won')
  assert.equal(recognition(before, career(s)).promotion, 'Level 4 · Operations chief')
  assert.equal(stamps(s).at(-1), 'In the black')
  // The regional route suite covers construction. Here we read the completion ledger.
  s.completedMetro = ['campuses', 'airport', 'beaches']
  const director = career(reload(s))
  assert.deepEqual(director.earned.slice(-3).map(item => item.name), [
    'Campus pass', 'Cleared for takeoff', 'Atlantic sunrise',
  ])
  assert.equal(director.title, 'Skyway director')
  assert.equal(director.remaining, 0)
})

test('Good neighbor appears only once the council pays a grant', () => {
  for (const fare of [2, 1.75]) {
    const city = plan(newGame(), 'lavilla', 'brooklyn').next
    city.fare = fare
    assert.ok(signPledge(city, 'brooklyn', 'shifts'))
    const before = career(city)
    assert.deepEqual(stamps(city), ['First tracks'])
    for (let day = 0; day < 7; day++) advanceDay(city)
    const notice = recognition(before, career(reload(city)))
    if (fare === 2) assert.equal(notice, null)
    else assert.equal(notice.stamp.name, 'Good neighbor')
  }
})

test('a river crossing reports distance to the correct bank in both directions', () => {
  const service = makeService(newGame(), ['central', 'sanmarco'])
  const { dwell, travel, length, ramp } = service.hops[0]
  for (const [offset, from, next] of [[0, 'central', 'sanmarco'], [service.time, 'sanmarco', 'central']]) {
    const at = t => servicePose(service, offset + dwell + t)
    const boarding = at(-1)
    assert.equal(rideStop(boarding), from)
    assert.equal(boarding.speed, 0)
    assert.equal(at(travel + 1).speed, 0)
    assert.equal(rideStop(at(travel + 1)), next)
    assert.ok(Math.abs(at(ramp / 2).speed - 9.5) < 1e-8)
    const middle = at(travel / 2)
    assert.equal(middle.from, from)
    assert.equal(middle.next, next)
    assert.equal(middle.length, length)
    assert.equal(middle.speed, 19)
    assert.ok(Math.abs(middle.remaining - length / 2) < 1e-8)
    assert.equal(rideStop(middle), from, 'Keep the origin title until approaching the far bank')
    assert.equal(rideStop({ ...middle, remaining: 266 }), from)
    assert.equal(rideStop({ ...middle, remaining: 265 }), next)
    const approach = at(travel - ramp)
    assert.ok(approach.remaining > 0 && approach.remaining < 265)
    assert.equal(rideStop(approach), next)
  }
})

test('short trips switch area at halfway and station dwell takes priority', () => {
  const train = { from: 'lavilla', next: 'jefferson', length: 480 }
  assert.equal(rideStop({ ...train, remaining: 241 }), 'lavilla')
  assert.equal(rideStop({ ...train, remaining: 240 }), 'jefferson')
  assert.equal(rideStop({ ...train, remaining: 0, stop: 'lavilla' }), 'lavilla')
})

test('next line skips duplicate services, wraps and stays aboard a single line', () => {
  const north = {}, south = {}
  const world = { trains: [north, north, south, south].map(line => ({ line })), rideIndex: 0 }
  world.rideIndex = nextLine(world)
  assert.equal(world.rideIndex, 2)
  assert.equal(onboard(world).line, south)
  assert.equal(nextLine(world), 0)
  world.trains = world.trains.slice(0, 2)
  assert.equal(onboard(world), world.trains[0], 'A smaller fleet falls back to the first train')
  world.rideIndex = 1
  assert.equal(nextLine(world), 1)
})

test('entering the stadium district gets one title per crossing, with a special on home dates', () => {
  const labels = { span:{}, strong:{}, small:{} }
  const element = { hidden:true, querySelector:name => labels[name], getAnimations:() => [] }
  const show = arrivalTitles(element)
  const s = { day:6, stops:[...newGame().stops, ...proposals] }
  const train = { model:{ visible:true }, stop:'central' }
  show(s, train, true, 0, true)
  assert.equal(labels.span.textContent, 'Now boarding')
  train.stop = 'arena'
  show(s, train, true, 5000, true)
  assert.equal(labels.strong.textContent, 'Stadium District')
  assert.match(labels.small.textContent, /Jaguars/)
  train.stop = 'stadium'
  show(s, train, true, 10000, true)
  assert.ok(element.hidden, 'Another stop in the same neighborhood should stay quiet')
  train.stop = 'central'
  show(s, train, true, 16000, true)
  assert.equal(labels.strong.textContent, 'Downtown')
  s.day++
  train.stop = 'stadium'
  show(s, train, true, 22000, true)
  assert.equal(labels.span.textContent, 'Now entering')
  assert.match(labels.small.textContent, /Daily’s Place/)
  assert.match(labels.small.textContent, /Four Seasons Hotel/)
})
