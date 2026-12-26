import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three'
import { fleet, vehicle } from './motorcars.js'
import { enamelLights } from './vehicleLights.js'
import { createTraffic, onBayStreet } from './traffic.js'
import { bridgeTraffic } from './bridgeTraffic.js'
import { parkingOverview } from './city-traffic-parking.js'
import { mapCar } from './city-traffic-map.js'
import { finishes } from './fleet-data.js'

export { bridgeTraffic }

// Body batches select shape only. Per-instance paint follows the same
// vehicle through map, street, reflection and bridge passes.
const bodies = [
  'sedan',
  'suv',
  'fastback',
  'pickup',
  'crossover',
  'offroad',
  'convertible',
  'threeRow',
  'electric',
]
const palette = finishes.map((hex) => new Color(hex))

// One batch projects contact shadows and pools of headlight onto the
// road. Incline the patches with each bridge so they stay on the asphalt.
function roadLight(w, count) {
  const plane = new PlaneGeometry(23, 18).rotateX(-Math.PI / 2).translate(1.5, 0.017, 0)
  const paint = new ShaderMaterial({
    uniforms: { evening: w.scene.userData.windowLight, sunDir: { value: new Vector3() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 road;
      varying vec2 dropShadow;
      uniform vec3 sunDir;
      void main() {
        road = position.xz;
        vec3 light=sunDir*mat3(instanceMatrix);
        dropShadow=-light.xz*min(5.4,1.88/max(.1,light.y));
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 road;
      varying vec2 dropShadow;
      uniform float evening;
      void main() {
        vec2 contact=abs(road)-vec2(3.3,1.34);
        float under=1.-smoothstep(-.31,.72,max(contact.x,contact.y));
        // A low bonnet and a higher, narrower cabin cast overlapping
        // silhouettes. Sweep the rounded footprint towards the roof
        // in vehicle space so it stays connected even in low sun.
        vec2 axis=dropShadow-vec2(.38,0.);
        vec2 metric=axis*vec2(.23,1.);
        float t=clamp(dot(road,metric)/max(.01,dot(axis,metric)),0.,1.);
        vec2 box=abs(road-axis*t)-mix(vec2(2.67,.98),vec2(1.40,.68),t);
        float edge=length(max(box,0.))+min(0.,max(box.x,box.y))-.44;
        float shadow=(1.-smoothstep(-.13,.44+.36*t,edge))*(.47-.13*t)*(1.-smoothstep(.48,.91,evening));
        float x = clamp((road.x-3.22)/8.,0.,1.);
        float beam = 1.-smoothstep(.1,.54+1.8*x,abs(abs(road.y)-.91));
        beam *= (1.-x)*(1.-x)*smoothstep(3.32,4.,road.x)*smoothstep(.36,.91,evening);
        gl_FragColor = vec4(mix(vec3(.002,.004,.009),vec3(1.,.86,.55),step(.005,beam)),
                            max(beam*.67,max(under*.86,shadow)));
        #include <colorspace_fragment>
      }`,
  })
  const light = new InstancedMesh(plane, paint, count)
  light.onBeforeRender = () => {
    paint.uniforms.sunDir.value.subVectors(w.sun.position, w.sun.target.position).normalize()
  }
  light.name = 'Street reflections'
  light.instanceMatrix.setUsage(DynamicDrawUsage)
  light.frustumCulled = false
  light.renderOrder = 1
  w.scene.add(light)
  return light
}

export function addTraffic(w, roads) {
  const street = createTraffic(roads, w.low)
  const bridges = bridgeTraffic(w.bridges)
  w.bayStreetCars = () => street.cars.filter(onBayStreet)
  w.mainStreetCars = bridges.cars.filter((car) => car.route[0].name === 'Main Street')
  const cars = (w.cars = [...street.pool, ...bridges.cars])
  const pools = (w.fallback ? fleet : bodies.map((type) => [type])).map(([type, tint]) => {
    if (w.fallback) return { near: vehicle([type, tint]), far: vehicle([type, tint], false), cars: [] }
    const color = 0xffffff
    return {
      type,
      color,
      far: mapCar(type, color, true),
      overview: mapCar(type, color),
      cars: [],
    }
  })
  cars.forEach((car, i) => {
    const pool = pools[(w.fallback ? i * 41 + Math.floor(i / 7) : i * 5) % pools.length]
    if (w.fallback) car.model = pool.far
    else {
      // Cycle every body through every paint before a pairing repeats.
      const cycle = Math.floor(i / pools.length)
      car.paint = palette[((i % pools.length) * 7 + cycle * 5) % palette.length]
    }
    pool.cars.push(car)
  })
  const patches = !w.fallback && roadLight(w, cars.length)
  const parked = w.scene?.userData.parkedCars ?? []
  const lots = !w.fallback && parkingOverview(w.scene, parked)
  let models,
    requested = false
  if (!w.fallback) {
    w.scene.userData.refreshCity = () => {
      w.dirty = true
    }
    const frames = pools.flatMap(({ far, overview }) => [far, overview])
    const material = enamelLights(w, frames, 'road')
    for (const pool of pools) {
      const mesh = (pool.mesh = new InstancedMesh(pool.overview, material, pool.cars.length))
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.setColorAt(0, palette[0])
      mesh.instanceColor.setUsage(DynamicDrawUsage)
      w.scene.add(mesh)
    }
  }
  const rotation = new Matrix4(),
    incline = new Matrix4()
  // Let vehicles finish driving through a close-up before removing them,
  // and admit new drivers beyond its edges.
  const inView = (car) => {
    if (w.scale < 4) return false
    const pt = w.screen(car, car.y)
    const m = w.scale * 8
    return pt.x >= -m && pt.x <= w.w + m && pt.y >= -m && pt.y <= w.h + m
  }
  let tracked, lastPeak, lastGameTraffic
  w.moveTraffic = (dt) => {
    // With reduced motion the cars stay parked, but the lane counts still change.
    const reset =
      !dt &&
      ((w.dirty && w.clock === 0) || (w.reduce && (w.peak !== lastPeak || w.gameTraffic !== lastGameTraffic)))
    if (!dt && !w.dirty && !reset) return
    lastPeak = w.peak
    lastGameTraffic = w.gameTraffic
    if (tracked) tracked.tracked = false
    tracked = w.follow === 'traffic' ? cars[w.tracking] : null
    if (tracked) tracked.tracked = true
    street.update(dt, w.peak, reset, inView, w.gameTraffic)
    bridges.update(dt, w.peak, reset, inView, w.gameTraffic)
    // Swap geometry only. The same instance continues along its original
    // route when crossing the detail threshold, even with the clock stopped.
    const close = w.scale >= 2.6
    const detail = close || w.follow === 'river'
    if (w.fallback) {
      for (const { near, far, cars } of pools) for (const car of cars) car.model = detail ? near : far
      return
    }
    patches.visible = detail && (!w.low || w.scale >= 5)
    patches.count = 0
    // Keep the lightweight city view until the first approach. The original
    // fleet also handles missing or offline assets without pausing the game.
    if (detail && !requested) {
      requested = true
      w.cityCarsReady = import('./city-traffic-models.js')
        .then(({ loadCityCars }) => loadCityCars(w, pools, parked))
        .then((loaded) => {
          models = loaded
          w.dirty = true
        })
        .catch((error) => console.warn('Keeping the standard traffic models.', error))
    }
    if (models) {
      models.group.visible = detail
      if (lots) lots.visible = !detail
      for (const pool of pools) pool.mesh.visible = !detail
      if (detail) return models.draw(patches, dt)
    }
    for (const { mesh, cars, far, overview } of pools) {
      mesh.geometry = w.scale < 0.85 ? overview : far
      let i = 0
      for (const car of cars) {
        if (!car.visible) continue
        const pt = w.screen(car, car.y)
        const m = w.scale * 6
        if (pt.x < -m || pt.y < -m || pt.x > w.w + m || pt.y > w.h + m) continue
        rotation.makeRotationY(car.yaw)
        if (car.grade) rotation.multiply(incline.makeRotationZ(car.grade))
        mesh.setColorAt(i, car.paint)
        mesh.setMatrixAt(i++, rotation.setPosition(car.x, car.y, car.z))
        if (patches.visible) patches.setMatrixAt(patches.count++, rotation)
      }
      mesh.count = i
      mesh.instanceMatrix.clearUpdateRanges()
      if (!i) continue
      mesh.instanceColor.clearUpdateRanges()
      mesh.instanceColor.addUpdateRange(0, 3 * i)
      mesh.instanceColor.needsUpdate = true
      mesh.instanceMatrix.addUpdateRange(0, 16 * i)
      mesh.instanceMatrix.needsUpdate = true
    }
    if (patches.visible) patches.instanceMatrix.needsUpdate = true
  }
}
