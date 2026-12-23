import { Sphere } from 'three'
import { throughRiders } from './hd-through-riders.js'
import { cabinInterior } from './trainFans.js'
import { openDoors } from './models.js'

// The map and reduced graphics use the same small train shell. The camera
// can see two trains passing at a platform. Reuse their occupants as the
// player moves around, without assigning skeletons to the entire fleet.
export function mapRiders(world) {
  const sphere = new Sphere(undefined, 20)
  const pairs = Array.from({ length: 2 }, () => ({
    riders: throughRiders(world, true),
    interiors: [cabinInterior(), cabinInterior()],
    train: null,
  }))
  function release(pair) {
    pair.riders.clear()
    for (const mesh of pair.interiors) mesh.removeFromParent()
    openDoors(pair.train, pair.train.doors)
    pair.train = null
  }
  return (camera, frustum, pixels) => {
    const visible = []
    if (camera.isOrthographicCamera && pixels >= 4) {
      for (const train of world.trains) {
        if (!train.model.visible || !train.cars[0].children[0].visible) continue
        sphere.center.copy(train.model.position)
        if (!frustum.intersectsSphere(sphere)) continue
        const p = sphere.center.project(camera)
        visible.push({ train, score: train === world.fanShot?.train ? -1 : p.x ** 2 + p.y ** 2 })
      }
      visible.sort((a, b) => a.score - b.score)
      visible.length = Math.min(pairs.length, visible.length)
    }
    for (const pair of pairs) {
      if (pair.train && !visible.some((v) => v.train === pair.train)) release(pair)
    }
    for (const { train } of visible) {
      const pair = pairs.find((p) => p.train === train) ?? pairs.find((p) => !p.train)
      pair.train = train
      for (const [i, car] of train.cars.entries()) {
        const fans = train.supporters?.[i]
        const interior = pair.interiors[i]
        if (fans) interior.removeFromParent()
        else if (interior.parent !== car) car.add(interior)
        pair.riders.board(car, i, train.number, fans, false)
      }
      openDoors(train, train.doors, true)
    }
  }
}
