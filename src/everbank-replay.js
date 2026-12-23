import { bayCamera } from './bay-camera.js'
import { eventIn, gameTraffic, newGame, pregameArrival, proposals, serviceClock, survey } from './game.js'
import { cityPlanner } from './routing.js'
import { dwell } from './passengers.js'
import { stadiumOverview, updateScoreboards } from './scoreboard.js'
import { parkNetwork, replayPlayer } from './route-replay.js'

const arrivalLead = 14

export function everbankReplay(w, geo, { start, resetAudio, exit, full = false, preview = false }) {
  const base = newGame()
  const site = proposals.find((stop) => stop.id === 'stadium')
  const planner = cityPlanner(geo, base, w.isWater)
  const { next: city } = survey(base, 'central', site, [], 'elevated', w.isWater, planner)
  city.day += eventIn(city)
  const startClock = pregameArrival - arrivalLead
  city.elapsed = startClock
  const restore = parkNetwork(w)
  w.planner = planner
  w.clock = city.elapsed
  w.rebuild(city)
  w.rideIndex = w.trains.findIndex(
    (t) => !t.stop && t.next === 'stadium' && Math.abs(t.secondsToStop - arrivalLead) < 0.01,
  )
  const train = w.trains[w.rideIndex]
  // Time an emptying return service to meet the special over East Bay.
  // Use a second real fleet unit on its own guideway and timetable.
  const returning = w.trains.find((t) => t !== train && t.line === train.line)
  returning.offset = train.service.stops.get('stadium') + dwell + arrivalLead - 3.3 - w.clock
  const bayYaw = Math.atan(Math.tan(train.model.rotation.y)) + Math.PI
  const hop = train.service.hops.find((h) => h.start === 'stadium' && h.end === 'central')
  const lead = full ? hop.travel + hop.dwell : arrivalLead
  const duration = lead + 4
  // Move the timetable back to Central, preserving the timed meet and
  // the same pregame lighting and dispatch as the short arrival replay.
  if (full) for (const t of w.trains) t.offset -= lead - arrivalLead
  w.update(0, 0)
  // Keep the hotel beyond the roadway as the two trains pass. Ease around
  // the northbound bend so the opening doors face the viewer on arrival.
  const platformYaw = w.stations.get('stadium').rotation.y
  function rideYaw(time) {
    const u = w.reduce ? 0 : Math.max(0, Math.min(1, (time - (lead - arrivalLead) - 3) / 6))
    return bayYaw + (platformYaw - bayYaw) * u * u * (3 - 2 * u)
  }

  return replayPlayer(w, {
    city,
    train,
    start,
    startClock,
    resetAudio,
    exit,
    restore,
    full,
    preview,
    duration,
    cleanup: () => updateScoreboards(w, false),
    // Without the intercom, place the same 3.65 s response just before arrival.
    silentCue(time) {
      const elapsed = time - (lead - 1.5 - 3.65)
      return elapsed >= -2 && elapsed < 3.65 ? { elapsed, duration: 3.65 } : null
    },
    setup(title) {
      const lens = full && bayCamera(w, train, title)
      return {
        camera(view, time) {
          w.platform = view === 'platform' ? 'stadium' : null
          w.boardCutaway = view === 'boards' && !w.low
          w.follow = view === 'train' || view === 'tour' ? 'train' : false
          if (view === 'boards' || view === 'venue') w.fly(stadiumOverview(w), true)
          else if (w.platform) {
            const station = w.stations.get('stadium')
            w.closeUp(station.position, station.rotation.y, true)
          } else w.closeUp(train.model.position, rideYaw(time), true)
        },
        update(step, time, night, angle) {
          city.elapsed = time < lead ? startClock + (time * arrivalLead) / lead : pregameArrival + time - lead
          w.homeGame = true
          w.minutes = serviceClock(city).minutes
          w.kismetMinutes = night ? 1200 : w.minutes
          w.gameTraffic = gameTraffic(city)
          if (w.follow === 'train' && !w.fallback && w.rotation !== rideYaw(time) - 0.4) {
            w.rotation = rideYaw(time) - 0.4
            w.apply()
          }
          w.update(step, step ? 1 : 0)
          if (full) lens(time, angle)
        },
      }
    },
  })
}
