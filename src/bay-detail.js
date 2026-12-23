import { Group } from 'three'
import { architecture } from './architecture.js'
import { bayStreet } from './showcase-bay.js'
import { central } from './showcase-central.js'
import { laura } from './showcase-laura.js'
import { preloadCommuters } from './commuter.js'

// Reuse the actual Acosta models inside the simulation. No second renderer,
// duplicate traffic or separate lighting clock. The guideway and approaching
// trains remain in the player's scene throughout the change of scale.
export async function bayDetail(world, geo) {
  const { scene } = world
  const { bayMap, cityReflection, windowLight } = scene.userData
  if (!bayMap) return
  await preloadCommuters(true)
  const district = new Group()
  district.name = 'Bay Street • storefronts'
  district.visible = false
  const kit = architecture(district, geo, null, { includeLimestone: false })
  central(kit, false)
  laura(kit)
  bayStreet(kit)
  kit.finish()

  const glass = new Map()
  district.traverse((mesh) => {
    // A district-specific cutaway must not clip the same outfit on the train.
    if (mesh.userData.scenic) mesh.material = mesh.material.clone()
    const { material } = mesh
    if (!material) return
    material.clippingPlanes = [world.sightline]
    const { riverWindows, roadFinish } = material.userData
    if (riverWindows || roadFinish) {
      material.envMap = cityReflection
      glass.set(material, [material.envMapIntensity, material.emissiveIntensity])
    }
  })
  scene.add(district)
  return function update(camera) {
    const active = !!camera
    if (district.visible !== active) {
      for (const part of bayMap) part.visible = !active
      district.visible = active
    }
    if (!active) return
    const night = windowLight.value
    for (const [pane, [reflection, glow]] of glass) {
      pane.envMapIntensity = reflection * (1 - 0.92 * night)
      pane.emissiveIntensity = glow * (0.24 + 1.85 * night)
    }
  }
}
