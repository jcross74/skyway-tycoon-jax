import { PerspectiveCamera } from 'three'
import { onboard } from './ride.js'
import { reducedLight } from './reduced-light.js'
import { pedestrians } from './hd-people.js'
import { preloadCommuters } from './commuter.js'

// The map camera is kept live behind the follow lens. Exiting a ride, changing
// the angle or picking up a construction tool resumes the exact survey view.
export function passengerLens(w) {
  if (!w.hdActive || w.goal || w.fanShot || !w.perspective?.[w.follow]) return null
  const mode = w.follow
  const car = mode === 'traffic' && w.cars[w.tracking]
  const boat = mode === 'boat' && w.boats[w.tracking]
  const train = mode === 'train' && onboard(w)
  const subject = boat?.boat || train?.model
  if (!subject && !car) return null
  const p = car || subject.position
  const yaw = car ? car.yaw : subject.rotation.y
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const aspect = w.w / w.h
  const lens = (w.passengerCamera ??= new PerspectiveCamera())
  lens.near = car ? 0.35 : 1.2
  lens.far = boat ? 2700 : 1400
  lens.aspect = aspect
  lens.fov = car ? 44 : train ? 42 : 38
  const widen = Math.max(1, 1.38 / aspect)
  const along = widen * (car ? -14.85 : train ? 39 : boat.length * 0.92)
  const side = widen * (car ? 3.38 : train ? 16 : boat.length * (boat.kind === 'sail' ? 2.14 : 1.48))
  const high = car ? 3.95 + (car.grade || 0) * along : train ? 10.8 : boat.kind === 'sail' ? 12 : 6.8
  const offset = car ? 3.5 : 0
  lens.position.set(p.x + along * c + side * s, p.y + high, p.z - along * s + side * c)
  lens.lookAt(
    p.x + offset * c,
    p.y + (car ? 2.06 : train ? 1.5 : boat.kind === 'sail' ? 11.5 : boat.kind === 'taxi' ? 3.5 : 5.8),
    p.z - offset * s,
  )
  lens.updateProjectionMatrix()
  lens.updateMatrixWorld()
  return lens
}

export function wantsDetail(w) {
  // The arrival cut keeps the detailed train and platform while the
  // orthographic supporter camera takes over from passengerLens.
  return (
    !w.low && !w.fallback && !!w.trackState && (w.follow === 'river' || w.scale >= (w.hdActive ? 1.55 : 1.8))
  )
}

export function detailView(w, geo) {
  w.perspective = { traffic: true, boat: true, train: false }
  const compact = reducedLight(w, geo)
  let pending, session, notice, people, loading
  function showLoading() {
    notice = document.createElement('div')
    notice.id = 'detailLoad'
    notice.setAttribute('role', 'status')
    notice.textContent = 'Loading street detail…'
    document.body.append(notice)
  }
  function load() {
    loading = true
    const delay = setTimeout(() => {
      if (wantsDetail(w) && !document.getElementById('boot')) showLoading()
    }, 180)
    return import('./hd-city.js')
      .then(({ detailCity }) => detailCity(w, geo))
      .then((city) => {
        session = city
        w.dirty = true
      })
      .catch((error) => console.warn('Keeping the standard city view.', error))
      .finally(() => {
        loading = false
        w.dirty = true
        clearTimeout(delay)
        notice?.remove()
        notice = null
      })
  }
  return {
    frame: compact.frame,
    async preload(ride = false) {
      compact.prepare()
      if (!wantsDetail(w)) {
        const trainView = w.low && (ride || w.follow === 'river' || (w.follow === 'train' && w.scale >= 4))
        // Direct links should start with the street fleet already assembled.
        // Normal map navigation can still stream it without blocking play.
        const street = w.low && (w.scale >= 2.6 || w.follow === 'river')
        if (street) w.moveTraffic?.(0)
        await Promise.all([
          (trainView || w.scale >= 5 || ride) && preloadCommuters(true),
          trainView && compact.preload(),
          street && w.cityCarsReady,
          street && w.scale >= 5 && w.follow !== 'river' && compact.preloadShops(),
        ])
        return
      }
      const boot = document.getElementById('boot')
      if (boot) boot.lastChild.textContent = 'Loading street detail…'
      w.moveTraffic?.(0)
      pending ??= load()
      await pending
      if (ride) await preloadCommuters(!session)
    },
    prepare() {
      compact.prepare()
      const wanted = wantsDetail(w)
      if (wanted) pending ??= load()
      if (notice) notice.hidden = !wanted
      const active = !!session && wanted
      if (w.hdActive !== active) {
        w.hdActive = active
        w.dirty = true
        w.renderer.shadowMap.needsUpdate = true
        if (!active) session?.update(null)
      }
    },
    update(camera) {
      // Keep both graphic settings on the same cutaway. The stadium
      // canopy crosses the platform sightline during the approach.
      const train = w.follow === 'train' && onboard(w)
      if (
        w.platform === 'stadium' ||
        (camera.isOrthographicCamera &&
          train &&
          (train.stop === 'stadium' ||
            (train.next === 'stadium' && train.secondsToStop < 9) ||
            (train.from === 'stadium' && train.length - train.remaining < 100)))
      )
        w.scene.userData.stadiumDesign?.(w.stadium2028, true)
      if (w.hdActive) session.update(camera)
      // Leave the map materials intact until an in-flight HD load has
      // captured them, even if settings change during the download.
      else if (w.low && w.trackState && !loading) compact.update(camera)
      if (w.trackState) {
        people ??= pedestrians(w, geo)
        people(camera)
      }
    },
    render(camera) {
      return w.hdActive && session.render(camera)
    },
  }
}
