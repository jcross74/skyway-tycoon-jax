import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advanceDay,
  checkGoals,
  customStop,
  districts,
  eventIn,
  get,
  metrics,
  milestones,
  newGame,
  proposals,
  recover,
  survey,
  targets,
  trainCost,
} from '../src/game.js'

const site = (id) => proposals.find((p) => p.id === id)
const dry = () => false

// Commit only after checking the same budget a player would see in the survey.
function open(state, from, to) {
  const plan = survey(state, from, site(to), [], 'elevated', dry)
  assert.equal(plan.error, undefined)
  assert.ok(plan.price <= state.cash)
  Object.assign(state, plan.next)
  return checkGoals(state)
}

function addTrain(state) {
  assert.ok(state.cash >= trainCost)
  state.cash -= trainCost
  state.trains++
  return checkGoals(state)
}

function serveAll(state) {
  open(state, 'lavilla', 'brooklyn')
  open(state, 'brooklyn', 'fivepoints')
  open(state, 'rosa', 'eighth')
  open(state, 'sanmarco', 'square')
  open(state, 'fivepoints', 'avondale')
  open(state, 'central', 'arena')
  assert.equal(state.step, 2)
  assert.equal(districts(state).length, 5)
  assert.equal(districts(state).includes('Stadium District'), false)
  return open(state, 'arena', 'stadium')
}

test('the relaunch earns money on the original eight stops', () => {
  const state = newGame()
  const m = metrics(state)
  assert.equal(state.stops.length, 8)
  assert.equal(state.cash, 25_000_000)
  assert.equal(state.trains, 5)
  assert.equal(m.riders, 4867)
  assert.equal(m.capacity, 8000)
  assert.equal(m.profit, m.fares + m.subsidy - m.upkeep - m.running)
  assert.ok(m.profit > 0)
  advanceDay(state)
  assert.equal(state.cash, 25_000_000 + Math.round(m.profit / 30))
  assert.equal(state.earnings, Math.round(m.profit / 30))
  assert.equal(state.day, 1)
})

test('the stadium earns a one-time bonus independent of the milestones', () => {
  const state = newGame()
  const grants = open(state, 'central', 'stadium')
  assert.equal(grants.length, 1)
  assert.equal(grants[0].bonus, true)
  assert.equal(grants[0].reward, 4_000_000)
  assert.equal(state.stadiumGrant, true)
  assert.equal(state.step, 0)
  assert.deepEqual(districts(state), ['Stadium District'])
  const reloaded = recover(JSON.stringify(state))
  assert.deepEqual(checkGoals(reloaded), [])
  assert.equal(reloaded.cash, state.cash)
  assert.equal(reloaded.grants, 4_000_000)
})

test('game days recur every two weeks, with extra demand only at open venues', () => {
  const state = newGame()
  assert.deepEqual(
    [0, 5, 6, 7, 19, 20, 34].map((day) => eventIn({ day })),
    [6, 1, 0, 13, 1, 0, 0],
  )
  assert.deepEqual(metrics({ ...state, day: 6 }), metrics(state))
  open(state, 'central', 'arena')
  assert.ok(metrics({ ...state, day: 6 }).byStop.arena > metrics(state).byStop.arena)
  open(state, 'arena', 'stadium')
  const crowded = metrics({ ...state, day: 6 })
  assert.equal(crowded.riders, crowded.capacity)
  assert.ok(crowded.unserved > metrics(state).unserved)
  while (state.trains < 10) addTrain(state)
  const regular = metrics(state)
  for (let i = 0; i < 6; i++) advanceDay(state)
  const gameDay = metrics(state)
  assert.equal(eventIn(state), 0)
  assert.ok(gameDay.byStop.stadium > regular.byStop.stadium)
  assert.ok(gameDay.byStop.arena > regular.byStop.arena)
  assert.ok(gameDay.profit > regular.profit)
  assert.equal(
    Object.values(gameDay.byStop).reduce((a, b) => a + b),
    gameDay.riders,
  )
  // The record crowd may also earn a regional construction grant.
  const before = state.cash,
    grants = state.grants
  advanceDay(state)
  assert.equal(state.cash - before - (state.grants - grants), Math.round(gameDay.profit / 30))
  assert.deepEqual(metrics(state), regular)
})

test('the network can earn all six districts and win through regular service', () => {
  const state = newGame()
  const rewards = serveAll(state)
  assert.deepEqual(
    rewards.map((g) => g.reward),
    [4_000_000, 8_000_000],
  )
  assert.equal(state.grants, 30_000_000)
  assert.equal(state.step, 3)
  assert.deepEqual(districts(state), targets)
  assert.equal(targets.length, 6)
  assert.equal(milestones(state)[2].goal, 6)
  assert.equal(state.status, 'playing')
  for (let i = 0; i < 6; i++) addTrain(state)
  assert.equal(state.status, 'won')
  assert.equal(state.step, 4)
  assert.ok(metrics(state).riders >= 15000)
  assert.ok(metrics(state).profit > 0)
  assert.deepEqual(checkGoals(state), [])
  const snapshot = structuredClone(state)
  advanceDay(state)
  assert.deepEqual(state, snapshot)
  assert.deepEqual(recover(JSON.stringify(state)), state)
})

test('the final milestone requires profit and can be reached on game day', () => {
  const state = newGame()
  serveAll(state)
  const unprofitable = { ...state, trains: 40, fare: 0 }
  assert.ok(metrics(unprofitable).riders > 15000)
  assert.ok(metrics(unprofitable).profit < 0)
  assert.deepEqual(checkGoals(unprofitable), [])
  assert.equal(unprofitable.status, 'playing')
  while (state.trains < 10) addTrain(state)
  assert.equal(state.status, 'playing')
  for (let i = 0; i < 6; i++) {
    advanceDay(state)
    checkGoals(state)
  }
  assert.equal(eventIn(state), 0)
  assert.equal(state.status, 'won')
})

test('a cash deficit ends the run and a fresh game resets the account', () => {
  const state = newGame()
  state.fare = 0
  // Excess capacity with no fares creates a real operating deficit.
  while (state.cash >= trainCost) addTrain(state)
  assert.equal(state.cash, 0)
  assert.equal(state.status, 'playing')
  advanceDay(state)
  assert.equal(state.status, 'lost')
  assert.ok(state.cash < 0)
  const snapshot = structuredClone(state)
  advanceDay(state)
  assert.deepEqual(checkGoals(state), [])
  assert.deepEqual(state, snapshot)
  assert.equal(newGame().status, 'playing')
  assert.equal(newGame().cash, 25_000_000)
})

test('a route preview preserves the current network and prices river crossings', () => {
  const state = newGame()
  const snapshot = structuredClone(state)
  const dest = site('brooklyn')
  const wet = (p) => p.z < dest.z - 50
  const quote = (type, water) => survey(state, 'lavilla', dest, [], type, water)
  const bridge = quote('elevated', wet)
  const tunnel = quote('tunnel', wet)
  assert.ok(bridge.price > tunnel.price)
  assert.ok(tunnel.price > quote('elevated', dry).price)
  assert.equal(bridge.next.cash, state.cash - bridge.price)
  assert.deepEqual(bridge.metrics, metrics(bridge.next))
  assert.deepEqual(state, snapshot)
  assert.ok(quote('tunnel', () => true).error)
  assert.ok(survey(state, 'central', get(state, 'johnson'), [], 'elevated', dry).error)
  assert.ok(survey(state, 'rosa', site('avondale'), [], 'elevated', dry).error)
  const reserved = customStop(state, { x: site('stadium').x + 50, z: site('stadium').z })
  assert.match(survey(state, 'central', reserved, [], 'elevated', dry).error, /Stadium/)
})

test('invalid saves restart safely', () => {
  const state = newGame()
  assert.deepEqual(recover('not json'), state)
  assert.deepEqual(recover(JSON.stringify({ ...state, cash: null })), state)
  assert.deepEqual(recover(JSON.stringify({ ...state, stadiumGrant: 'true' })), state)
})

test('East Bay Street adds hotel, marina and weekday office trips separately from the stadium', () => {
  const state = newGame()
  open(state, 'central', 'eastbay')
  assert.equal(state.stadiumGrant, false)
  assert.equal(districts(state).includes('Stadium District'), false)
  const rides = (day) => metrics({ ...state, day }).byStop.eastbay
  assert.ok(rides(0) > rides(1))
  assert.ok(rides(6) > rides(0))
  open(state, 'eastbay', 'stadium')
  assert.ok(state.stadiumGrant)
})

test('the stadium grant survives removing and rebuilding the terminus', () => {
  const s = newGame()
  open(s, 'central', 'stadium')
  s.edges.pop()
  s.stops.pop()
  const reloaded = recover(JSON.stringify(s))
  assert.ok(reloaded.stadiumGrant)
  open(reloaded, 'central', 'stadium')
  assert.equal(reloaded.grants, 4000000)
})
