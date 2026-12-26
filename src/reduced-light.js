import { Vector3 } from 'three'
import { estuaryFinish } from './hd-water.js'
import { streetsideLight } from './hd-glazing.js'
import { lightCity, staticSun } from './hd-daylight.js'
import { platformFinish } from './hd-platforms.js'
import { reducedFoliage } from './reduced-foliage.js'
import { aggregateFor } from './hd-roads-grain.js'

// Keep the survey geometry and lane markings. The same
// mipmapped aggregate as the HD guideway supplies grain and weathering.
// No new scene geometry, scanned textures or screen-sized colour pass.
const street = /* glsl */ `
  vec4 grit = texture2D(cityGrain, roadXZ * .143);
  float fleck = .46 * (grit.r - .5) + .33 * (grit.g - .5);
  if (pavement == 0.) {
    diffuseColor.rgb *= vec3(.78,.87,.97) * (1. + fleck);
  } else if (road.z != 3.) {
    float base = (road.z == 1. || road.z == 2.) ? .15896 : .27468;
    float paint = saturate((diffuseColor.r - base) / (1. - base));
    float side = abs(lane.y);
    float edge = smoothstep(.0, .83, road.y - side);
    float rubber = 1. - smoothstep(.12, .77, abs(abs(side - .46 * road.y) - 1.14));
    float wear = 1. + fleck - .24 * grit.b - .25 * grit.a - .11 * rubber;
    vec3 tar = vec3(.126,.143,.162) * wear * (.71 + .29 * edge);
    vec3 stripeInk = mix(vec3(.83,.81,.74),vec3(.96,.56,.08),
                         smoothstep(.28,.7,diffuseColor.r-diffuseColor.b));
    diffuseColor.rgb = mix(tar,stripeInk * (.88 + fleck),paint);
  }
`

function grain(source, tile) {
  const material = source.clone()
  material.customProgramCacheKey = () => 'compactStreet'
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    shader.uniforms.cityGrain = { value: tile }
    const uv = 'varying vec2 roadXZ;\n'
    shader.vertexShader =
      uv +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        'roadXZ = transformed.xz;\n#include <project_vertex>',
      )
    const slot = '#include <alphamap_fragment>'
    shader.fragmentShader =
      uv +
      'uniform sampler2D cityGrain;\n' +
      shader.fragmentShader.replace(slot, street + '\n' + slot)
        .replace('#include <opaque_fragment>', `
          // Keep the sky fill on people, but let the pavement pick up
          // cooler shadows below branches, awnings and guideways.
          #ifdef USE_SHADOWMAP
            outgoingLight -= reflectedLight.indirectDiffuse * vec3(.32,.25,.18);
            outgoingLight += reflectedLight.directDiffuse * .18;
          #endif
          #include <opaque_fragment>
        `)
  }
  return material
}

function surfaces(w) {
  const platform = platformFinish(w, true)
  const tile = aggregateFor(w.scene)
  const roads = w.scene.getObjectByName('Jacksonville streets')?.children ?? []
  const paving = roads[0]?.material
  const road = paving && grain(paving, tile)
  let active = false
  return (camera) => {
    if (active !== !!camera) {
      active = !!camera
      for (const mesh of roads) mesh.material = active ? road : paving
    }
    platform(camera)
  }
}

// The piers, bearings and expansion joints are batched across every line.
// Keep a padded neighbourhood around the cached shadow, including casters
// just outside the picture. Only rewrite instance buffers when the camera
// leaves this neighbourhood, or the player edits the guideway.
export function nearbySupports() {
  let batches = [],
    deck,
    centre
  return (next, anchor) => {
    if (next === deck && anchor === centre) return
    centre = anchor
    if (next !== deck) {
      for (const { mesh, matrices } of batches) {
        mesh.instanceMatrix.array.set(matrices)
        mesh.count = matrices.length / 16
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.needsUpdate = true
      }
      deck = next
      batches = []
      deck?.traverse((mesh) => {
        if (!mesh.isInstancedMesh || mesh.instanceColor || mesh.count < 64) return
        // Keep the bounds of the entire line as the window slides.
        if (!mesh.boundingSphere) mesh.computeBoundingSphere()
        batches.push({ mesh, matrices: mesh.instanceMatrix.array.slice() })
      })
    }
    if (!deck) return
    const reach = 2 * anchor.r + 80
    for (const { mesh, matrices } of batches) {
      const target = mesh.instanceMatrix
      let used = 0
      for (let i = 0; i < matrices.length; i += 16) {
        if (Math.abs(matrices[i + 12] - anchor.x) > reach || Math.abs(matrices[i + 14] - anchor.z) > reach)
          continue
        for (let j = i; j < i + 16; j++) target.array[used++] = matrices[j]
      }
      mesh.count = used / 16
      target.clearUpdateRanges()
      if (used) target.addUpdateRange(0, used)
      target.needsUpdate = true
    }
  }
}

// Sample animation ticks, not draws. The stationary planning map only
// repaints at 20 Hz by design. Ignore paused time, tab changes and isolated
// stalls. Latch the cheaper path until the player leaves the close-up.
export function shadowBudget() {
  let previous,
    clock,
    count = 0,
    slow = 0,
    allowed = true
  return (now, time) => {
    if (!allowed) return false
    const elapsed = now - previous
    previous = now
    const moving = time > clock
    clock = time
    if (!moving || elapsed > 120) {
      count = slow = 0
    } else if (elapsed >= 4) {
      if (elapsed > 21) slow++
      if (++count === 72) {
        allowed = slow < 36
        count = slow = 0
      }
    }
    return allowed
  }
}

export function reducedLight(w, geo) {
  const { sun, renderer } = w
  const shadow = sun.shadow
  const defaults = {
    size: shadow.mapSize.x,
    intensity: shadow.intensity,
    radius: shadow.radius,
    near: shadow.camera.near,
    far: shadow.camera.far,
  }
  const direct = new Vector3(),
    last = new Vector3()
  const supports = nearbySupports()
  let reduced = false,
    finish,
    anchor,
    budget,
    allowShadows = true
  let coaches, pending, river, trees, shops, cafes, shopLoad
  const glass = streetsideLight(w.scene).value
  function preloadShops() {
    if (!geo?.roads || !w.scene.userData.blocks?.length) return
    return shopLoad ??= Promise.all([import('./hd-frontage.js'), import('./reduced-cafes.js')])
      .then(([{ frontage }, { reducedCafes }]) => {
        shops = frontage(w, geo, true)
        cafes = reducedCafes(w)
        w.dirty = true
      })
      .catch((error) => console.warn('Keeping map storefronts.', error))
  }
  function preload() {
    return pending ??= import('./reduced-trains.js')
      .then(({ reducedTrains }) => reducedTrains(w))
      .then((update) => {
        coaches = update
        w.dirty = true
      })
      .catch((error) => console.warn('Keeping map coaches.', error))
  }
  function leave() {
    if (!budget) return
    budget = anchor = null
    supports(null)
    finish(null)
    w.shadowAt = null
    w.apply()
  }
  return {
    preload,
    preloadShops,
    frame(now) {
      // Night drives skip the sun's shadow pass but still draw the curb
      // lights. Keep watching moving frames while those effects are live.
      if (budget && allowShadows) allowShadows = budget(now, w.clock)
    },
    prepare() {
      if (reduced === w.low) return
      reduced = w.low
      const size = reduced ? 1024 : defaults.size
      shadow.mapSize.set(size, size)
      shadow.map?.dispose()
      shadow.map = null
      renderer.shadowMap.needsUpdate = true
      if (!reduced) {
        glass.set(-.8, .17, .57, -1)
        shops?.(null)
        cafes?.(null)
        river?.(null)
        trees?.(null)
        coaches?.(null)
        leave()
        renderer.shadowMap.enabled = sun.castShadow = true
        shadow.intensity = defaults.intensity
        shadow.radius = defaults.radius
        Object.assign(shadow.camera, { near: defaults.near, far: defaults.far })
      }
    },
    update(camera) {
      const next = w.scale >= (budget ? 2.1 : 2.6) && camera.isOrthographicCamera
      const crossing = camera.isPerspectiveCamera && w.follow === 'river'
      if ((next || crossing) && !river) {
        river = estuaryFinish(w, aggregateFor(w.scene))
        trees = reducedFoliage(w, geo)
        w.scene.userData.loadOfficeInteriors?.()
      }
      const storefronts = next && w.scale * camera.zoom >= 5
      if (storefronts && !shopLoad) preloadShops()
      shops?.(storefronts ? camera : null)
      cafes?.(storefronts && (!budget || allowShadows) ? camera : null)
      const close = crossing || (next && w.scale * camera.zoom >= 4)
      if (close && !pending && w.trains?.length) preload()
      // Reuse the frame-time guard for lights and curb decoration. Keep
      // trees and nearby poles when the smaller fixtures are too costly.
      trees?.(next || crossing ? camera : null, !!budget && !allowShadows)
      if (!next) {
        leave()
        if (crossing) {
          direct.subVectors(sun.position, sun.target.position).normalize()
          glass.set(direct.x, direct.y, direct.z, w.gold ?? 0)
        } else glass.set(-.8, .17, .57, -1)
        river?.(crossing ? camera : null)
        coaches?.(crossing ? camera : null)
        renderer.shadowMap.enabled = sun.castShadow = false
        return
      }
      if (!budget) {
        budget = shadowBudget()
        allowShadows = true
      }
      const direction = lightCity(w, direct, true)
      const cast = allowShadows && (w.night || 0) < 0.74
      renderer.shadowMap.enabled = sun.castShadow = cast
      if (cast) {
        // Spend the same 1024² map on the block in view. Leave enough
        // margin to move between refreshes and snap the radius to steps
        // so a small zoom doesn't continually invalidate the cache.
        const local = camera === w.camera && storefronts && w.st > 0
        const reach = local ? Math.hypot(camera.right, camera.top / w.st) / camera.zoom : Infinity
        const radius = Math.min(w.shadowAt.r, Math.ceil((reach + 32) / 16) * 16)
        const tight = radius < w.shadowAt.r
        const target = sun.target.position
        const moved = tight && (target.x - w.x) ** 2 + (target.z - w.z) ** 2 > 24 ** 2
        shadow.intensity = 0.98 * (1 - (w.night || 0) ** 2)
        if (w.shadowAt !== anchor || moved || shadow.camera.right !== radius ||
          last.distanceToSquared(direction) > 0.0009) {
          anchor = w.shadowAt
          last.copy(direction)
          const center = tight ? w : anchor
          target.set(center.x, 0, center.z)
          staticSun(w, direction, radius)
          if (tight) shadow.radius = 1.05
        }
      } else {
        anchor = null
        sun.position.copy(sun.target.position).addScaledVector(direction, 8700)
      }
      glass.set(direction.x, direction.y, direction.z, w.gold ?? 0)
      river(camera)
      supports(w.deck, w.shadowAt)
      finish ??= surfaces(w)
      finish(camera)
      coaches?.(close ? camera : null)
    },
  }
}
