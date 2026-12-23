import test from 'node:test'
import assert from 'node:assert/strict'
import { advice } from '../src/advice.js'
import { briefingPlace, briefingRoute } from '../src/briefing-places.js'
import { bounds, customStop, distance, get, locate, metrics, newGame, proposals } from '../src/game.js'
import { everBank } from '../src/locations.js'
import { stories } from '../src/mayor.js'
import { campuses, corridors } from '../src/metro.js'
import { sights } from '../src/sights.js'

const site = (id) => proposals.find((p) => p.id === id)
const landmark = (id) => sights.find((p) => p.id === id)
const routeIds = (...args) => briefingRoute(...args).map((p) => p.id)

test('each neighborhood story has a named destination even before its construction grant', () => {
  const s = newGame()
  for (const key of Object.keys(stories)) {
    if (key === 'complete') continue
    const place = briefingPlace(s, key)
    assert.ok(place?.name && bounds(place), key)
  }
  assert.equal(distance(briefingPlace(s, 'brooklyn'), site('brooklyn')), 0)
  assert.equal(distance(briefingPlace(s, 'stadium'), locate(everBank)), 0)
  const arena = briefingPlace(s, 'arena')
  assert.ok(distance(arena, landmark('arena')) < 130 && distance(arena, landmark('ballpark')) < 130)
  assert.deepEqual(s, newGame())
})

test('regional stories frame the landmark described in the recording', () => {
  const s = newGame()
  const landmarks = {
    arlington: 'ju',
    regency: 'regency',
    north: 'fscj-north',
    west: 'fscj-kent',
    south: 'fscj-deerwood',
    southeast: 'unf',
    airport: 'airport',
    cecil: 'cecil',
    beaches: 'beaches',
  }
  for (const [story, id] of Object.entries(landmarks)) {
    assert.equal(distance(briefingPlace(s, story), landmark(id)), 0, story)
  }
  for (const id of campuses) {
    assert.equal(briefingPlace(s, 'campuses').id, id)
    s.stops.push(site(id))
  }
  assert.equal(briefingPlace(s, 'campuses'), null)
})

test('site-specific advice follows the proposed or custom stop and citywide speeches stay put', () => {
  const s = newGame()
  const link = { kind: 'link', stop: site('arts') }
  const stop = customStop(s, { x: -1930, z: 1030 })
  assert.equal(distance(briefingPlace(s, 'local', link), link.stop), 0)
  assert.equal(distance(briefingPlace(s, 'upgrade', { kind: 'upgrade', stop }), stop), 0)
  for (const key of ['fleet', 'fares', 'metro', 'victory', 'complete']) {
    assert.equal(briefingPlace(s, key, link), null, key)
  }
})

test('the preview uses the exact quoted origin and destination without changing the city', () => {
  const s = newGame()
  const quote = advice(s, metrics(s), s.stops.at(-1))
  assert.deepEqual(routeIds(s, 'brooklyn', quote), ['lavilla', 'brooklyn'])
  assert.deepEqual(s, newGame())

  const link = { kind: 'link', from: 'jefferson', stop: site('arts') }
  assert.deepEqual(briefingRoute(s, 'local', link), [get(s, 'jefferson'), link.stop])
  assert.deepEqual(briefingRoute(s, 'local', { ...link, from: 'missing' }), [])
  assert.deepEqual(briefingRoute(s, 'brooklyn', link), [])
  s.stops.push(link.stop)
  assert.deepEqual(briefingRoute(s, 'local', link), [])
  for (const key of ['fleet', 'fares', 'metro', 'victory', 'complete', 'upgrade']) {
    assert.deepEqual(briefingRoute(s, key, quote), [], key)
  }
})

test('a pending follow-up starts at the alternate station and ends at the platform outside EverBank', () => {
  const s = newGame()
  s.stops.push(site('eastbay'))
  const visit = { story: 'stadium', from: 'eastbay', pending: true }
  s.visits.push(visit)
  assert.deepEqual(briefingRoute(s, 'victory'), [])
  assert.deepEqual(briefingRoute(s, 'stadium'), [site('eastbay'), site('stadium')])
  visit.pending = false
  assert.deepEqual(briefingRoute(s, 'stadium'), [])
})

test('regional previews follow actual proposed stations and branch from the last open interchange', () => {
  const s = newGame()
  for (const key of Object.keys(corridors)) {
    const path = briefingRoute(s, key)
    assert.ok(path.length >= 2, key)
    assert.equal(path[0], get(s, path[0].id), key)
    assert.equal(path.at(-1), site(briefingPlace(s, key).id), key)
    for (let i = 1; i < path.length; i++) {
      assert.equal(get(s, path[i].id), undefined, key)
      assert.ok(distance(path[i - 1], path[i]) <= 4500, key)
    }
  }
  s.stops.push(site('capper'), site('duval'))
  assert.deepEqual(routeIds(s, 'airport'), ['duval', 'rivercity', 'airport-rd', 'airport'])
  s.stops.push(site('unf'))
  assert.deepEqual(routeIds(s, 'southeast'), ['unf', 'towncenter'])
  s.stops.push(site('towncenter'))
  assert.deepEqual(briefingRoute(s, 'southeast'), [])
})

test('an outlying campus follows its corridor instead of drawing an impossible cross-town link', () => {
  const s = newGame()
  assert.deepEqual(routeIds(s, 'campuses'), ['lavilla', 'uf-lavilla'])
  s.stops.push(...campuses.slice(0, 3).map(site))
  assert.deepEqual(routeIds(s, 'campuses'), routeIds(s, 'arlington'))
  assert.equal(routeIds(s, 'campuses').at(-1), 'ju')
})
