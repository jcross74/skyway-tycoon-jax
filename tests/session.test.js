import assert from 'node:assert/strict'
import test from 'node:test'
import { get, newGame, proposals, survey, trainCost } from '../src/game.js'
import { bindInput } from '../src/input.js'
import { draftForPanel, loadSession, saveSession } from '../src/session.js'
import { rememberPlan } from '../src/trackEditor.js'

function memory() {
  const entries = new Map()
  return { localStorage: {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  } }
}

const defaults = () => ({
  sound: true, voice: true, residentVoice: true, intercom: true, volume: 50,
  title: false, storage: true, saved: false,
})

test('a broken preference entry cannot disable a valid city save', () => {
  for (const value of ['{', 'null', '[]', '"old"']) {
    const host = memory()
    const city = newGame()
    city.day = 17
    host.localStorage.setItem('skyway.city.v1', JSON.stringify(city))
    host.localStorage.setItem('skyway.settings', value)
    const u = defaults()
    const restored = loadSession(u, host)
    assert.equal(restored.day, 17)
    assert.equal(u.volume, 50)
    assert.ok(u.storage && u.saved)
    restored.day++
    saveSession(restored, u, host)
    assert.equal(loadSession(defaults(), host).day, 18)
    assert.equal(JSON.parse(host.localStorage.getItem('skyway.settings')).volume, 50)
  }
})

test('preferences retain old mute choices and stay within the volume controls', () => {
  const host = memory()
  for (const [volume, expected] of [[-10, 0], [130, 100], ['80', 50], [75, 75]]) {
    const u = defaults()
    host.localStorage.setItem('skyway.settings', JSON.stringify({ sound: false, volume }))
    loadSession(u, host)
    assert.equal(u.volume, expected)
    assert.deepEqual([u.voice, u.residentVoice, u.intercom], [false, false, false])
  }
})

test('only an active city enables Continue when browser storage is blocked or full', () => {
  for (const host of [
    { get localStorage() { throw Error('denied') } },
    { localStorage: { getItem: () => null, setItem() { throw Error('full') } } },
  ]) {
    const u = { ...defaults(), title: true }
    const city = loadSession(u, host) ?? newGame()
    saveSession(city, u, host)
    assert.equal(u.saved, false)
    u.title = false
    saveSession(city, u, host)
    assert.equal(u.storage, false)
    assert.equal(u.saved, true)
    u.title = true
    saveSession(city, u, host)
    assert.equal(u.saved, true)
  }
})

test('a Brooklyn draft keeps bends, undo, hearing and camera through multiple panels', () => {
  const city = newGame()
  const from = get(city, 'lavilla')
  const end = proposals.find(stop => stop.id === 'brooklyn')
  const u = {
    panel: 'build', origin: from.id, end, via: [], type: 'tunnel', edits: [],
    hearingTarget: end.id, projectHearing: 'brooklyn', planningRoute: 'riverside',
  }
  const w = { x: 25, z: 47, scale: .4, rotation: .2, pitch: .76, goal: { x: 90 } }
  const quote = p => survey(city, p.origin, p.end, p.via, p.type, () => false)
  rememberPlan(u)
  u.via.push({ x: from.x + 140, z: from.z + 165 })
  u.quote = quote(u)
  assert.ok(u.quote.next)
  const draft = draftForPanel(u, w, 'money')
  assert.deepEqual(draft.camera, { x: 90, z: 47, scale: .4, rotation: .2, pitch: .76 })
  assert.equal(draft.plan.hearingTarget, 'brooklyn')
  assert.equal(draft.plan.projectHearing, 'brooklyn')
  assert.equal(draft.plan.planningRoute, 'riverside')
  assert.equal(draft.plan.type, 'tunnel')
  assert.ok(!('quote' in draft.plan))
  const away = { panel: 'money', returnDraft: draft }
  for (const panel of ['trains', 'lines', 'goals', 'metro', 'station']) {
    assert.equal(draftForPanel(away, {}, panel), draft)
    away.panel = panel
  }
  city.trains++
  city.cash -= trainCost
  const revised = quote(draft.plan)
  assert.equal(revised.price, u.quote.price)
  assert.equal(revised.next.trains, city.trains)
  assert.equal(revised.next.cash, city.cash - revised.price)
  assert.deepEqual(revised.edge.via, u.via)
  assert.deepEqual(draft.plan.edits.at(-1).via, [])
  assert.equal(draftForPanel(away, w, 'build'), null)
  assert.equal(draftForPanel(away, w, null), null)
  assert.equal(draftForPanel({ ...u, end: null, via: [], edits: [] }, w, 'goals'), null)
})

test('Space activates keyboard-focused controls and pauses after pointer interaction', t => {
  const keys = [], events = {}, classes = new Set()
  const control = { style: {}, addEventListener() {} }
  const originalWindow = globalThis.window
  const originalDocument = globalThis.document
  t.after(() => {
    if (originalWindow) globalThis.window = originalWindow
    else delete globalThis.window
    if (originalDocument) globalThis.document = originalDocument
    else delete globalThis.document
  })
  globalThis.window = { addEventListener: (key, callback) => { events[key] = callback } }
  globalThis.document = {
    querySelector: selector => ['#ink', '#markers'].includes(selector) ? control : null,
    getElementById: () => null,
    addEventListener: window.addEventListener,
    body: { classList: {
      add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
    } },
  }
  const u = { tool: 'build', panel: 'build' }
  bindInput({}, u, key => keys.push(key))
  function press(key, tag = 'button') {
    let prevented = false
    const target = { matches: selector => selector.includes(tag + ':focus-visible') }
    events.keydown({ key, target, preventDefault() { prevented = true } })
    return prevented
  }
  events.pointerdown()
  assert.equal(press(' '), true)
  assert.equal(press(' '), true)
  press('Tab')
  assert.equal(press(' '), false)
  assert.equal(press(' ', 'summary'), false)
  assert.equal(press(' ', 'body'), true)
  u.modal = 'menu'
  events.pointerdown()
  assert.equal(press(' '), false)
  assert.deepEqual(keys, ['pause', 'pause', 'pause'])
})
