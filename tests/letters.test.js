import test from 'node:test'
import assert from 'node:assert/strict'
import { checkGoals, customStop, get, newGame, proposals, recover, survey, targets } from '../src/game.js'
import {
  connected,
  letterFor,
  letters,
  localLetter,
  localStop,
  placeName,
  requestState,
} from '../src/letters.js'
import { awardStops, corridors, itineraries, levels } from '../src/metro.js'

const site = (id) => proposals.find((p) => p.id === id)
const regional = letters.filter((entry) => !entry.place)

function build(s, from, to) {
  const dest = typeof to === 'string' ? site(to) : to
  const plan = survey(s, from, dest, [], 'elevated', () => false)
  assert.equal(plan.error, undefined, dest.id)
  Object.assign(s, plan.next)
  checkGoals(s)
  return plan.dest
}

test('each neighborhood and regional grant starts with a distinct unanswered letter', () => {
  const s = newGame()
  const local = letters.filter((entry) => entry.place)
  assert.deepEqual(local.map(placeName).sort(), [...targets].sort())
  assert.deepEqual(regional.map((entry) => entry.id).sort(), Object.keys(awardStops).sort())
  for (const entry of letters) {
    assert.equal(letterFor(entry.id), entry)
    assert.equal(connected(s, entry), false)
    assert.ok(entry.sender && entry.subject && entry.request && entry.reply)
    if (entry.place) {
      assert.equal(localLetter(site(entry.id)), entry)
      assert.equal(localStop(s, entry), undefined)
    } else assert.equal(placeName(entry), corridors[entry.id])
  }
  assert.equal(requestState(s).done, 0)
  assert.equal(requestState(s).regional, 0)
})

test('alternate and custom stations count once per neighborhood, including after reload', () => {
  const s = newGame()
  const riverside = letterFor('fivepoints')
  const arts = build(s, 'lavilla', 'arts')
  assert.equal(localLetter(arts), riverside)
  assert.equal(connected(s, riverside), true)
  build(s, 'arts', 'fivepoints')
  assert.equal(requestState(s).done, 1)
  const custom = build(s, 'rosa', customStop(s, site('main')))
  const restored = recover(JSON.stringify(s))
  assert.equal(localStop(restored, riverside).id, arts.id)
  assert.equal(localStop(restored, letterFor('main')).id, custom.id)
  assert.equal(requestState(restored).done, 2)
})

test('the concessions crew needs EverBank, even with other Stadium District service', () => {
  const s = newGame()
  const letter = letterFor('stadium')
  for (const id of ['arena', 'eastbay']) {
    const stop = build(s, 'central', id)
    assert.equal(localLetter(stop), undefined)
    assert.equal(localStop(s, letter), undefined)
    assert.equal(connected(s, letter), false)
  }
  const stadium = build(s, 'arena', 'stadium')
  assert.equal(localLetter(stadium), letter)
  assert.equal(localStop(s, letter), stadium)
  assert.equal(connected(s, letter), true)
})

test('regional replies arrive with the corresponding grants and survive a save without a letter log', () => {
  const s = { ...newGame(), cash: 500_000_000, metroLevel: levels.length - 1 }
  const routes = ['north', 'west', 'south', 'arlington', 'southeast', 'airport', 'cecil', 'beaches']
  for (const route of routes) {
    const line = itineraries[route]
    for (let i = 1; i < line.length; i++) {
      if (get(s, line[i])) continue
      build(s, line[i - 1], line[i])
      for (const entry of regional) {
        assert.equal(connected(s, entry), s.completedMetro.includes(entry.id), entry.id + ' at ' + line[i])
      }
    }
  }
  build(s, 'sanmarco', 'square')
  build(s, 'lavilla', 'uf-lavilla')
  assert.equal(requestState(s).done, targets.length)
  assert.equal(requestState(s).regional, regional.length - 1)
  const chapter = requestState(s).chapter
  build(s, 'rosa', 'waters')
  const restored = recover(JSON.stringify(s))
  assert.equal(requestState(restored).regional, regional.length)
  assert.notEqual(requestState(restored).chapter, chapter)
  assert.ok(letters.every((entry) => connected(restored, entry)))
})
