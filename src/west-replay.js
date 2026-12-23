import { get, serviceClock } from './game.js'
import { parkNetwork, replayPlayer } from './route-replay.js'
import { westLine, westStops, westTimes } from './west-line.js'
import { westCamera, westScenes } from './west-camera.js'

export function westReplay(w, geo, { start, resetAudio, exit }) {
  const { city, planner } = westLine(geo, w.isWater)
  const restore = parkNetwork(w)
  const startClock = city.elapsed
  Object.assign(w, {
    planner,
    clock: startClock,
    homeGame: false,
    platform: null,
    boardCutaway: false,
    fanShot: null,
    follow: 'train',
  })
  w.rebuild(city)
  w.rideIndex = w.trains.findIndex((t) => t.service.stops.has('avondale'))
  const train = w.trains[w.rideIndex]
  const { offset, when, duration } = westTimes(train.service)
  // Shift the entire fleet on this line together. Passing trains keep
  // their regular separation even when jumping to a later station.
  const shift = offset - startClock - train.offset
  for (const unit of w.trains) if (unit.service === train.service) unit.offset += shift
  w.update(0, 0)
  const jumps = {
    Stations: westStops.map((id) => [get(city, id).name, Math.max(0, when(id) - 3)]),
    Landmarks: westScenes(when)
      .filter(([, , shot]) => Array.isArray(shot))
      .map(([t, name]) => [name, t + 2.5]),
  }
  return replayPlayer(w, {
    city,
    train,
    start,
    startClock,
    resetAudio,
    exit,
    restore,
    full: true,
    duration,
    jumps,
    setup(title) {
      const lens = westCamera(w, train, city, when, title)
      return {
        camera(view) {
          w.closeUp(train.model.position, train.model.rotation.y, true)
          if (w.low && view === 'aerial') {
            w.scale *= 0.35
            w.apply()
          }
          w.dirty = true
        },
        update(step, time, night, view) {
          // Keep the whole ride within Saturday trading hours. The track
          // clock, audio, passengers and traffic run at real speed.
          city.elapsed = startClock + (6 * time) / duration
          w.minutes = serviceClock(city).minutes
          w.kismetMinutes = night ? 1200 : w.minutes
          w.update(step, step ? 1 : 0)
          lens(time, view)
        },
      }
    },
  })
}
