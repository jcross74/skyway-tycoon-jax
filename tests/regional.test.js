import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkGoals,
  commuteWeight,
  customStop,
  get,
  metrics,
  newGame,
  proposals,
  recover,
  survey,
} from '../src/game.js'
import {
  awardStops,
  extensions,
  isCampus,
  levels,
  requiredLevel,
  routeStops,
  unlocked,
  closeServiceDay,
} from '../src/metro.js'
import { regionalCampaign } from './regional-campaign.mjs'
import { terrainBounds, buildBounds } from '../src/mapExtent.js'
import { tiles } from '../src/mapTiles.js'
import { detailTiles } from '../src/fallback.js'
import { statSync } from 'node:fs'

test('a new game can fund all three regional routes, keep a profit and reload without duplicate rewards', () => {
  const { checkpoints, final } = regionalCampaign()
  for (const [name, { tier }] of Object.entries(extensions)) {
    const saved = checkpoints[name]
    assert.equal(saved.metroLevel, tier - 1)
    assert.deepEqual(recover(JSON.stringify(saved)), saved)
    assert.ok(final.completedMetro.includes(name))
    assert.deepEqual(routeStops(final, name), awardStops[name])
    for (const id of awardStops[name]) assert.ok(get(final, id))
  }
  assert.ok(metrics(final).profit > 0)
  assert.equal(final.metroLevel, 6)
  const resumed = recover(JSON.stringify(final))
  assert.deepEqual(resumed, final)
  assert.deepEqual(checkGoals(resumed), [])
  assert.equal(resumed.grants, final.grants)
})
test('new grants need a record day and gross fares, independent of current cash and earlier grants', () => {
  for (const { tier } of Object.values(extensions)) {
    const { riders, fares, grant } = levels[tier]
    const s = { ...newGame(), metroLevel: tier - 1, fare: 0, fareCents: fares * 100 - 1 }
    closeServiceDay(s, riders)
    assert.equal(s.metroLevel, tier - 1)
    s.fare = 2
    closeServiceDay(s, 1)
    assert.equal(s.metroLevel, tier)
    assert.equal(s.grants, grant)
    closeServiceDay(s, riders)
    assert.equal(s.grants, grant)
    const low = { ...newGame(), metroLevel: tier - 1, fareCents: fares * 100 }
    closeServiceDay(low, riders - 1)
    assert.equal(low.metroLevel, tier - 1)
  }
})
test('regional gates apply equally to custom stops, bends and named destinations without gating old sites', () => {
  const { checkpoints } = regionalCampaign()
  for (const [id, { tier }] of Object.entries(extensions)) {
    const p = proposals.find((p) => p.id === id),
      s = checkpoints[id]
    assert.equal(requiredLevel(p), tier)
    assert.ok(!unlocked(s, p))
    assert.ok(unlocked({ ...s, metroLevel: tier }, p))
    for (const [dest, via] of [
      [p, []],
      [customStop(s, p), []],
      [get(s, 'rosa'), [p]],
    ]) {
      const quote = survey(s, 'central', dest, via, 'tunnel', () => false)
      assert.equal(quote.requiredLevel, tier)
      assert.ok(!quote.next)
    }
    for (const stop of s.stops) assert.ok(unlocked(s, stop))
  }
  assert.equal(requiredLevel({ x: -9999, z: 12499 }), 3)
  assert.equal(requiredLevel({ x: 15799, z: -13799 }), 3)
})
test('coastal weekend trips grow as classes ease off, while the airport avoids a commuter bias', () => {
  const { final: s } = regionalCampaign()
  const weekday = metrics({ ...s, day: 3 }).byStop
  const weekend = metrics({ ...s, day: 1 }).byStop
  assert.ok(isCampus(get(s, 'cecil')))
  assert.ok(weekend.cecil < weekday.cecil * 0.55)
  for (const id of ['beaches', 'beaches-town', 'neptune']) assert.ok(weekend[id] > weekday[id] * 1.2)
  assert.equal(commuteWeight(get(s, 'airport')), 0)
})
test('expanded terrain includes all map layers and one matched cover for each tile', () => {
  assert.ok(buildBounds.minX > terrainBounds.minX && buildBounds.maxX < terrainBounds.maxX)
  assert.ok(buildBounds.minZ > terrainBounds.minZ && buildBounds.maxZ < terrainBounds.maxZ)
  for (const file of [
    'city-overview.webp',
    ...tiles.flatMap((t) => ['city-' + t.id + '.webp', 'cover-' + t.id + '.png']),
    ...detailTiles.map((t) => t.id + '.webp'),
  ]) {
    assert.ok(statSync(new URL('../public/' + file, import.meta.url)).size > 0)
  }
})
