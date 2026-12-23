import { activationThreshold, commuteDemand, downtown, stadiumCenter } from './commuters.js'

// Use the approach closest to the downtown core as the inbound destination.
// The Fuller Warren bends away from the core, so compare its endpoints rather
// than switching a car's direction classification as it goes around the bend.
const distance = ([x, z], target) => Math.hypot(x - target.x, z - target.z)

function position(car) {
  const { route, dir, lane } = car
  let d = car.offset
  for (const { a, b, length, lanes, width } of route) {
    if (d > length) {
      d -= length
      continue
    }
    const dx = (b[0] - a[0]) / length,
      dz = (b[1] - a[1]) / length
    const across = ((lane + 0.5) / lanes - 0.5) * (width - 4)
    car.x = a[0] + dx * d + dz * across
    car.z = a[1] + dz * d - dx * across
    car.y = a[2] + ((b[2] - a[2]) * d) / length + 0.08
    car.yaw = -Math.atan2(dz * dir, dx * dir)
    car.grade = Math.atan2(dir * (b[2] - a[2]), length)
    break
  }
}

// Join the actual road decks, keeping the two Acosta carriageways separate.
export function bridgeTraffic(spans) {
  const routes = []
  for (const part of spans) {
    const prev = routes.find((r) => r.at(-1).b === part.a)
    const next = routes.find((r) => r[0].a === part.b)
    if (prev) prev.push(part)
    else if (next) next.unshift(part)
    else routes.push([part])
  }
  const cars = [],
    extras = [],
    fans = []
  for (const route of routes) {
    const total = route.reduce((acc, r) => acc + r.length, 0)
    const { lanes, singleDirection, a } = route[0]
    const b = route.at(-1).b
    const towardCore = distance(a, downtown) < distance(b, downtown) ? -1 : 1
    // Only Hart and Mathews have an approach in the Stadium District.
    const start = distance(a, stadiumCenter),
      end = distance(b, stadiumCenter)
    const towardStadium = Math.min(start, end) > 750 ? 0 : start < end ? -1 : 1
    for (let lane = 0; lane < lanes; lane++) {
      const dir = singleDirection ? (a[0] < -600 ? 1 : -1) : lane < lanes / 2 ? 1 : -1
      const speed = (lanes === 8 ? 24 : singleDirection ? 17 : a[0] < 1000 ? 12 : 21) + lane * 0.38
      const count = Math.round(total / (lanes === 8 ? 104 : 82))
      const offsetAt = (i) => (total * (i + 0.5 + 0.31 * Math.sin(i * 6.7 + lane * 13.7))) / count
      for (let i = 0; i < count; i++) {
        const offset = offsetAt(i)
        const car = {
          dir,
          lane,
          speed,
          offset,
          route,
          total,
          inbound: dir === towardCore,
          road: 'bridge',
          visible: true,
        }
        cars.push(car)
        // Leave room for fans even when the afternoon commute has filled
        // every regular slot. All cars in a lane run at the same speed.
        const next = i + 1 === count ? offsetAt(0) + total : offsetAt(i + 1)
        const gap = next - offset
        const split = towardStadium !== 0 && gap > 66
        const reserve = {
          ...car,
          offset: (offset + gap / (split ? 3 : 2)) % total,
          stadiumDirection: dir * towardStadium,
          visible: false,
          threshold: activationThreshold(extras.length),
        }
        extras.push({ ...reserve, commuter: true })
        if (split) {
          fans.push({
            ...reserve,
            fanOnly: true,
            offset: (offset + (2 * gap) / 3) % total,
            threshold: 1 - reserve.threshold,
          })
        }
      }
    }
  }
  cars.push(...extras, ...fans)
  for (const car of cars) position(car)

  const demand = commuteDemand()
  return {
    cars,
    update(dt, peak = null, reset = false, inView, gameTraffic = 0) {
      if (!demand.update(dt, peak, reset)) return
      for (const car of cars) {
        if (car.commuter || car.fanOnly) {
          const commute = car.fanOnly ? 0 : car.inbound ? demand.inbound : demand.outbound
          const volume = Math.max(commute, gameTraffic * car.stadiumDirection)
          const wanted = !!car.tracked || car.threshold < volume
          if (car.visible !== wanted && (reset || !inView?.(car))) car.visible = wanted
        }
        car.offset = (car.offset + ((dt * car.dir * car.speed) % car.total) + car.total) % car.total
        position(car)
      }
    },
  }
}
