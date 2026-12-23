import { Group } from 'three'
import { commuter } from './commuter.js'
import { stationSize } from './commuter-motion.js'
import { fanOutfits, fanRows } from './riders.js'

// Coach metres, before the fit to the in-game platform. Keep clear of both
// 2 m door openings at ±4.79, the seats at |z| >= .95 and the cab partition.
// The central four stand between the mullions of the long side window.
const standing = [
  [-6.78, 0.38, -0.42],
  [-2.63, -0.39, 2.83],
  [-0.84, 0.36, 0.7],
  [0.94, -0.35, -2.78],
  [2.64, 0.39, -0.28],
]
const outfits = [
  [4, 1, 7, 3, 9],
  [5, 11, 8, 0, 6],
]

// One fan per pane on either side. The central benches fold up to open
// standing room, leaving both door banks and the aisle clear.
const panes = [-2.66, -0.92, 0.9, 2.64]

// Board the whole coach together. Both train shells use the same
// identities and rig poses, with different floor and window positions.
export function throughRiders(world, mapCar = false) {
  const repaint = () => {
    world.dirty = true
  }
  const pair = (name) =>
    [0, 1].map(() => {
      const group = new Group()
      group.name = name
      return { group, people: [] }
    })
  const cabins = pair('Through-riders')
  const crowds = pair('Jaguars supporters')
  function board(model, index, number = 102, supporters, full = true) {
    const fans = !!supporters
    const current = fans ? crowds : cabins
    const other = fans ? cabins : crowds
    const { group, people } = current[index]
    other[index].group.removeFromParent()
    if (group.parent !== model || people.includes(null)) {
      for (let i = 0; i < (fans || mapCar ? 8 : standing.length); i++) {
        const outfit = fans
          ? fanOutfits[fanRows[i >> 2][i % 4]]
          : mapCar
            ? outfits[(index + (i >> 2)) % 2][i % 4]
            : outfits[index][i]
        people[i] ??= commuter(outfit, repaint, true, !full)
      }
      if (!people.some(Boolean)) return false

      // The coach has slightly different length, width and height scales.
      // Undo that stretch for the people and match the platform walkers.
      const { x, y, z } = model.scale
      group.position.y = mapCar ? 2.35 : 1.45 / y
      if (mapCar) group.scale.setScalar(stationSize)
      else group.scale.set(stationSize / x, stationSize / y, stationSize / z)
      const mirror = (number + index) % 2
      for (let i = 0; i < people.length; i++) {
        const actor = people[i]
        if (!actor) continue
        if (fans || mapCar) {
          const sign = i < 4 ? 1 : -1
          const x = mapCar ? ((i % 4) - 1.5) * 3.19 : panes[i % 4]
          const z = mapCar ? 2.48 : 1.28
          actor.position.set(x / group.scale.x, 0, (sign * z) / group.scale.z)
          actor.rotation.y = (sign === 1 ? 0 : Math.PI) + 0.06 * Math.sin(i * 5 + index)
        } else {
          const [along, across, yaw] = standing[(i + number) % standing.length]
          actor.position.set(along / group.scale.x, 0, (mirror ? -across : across) / group.scale.z)
          actor.rotation.y = mirror ? Math.PI - yaw : yaw
        }
        actor.castShadow = false
        if (!actor.parent) group.add(actor)
      }
      if (group.parent !== model) model.add(group)
    }
    const lift = supporters?.userData.cheer ?? 0
    for (let i = 0; i < people.length; i++) {
      if (!people[i]) continue
      const delay = [0.16, 0, 0.24, 0.08][i % 4]
      people[i].userData.detail(full)
      people[i].userData.legs = people[i].userData.pose({
        phase: 0,
        stride: 0,
        cabin: true,
        cheer: Math.max(0, (lift - delay) / (1 - delay)),
        slope: 0,
        time: world.clock ?? 0,
        seed: number * 19 + index * 7 + i,
        reduce: world.reduce,
      })
    }
    return true
  }
  function clear() {
    for (const { group } of [...cabins, ...crowds]) group.removeFromParent()
  }
  return { board, clear }
}
