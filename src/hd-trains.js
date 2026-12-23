import { Frustum, Matrix4, Sphere, Vector3 } from 'three'
import { loadExpress } from './showcase-train.js'
import { onboard } from './ride.js'
import { platformFinish } from './hd-platforms.js'
import { throughRiders } from './hd-through-riders.js'
import { fanSeats } from './hd-fan-seats.js'

// The station model puts the passenger floor 1.45 units above the beam and
// its doorways 8.4 units either side of each coach centre. Keep the wheels
// on the guideway and fit the shorter undercarriage below the same sill.
const lengthScale = 8.4 / 4.79,
  heightScale = 2.04
export function fitCoach(geometry) {
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    p.setY(i, y - Math.min(1.03, y) * (1 - 1.45 / (1.03 * heightScale)))
  }
  p.needsUpdate = true
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

export async function trainFinish(world) {
  const platforms = platformFinish(world)
  try {
    const update = detailedTrains(world, await loadExpress())
    return (camera) => {
      platforms(camera)
      update(camera)
    }
  } catch (error) {
    console.warn('Keeping standard Skyway coaches.', error)
    return platforms
  }
}

// Use a dedicated load of the showcase geometry. Its materials and textures
// are shared across the city fleet, independent of opening/closing the ride.
function detailedTrains(world, createCoach) {
  const { windowLight, cityReflection } = world.scene.userData
  const fitted = new WeakSet(),
    lit = new WeakSet()
  let fanGlass, riderGlass
  function finish(material, inside) {
    if (lit.has(material) || !material.isMeshStandardMaterial) return
    lit.add(material)
    material.envMap = cityReflection ?? null
    const gain = material.envMapIntensity * (inside ? 0.45 : 1.75)
    // Preserve skin, clothing and seat colors under the overhead strips.
    if (inside)
      material.onBeforeCompile = (shader) => {
        shader.uniforms.cabinNight = windowLight
        shader.fragmentShader =
          'uniform float cabinNight;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.84,.67,.49)*cabinNight;`,
          )
      }
    material.onBeforeRender = () => {
      const night = windowLight.value
      material.envMapIntensity = gain * (1 - 0.94 * night * night)
      if (material.transparent) material.emissive.setRGB(0.058 * night, 0.038 * night, 0.015 * night)
    }
  }
  function fit(number) {
    const model = createCoach(number)
    model.traverse((mesh) => {
      if (!mesh.isMesh) return
      if (!fitted.has(mesh.geometry)) {
        fitCoach(mesh.geometry)
        fitted.add(mesh.geometry)
      }
      // The main scene caches sun shadows between camera changes. Do not
      // leave a moving train's silhouette behind on a stationary street.
      mesh.castShadow = false
      finish(mesh.material, mesh.name === 'Cabin')
    })
    const windows = model.getObjectByName('Windows')
    if (!fanGlass) {
      fanGlass = windows.material.clone()
      fanGlass.opacity = 0.19
      finish(fanGlass, false)
      riderGlass = windows.material.clone()
      riderGlass.opacity = 0.46
      finish(riderGlass, false)
    }
    const glass = windows.material
    return {
      model,
      finish(fans, occupied) {
        fanSeats(model, fans && occupied)
        windows.material = fans ? fanGlass : occupied ? riderGlass : glass
      },
    }
  }
  return deployCoaches(world, fit)
}

// Both coach variants use the same boarding coordinates, fitted sill and
// doors. Only the nearest pair of trains gets an interior and occupants.
export function deployCoaches(world, fit, compact = false) {
  const deployed = new WeakMap()
  const groups = [throughRiders(world), throughRiders(world)]
  const assigned = new Map()
  const projection = new Matrix4(),
    frustum = new Frustum(),
    sphere = new Sphere(new Vector3(), 19)
  const selected = new Set(),
    candidates = []
  function restore(train) {
    for (const [i, car] of train.cars.entries()) {
      const coach = deployed.get(car)
      coach.model.removeFromParent()
      if (coach.release) {
        coach.release()
        deployed.delete(car)
      }
      if (train.supporters) train.supporters[i].visible = true
      car.children[0].visible = true
    }
  }
  return function update(camera) {
    candidates.length = 0
    if (camera && (compact ? world.low : world.hdActive)) {
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      const followed = world.follow === 'train' && onboard(world)
      const pixels = world.h * camera.projectionMatrix.elements[5] * 0.5
      for (const train of world.trains) {
        if (!train.model.visible) continue
        sphere.center.copy(train.model.position)
        if (!frustum.intersectsSphere(sphere)) continue
        const distance = camera.isPerspectiveCamera ? sphere.center.distanceTo(camera.position) : 1
        const span = (17 * pixels) / Math.max(1, distance)
        if (train !== followed && span < (selected.has(train) ? 52 : 68)) continue
        const priority =
          train === followed
            ? -1
            : camera.isPerspectiveCamera
              ? distance
              : sphere.center.project(camera).lengthSq()
        candidates.push({ train, priority, span, distance })
      }
    }
    candidates.sort((a, b) => a.priority - b.priority)
    candidates.length = Math.min(2, candidates.length)
    // A passing train can fill the other half of the picture. Give it
    // the same riders on lighter meshes without displacing the first.
    for (const [train, riders] of assigned) {
      if (candidates.some((item) => item.train === train && item.span >= 74 && item.distance < 115)) continue
      riders.clear()
      assigned.delete(train)
    }
    for (const train of selected) {
      if (!candidates.some((item) => item.train === train)) {
        restore(train)
        selected.delete(train)
      }
    }
    for (const { train, span, distance } of candidates) {
      selected.add(train)
      if (!assigned.has(train) && span >= 85 && distance < 100) {
        const free = groups.find((group) => ![...assigned.values()].includes(group))
        assigned.set(train, free)
      }
      const riders = assigned.get(train)
      const full = !compact && train === candidates[0].train && span >= 200 && distance < 60
      for (const [i, car] of train.cars.entries()) {
        let coach = deployed.get(car)
        if (!coach) {
          coach = fit(train.number)
          coach.model.scale.set(lengthScale, heightScale, 1.94)
          deployed.set(car, coach)
        }
        if (!coach.model.parent) {
          // The game keeps updating the original hidden door frames, so
          // returning to the map mid-stop never resets their position.
          car.children[0].visible = false
          car.add(coach.model)
        }
        const side = (train.doorSide || 1) * (i ? 1 : -1)
        coach.model.userData.doors(train.doors ?? 0, side)
        const fans = train.supporters?.[i]
        const occupied = !!riders && riders.board(coach.model, i, train.number, fans, full)
        coach.finish(!!fans, occupied)
        if (fans) fans.visible = false
      }
    }
  }
}
