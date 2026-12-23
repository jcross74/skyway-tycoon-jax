import { DynamicDrawUsage, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial } from 'three'
import { fleet, vehicle } from './motorcars.js'
import { enamelLights } from './vehicleLights.js'
import { createTraffic, onBayStreet } from './traffic.js'
import { bridgeTraffic } from './bridgeTraffic.js'

export { bridgeTraffic }

// One batch projects contact shadows and pools of headlight onto the
// road. Incline the patches with each bridge so they stay on the asphalt.
function roadLight(w, count) {
  const plane = new PlaneGeometry(18, 7).rotateX(-Math.PI / 2).translate(3.5, 0.015, 0)
  const paint = new ShaderMaterial({
    uniforms: { evening: w.scene.userData.windowLight },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 road;
      void main() {
        road = position.xz;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 road;
      uniform float evening;
      void main() {
        float under = 1.-smoothstep(.53,1.,length(road/vec2(4.8,2.32)));
        float x = clamp((road.x-3.22)/8.,0.,1.);
        float beam = 1.-smoothstep(.1,.54+1.8*x,abs(abs(road.y)-.91));
        beam *= (1.-x)*(1.-x)*smoothstep(3.32,4.,road.x)*smoothstep(.36,.91,evening);
        gl_FragColor = vec4(mix(vec3(.016,.043,.058),vec3(1.,.86,.55),step(.005,beam)),
                            max(beam*.67,under*.61));
        #include <colorspace_fragment>
      }`,
  })
  const light = new InstancedMesh(plane, paint, count)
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
  const pools = fleet.map((spec) => ({ near: vehicle(spec), far: vehicle(spec, false), cars: [] }))
  cars.forEach((car, i) => {
    const pool = pools[(i * 41 + Math.floor(i / 7)) % pools.length]
    car.model = pool.far
    pool.cars.push(car)
  })
  const patches = !w.fallback && roadLight(w, cars.length)
  if (!w.fallback) {
    const frames = pools.flatMap(({ near, far }) => [near.children[0].geometry, far.children[0].geometry])
    const material = enamelLights(w, frames, 'road')
    for (const pool of pools) {
      const { geometry } = pool.far.children[0]
      const mesh = (pool.mesh = new InstancedMesh(geometry, material, pool.cars.length))
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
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
    const detail = w.scale >= 2.6 || w.follow === 'river'
    if (w.fallback) {
      for (const { near, far, cars } of pools) for (const car of cars) car.model = detail ? near : far
      return
    }
    patches.visible = detail && !w.low
    patches.count = 0
    for (const { mesh, cars, near, far } of pools) {
      mesh.geometry = (detail ? near : far).children[0].geometry
      let i = 0
      for (const car of cars) {
        if (!car.visible) continue
        const pt = w.screen(car, car.y)
        const m = w.scale * 6
        if (pt.x < -m || pt.y < -m || pt.x > w.w + m || pt.y > w.h + m) continue
        rotation.makeRotationY(car.yaw)
        if (car.grade) rotation.multiply(incline.makeRotationZ(car.grade))
        mesh.setMatrixAt(i++, rotation.setPosition(car.x, car.y, car.z))
        if (patches.visible) patches.setMatrixAt(patches.count++, rotation)
      }
      mesh.count = i
      mesh.instanceMatrix.needsUpdate = true
    }
    if (patches.visible) patches.instanceMatrix.needsUpdate = true
  }
}
