// Both starting lines share the tracks west of Central. Northbank trains
// have priority. A Southbank train can wait at Kings Avenue with its doors
// closed, after normal braking and before its normal acceleration ramp.
const reservations = new WeakMap()

export function dispatchTime(world, train, service) {
  const clock = world.clock
  const scheduled = clock + train.offset
  const [north, south] = world.services
  // Other fleets, extended lines and the game-day replay use their own
  // timetables. These clearances apply to the original five-train service.
  if (world.trains.length !== 5 || world.services.length !== 2 || service !== south ||
      north.hops.length !== 4 || south.hops.length !== 3) return scheduled

  const cycle = 2 * south.time
  let slot = reservations.get(train)
  if (!slot || clock < slot.start) {
    const first = (cycle - train.offset % cycle) % cycle
    slot = { start: 0, arrival: first, delay: 0, wait: 0, release: 0 }
    reservations.set(train, slot)
  }
  // Advance by whole trips, never by frames, so a pause, a jump in speed
  // or rebuilding the same network produces the same reservation.
  while (clock > slot.arrival) {
    slot.start = slot.arrival
    const due = slot.start + cycle
    const firstNorth = north.stops.get('central') - world.trains[0].offset
    // The two Northbank trains are exactly half a cycle apart. Measure
    // both conflicts relative to the next eastbound stop at Central.
    const gap = due - firstNorth
    const delta = gap - Math.round(gap / north.time) * north.time
    // The opposing services reach the west fork about 22 s either side
    // of Central. A second block protects the berth and turnback switch.
    let wait = 0
    if (delta >= -49 && delta < -38) wait = -38 - delta
    else if (delta >= -25 && delta < 14) wait = 14 - delta
    slot.arrival = due + wait
    slot.delay += wait
    slot.release = slot.arrival - south.time + south.hops.at(-1).dwell - 0.12
    slot.wait = wait
  }
  const pending = Math.max(0, Math.min(slot.wait, slot.release - clock))
  return scheduled - slot.delay + pending
}
