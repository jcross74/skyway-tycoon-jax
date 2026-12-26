import * as T from 'three'
import { distantCar } from './showcase-lod.js'
import { cabinGeometry } from './showcase-cabins.js'
import { acostaNorth, acostaSouth } from './acosta.js'
import { deckHeight, deckOffset } from './showcase-bridge.js'
import { profiles, finishes } from './fleet-data.js'
import { bayAngle, bayPoint } from './bay-sites.js'

// Each frame is shared by all vehicles of the same type, with a different
// finish at every instance. Dimensions live with the model in Blender.
const cars = Object.keys(profiles)
const sides = [-1, 1]

export { loadCars } from './showcase-cabins.js'

export function bridgeTraffic(scene, assets, random) {
  const [x, z] = acostaNorth
  const angle = Math.atan2(acostaSouth[1] - z, acostaSouth[0] - x)
  const co = Math.cos(angle),
    si = Math.sin(angle)
  const body = new T.MeshPhysicalMaterial({
    side: T.DoubleSide,
    metalness: 0.37,
    roughness: 0.31,
    clearcoat: 1,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.1,
    userData: { roadFinish: true },
  })
  const glass = new T.MeshStandardMaterial({
    color: 0x1e343d,
    metalness: 0.44,
    roughness: 0.09,
    envMapIntensity: 1.23,
    userData: { roadFinish: true },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float edge = 1.-saturate(dot(normal,normalize(vViewPosition)));
      diffuseColor.a = gl_FrontFacing ? .625+.36*pow(edge,1.65) : .77;
      #include <opaque_fragment>`,
    )
  }
  const cabin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
  const distant = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.31, roughness: 0.36 })
  distant.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float paintMask;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
      vColor = color * mix(vec3(1.),instanceColor,paintMask);`,
      )
  }
  const trim = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    metalness: 0.28,
    roughness: 0.39,
  })
  // The Blender mesh encodes rubber, chrome and the light lenses as
  // vertex colours so that all fittings still draw in one instanced pass.
  trim.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
      float lightLens = step(.965, diffuseColor.r);
      float chrome = smoothstep(.08,.72,diffuseColor.b) * (1.-lightLens);
      roughnessFactor = mix(.59,.18,chrome);
      metalnessFactor = mix(.06,.84,chrome);
      totalEmissiveRadiance += lightLens * diffuseColor.rgb * mix(.48,2.0,diffuseColor.b);
    `,
    )
  }
  const lanes = [9, 12.65, 16.3],
    fleet = []
  const draws = []
  function batch(name, mat, count, geometry = assets.getObjectByName(name).geometry) {
    const mesh = new T.InstancedMesh(geometry, mat, count)
    mesh.name = name
    if (mat === distant || mat === body) mesh.setColorAt(0, new T.Color())
    mesh.frustumCulled = false
    mesh.castShadow = mat !== glass && mat !== cabin
    mesh.receiveShadow = true
    if (mat === glass) mesh.renderOrder = 1
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    draws.push(mesh)
    return mesh
  }
  assets.traverse((o) => o.material?.dispose())
  const families = cars.map((name) => {
    const model = assets.getObjectByName(name + 'Paint')
    const dims = { ...model.userData, name: model.name }
    return {
      ...dims,
      paint: batch(name + 'Paint', body, 48),
      glass: batch(name + 'Glass', glass, 48),
      trim: batch(name + 'Trim', trim, 48),
      interior: batch(
        name + 'Cabin',
        cabin,
        48,
        cabinGeometry(dims, assets.getObjectByName(dims.pose + 'Driver')),
      ),
      far: batch(name + 'Distance', distant, 48, distantCar(dims)),
    }
  })
  const occlusion = document.createElement('canvas')
  occlusion.width = occlusion.height = 128
  const ctx = occlusion.getContext('2d')
  ctx.filter = 'blur(7px)'
  ctx.fillStyle = 'rgba(4,6,8,.92)'
  ctx.fillRect(18, 17, 92, 94)
  ctx.filter = 'blur(3px)'
  for (const u of [36, 92]) for (const v of [25, 103]) ctx.fillRect(u - 5, v - 6, 10, 12)
  const shadow = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(occlusion), transparent: true, depthWrite: false }),
    120,
  )
  shadow.frustumCulled = false
  scene.add(shadow)
  draws.push(shadow)
  const wheels = batch('Wheel', trim, 480)
  for (const side of sides)
    for (let lane = 0; lane < 3; lane++) {
      const n = lane === 2 ? 22 : 18
      for (let i = 0; i < n; i++) {
        const family = families[(i + [1, 1, 3][lane] + (side === 1 ? 0 : 1)) % cars.length]
        const color = new T.Color(finishes[Math.floor(random() * finishes.length)])
        fleet.push({
          side,
          offset: side * lanes[lane],
          speed: side * (20 - 1.6 * lane),
          start: 1173 * ((i + random() * 0.67) / n) + (2 - lane) * 6.2,
          family,
          color,
        })
      }
    }
  // Three curb spaces on the Acosta tour use the same batches, without
  // seated drivers or spinning wheels. The simulation has its own lots.
  for (const [u, name, tint] of [
    [28, 'GT', 0xcdd2d5],
    [42, 'Cross', 0x21574a],
    [57, 'Trail', 0x841e39],
  ]) {
    const [east, south] = bayPoint(u, -7.76)
    fleet.push({
      parked: new T.Vector3(east, 0.091, south),
      family: families[cars.indexOf(name)],
      speed: 0,
      color: new T.Color(tint),
    })
  }
  const frustum = new T.Frustum(),
    view = new T.Matrix4(),
    bounds = new T.Sphere(new T.Vector3(), 4)
  const wheel = new T.Object3D(),
    car = new T.Object3D(),
    matrix = new T.Matrix4(),
    contact = new T.Matrix4()
  return (time, camera) => {
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const draw of draws) draw.count = 0
    for (const { start, speed, offset, side, family, color, parked } of fleet) {
      let steer = 0
      if (parked) {
        car.position.copy(parked)
        car.rotation.set(0, Math.PI - bayAngle, 0, 'YXZ')
      } else {
        const s = ((((start - speed * time) % 1173) + 1173) % 1173) - 213
        const width = deckOffset(s, offset)
        const slope = deckOffset(s + 0.5, offset) - deckOffset(s - 0.5, offset)
        const heading = angle - Math.atan(slope)
        car.position.set(x + s * co + si * width, deckHeight(s) - 0.002, z + s * si - co * width)
        car.rotation.set(
          0,
          -heading + (side > 0 ? Math.PI : 0),
          -side * Math.atan((deckHeight(s + 0.5) - deckHeight(s - 0.5)) / Math.hypot(1, slope)),
          'YXZ',
        )
        // Steering angle as the bridge forks.
        const bend = deckOffset(s + 1, offset) - 2 * width + deckOffset(s - 1, offset)
        steer = Math.atan((-side * 2 * family.axle * bend) / Math.pow(1 + slope * slope, 1.5))
      }
      const distance = car.position.distanceToSquared(camera.position)
      bounds.center.copy(car.position)
      if (distance > 900 * 900 || !frustum.intersectsSphere(bounds)) continue
      car.updateMatrix()
      if (distance < 380 * 380) {
        contact
          .makeScale(family.length * 1.42, 1, family.width * 1.46)
          .setPosition(family.front - family.length / 2, 0.024, 0)
        shadow.setMatrixAt(shadow.count++, matrix.multiplyMatrices(car.matrix, contact))
      }
      const { paint, glass, trim, interior, far, axle, radius, track } = family
      if (distance > 125 * 125) {
        far.setColorAt(far.count, color)
        far.setMatrixAt(far.count++, car.matrix)
        continue
      }
      paint.setColorAt(paint.count, color)
      paint.setMatrixAt(paint.count++, car.matrix)
      glass.setMatrixAt(glass.count++, car.matrix)
      trim.setMatrixAt(trim.count++, car.matrix)
      if (!parked) interior.setMatrixAt(interior.count++, car.matrix)
      for (const a of sides)
        for (const b of sides) {
          wheel.position.set(a * axle, radius, b * track)
          wheel.scale.setScalar(radius)
          wheel.rotation.set(
            0,
            (b === 1 ? 0 : Math.PI) + (a === 1 ? steer : 0),
            (-b * time * Math.abs(speed)) / radius,
            'YXZ',
          )
          wheel.updateMatrix()
          wheels.setMatrixAt(wheels.count++, matrix.multiplyMatrices(car.matrix, wheel.matrix))
        }
    }
    for (const draw of draws) {
      draw.visible = draw.count > 0
      if (!draw.visible) continue
      draw.instanceMatrix.needsUpdate = true
      if (draw.instanceColor) draw.instanceColor.needsUpdate = true
    }
  }
}
