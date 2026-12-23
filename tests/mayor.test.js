import test from 'node:test'
import assert from 'node:assert/strict'
import { checkGoals, customStop, metrics, newGame, proposals, recover, survey } from '../src/game.js'
import { letters } from '../src/letters.js'
import { levels } from '../src/metro.js'
import { briefings, stories, visitLink, recordVisit, nextStory } from '../src/mayor.js'

const dry = () => false
const site = (id) => proposals.find((p) => p.id === id)
const build = (s, from, stop) => survey(s, from, stop, [], 'elevated', dry).next

test('the first ceremony follows a real grant, offers an unserved district and leaves the budget alone', () => {
  const brooklyn = build(newGame(), 'lavilla', site('brooklyn'))
  const s = build(brooklyn, 'brooklyn', site('fivepoints'))
  const before = metrics(s).riders
  s.stops.at(-1).upgraded = true
  const [{ reward }] = checkGoals(s)
  const cash = s.cash
  recordVisit(s, metrics(s).riders, before, reward, dry)
  const visit = s.visits[0]
  assert.deepEqual(visit, {
    riders: 7500,
    story: 'avondale',
    from: 'fivepoints',
    grant: 8000000,
    pending: true,
  })
  assert.equal(visitLink(s, visit).stop.id, 'avondale')
  assert.equal(s.cash, cash)
  assert.deepEqual(recover(JSON.stringify(s)), s)
  visit.pending = false
  recordVisit(s, 7000, 0, 0, dry)
  recordVisit(s, 8000, 0, 0, dry)
  assert.equal(s.visits.length, 1)
  assert.equal(newGame().visits.length, 0)
})

test('one visit per threshold, including a single visit when a spike crosses several', () => {
  const s = newGame()
  for (const tier of levels.slice(1)) {
    recordVisit(s, tier.riders - 1, 0, 0, dry)
    const count = s.visits.length
    recordVisit(s, tier.riders, 0, 0, dry)
    assert.equal(s.visits.length, count + 1)
    assert.equal(s.visits.at(-1).riders, tier.riders)
    assert.ok(stories[s.visits.at(-1).story])
    s.visits.at(-1).pending = false
  }
  assert.deepEqual(
    s.visits.slice(-3).map((v) => v.story),
    ['airport', 'cecil', 'beaches'],
  )
  assert.equal(s.metroLevel, 0)
  assert.equal(s.grants, 0)
  const spike = newGame()
  recordVisit(spike, 16000, 6000, 0, dry)
  assert.deepEqual(
    spike.visits.map((v) => v.riders),
    [15000],
  )
  const legacy = newGame()
  delete legacy.visits
  assert.deepEqual(recover(JSON.stringify(legacy)).visits, [])
  const oldCity = recover(JSON.stringify(legacy))
  recordVisit(oldCity, 8300, 8800, 0, dry)
  assert.equal(oldCity.visits.length, 0)
})

test('alternate stations count, impossible links are skipped and no service is proposed twice', () => {
  const start = newGame()
  const { x, z } = site('brooklyn')
  const s = build(start, 'lavilla', customStop(start, { x: x + 60, z }))
  const first = nextStory(s, 1, dry)
  assert.equal(first.story, 'fivepoints')
  assert.equal(first.from, s.stops.at(-1).id)
  assert.notEqual(nextStory(s, 1, (p) => p === site('fivepoints')).story, 'fivepoints')
  s.visits.push(first)
  assert.notEqual(nextStory(s, 2, dry).story, 'fivepoints')
})

test('every expansion, operating decision and victory has a distinct mayor transcript', () => {
  for (const id of [...letters.map((letter) => letter.id), 'arena', 'complete']) {
    assert.ok(Object.hasOwn(stories, id), id)
    assert.equal(briefings[id], stories[id])
  }
  for (const kind of ['local', 'fleet', 'upgrade', 'fares', 'metro', 'victory']) {
    assert.ok(Object.hasOwn(briefings, kind), kind)
  }
  for (const [key, text] of Object.entries(briefings)) {
    assert.match(key, /^[a-z]+$/)
    assert.match(text, /\S/, key)
  }
  assert.equal(new Set(Object.values(briefings)).size, Object.keys(briefings).length)
})
