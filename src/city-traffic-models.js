import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { distantCar } from './showcase-lod.js'
import { cabinGeometry, loadCars } from './showcase-cabins.js'
import { families, trafficScale } from './city-traffic-map.js'
import { passengerLens } from './hd-view.js'
import { reducedCarFinish } from './reduced-car-finish.js'

export async function loadCityCars(w, pools, parked) {
  return cityCars(w, pools, parked, await loadCars())
}

// All opaque exterior parts share one draw per body type. Only the paint
// receives the instance colour. Trim retains the original Blender colours.
function exterior(paint, trim) {
  for (const g of [paint, trim]) {
    const { color } = g.attributes
    const rgb = new T.Float32BufferAttribute(new Float32Array(color.count * 3), 3)
    for (let i = 0; i < color.count; i++) rgb.setXYZ(i, color.getX(i), color.getY(i), color.getZ(i))
    g.setAttribute('color', rgb)
    g.setAttribute(
      'paintMask',
      new T.Float32BufferAttribute(new Float32Array(color.count).fill(g === paint ? 1 : 0), 1),
    )
  }
  return mergeGeometries([paint, trim])
}

function finishesFor(city) {
  const body = new T.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 0.33,
    roughness: 0.28,
    side: T.DoubleSide,
    clearcoat: 0.93,
    clearcoatRoughness: 0.12,
  })
  const distant = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.23, roughness: 0.37 })
  const glass = new T.MeshStandardMaterial({
    color: 0x1e343d,
    metalness: 0.44,
    roughness: 0.09,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const seats = new T.MeshLambertMaterial({ vertexColors: true })
  const wheel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.31, roughness: 0.43 })
  for (const mat of [body, distant]) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.evening = city.windowLight
      shader.vertexShader =
        'attribute float paintMask, state; varying vec3 finish;\n' +
        shader.vertexShader.replace(
          '#include <color_vertex>',
          `
          vColor = color.rgb * mix(vec3(1.), instanceColor, paintMask);
          float lens = max(step(.965,color.r),step(.58,color.r)*(1.-step(.04,color.g)));
          finish = vec3(paintMask, (1.-paintMask)*lens, state);`,
        )
      shader.fragmentShader =
        'uniform float evening; varying vec3 finish;\n' +
        shader.fragmentShader.replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
          float chrome = smoothstep(.08,.72,diffuseColor.b) * (1.-finish.y);
          roughnessFactor = mix(mix(.57,.19,chrome), roughnessFactor, finish.x);
          metalnessFactor = mix(mix(.08,.8,chrome), metalnessFactor, finish.x);
          float night = smoothstep(.25,.85,evening);
          float beam = mix(.27,1.5,night) * mix(.75,1.5,diffuseColor.b);
          float brake = max(0.,finish.z) * (1.-step(.04,diffuseColor.g));
          totalEmissiveRadiance += diffuseColor.rgb * finish.y * step(0.,finish.z) * (beam+brake);`,
        )
    }
  }
  glass.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float state; varying float parked;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        '#include <color_vertex>\n parked = step(state,-.5);',
      )
    shader.fragmentShader =
      'varying float parked;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float edge = 1.-saturate(dot(normal,geometryViewDir));
        diffuseColor.a = mix(gl_FrontFacing ? .62+.36*pow(edge,1.65) : .77, .96, parked);
        #include <opaque_fragment>`,
      )
  }
  // The panorama is a daylight LDR capture. Fade its contribution at the
  // same rate as the hemisphere light, including the early morning service.
  for (const [mat, gain] of [
    [body, 2.1],
    [glass, 2.7],
    [distant, 1.2],
    [wheel, 0.9],
  ]) {
    mat.envMap = city.cityReflection ?? null
    mat.onBeforeRender = () => {
      mat.envMapIntensity = gain * (1 - 0.95 * city.windowLight.value ** 2)
    }
  }
  return { body, distant, glass, seats, wheel }
}

// The opaque compact windows use the same panorama as the near cars. Sample
// it directly instead of the blurred environment lighting on those pixels.
function compactFinish(city, distant) {
  const mat = distant.clone()
  mat.onBeforeRender = () => {
    mat.envMapIntensity = 1.55 * (1 - 0.95 * city.windowLight.value ** 2)
  }
  mat.onBeforeCompile = (shader) => {
    distant.onBeforeCompile(shader)
    shader.uniforms.carCity = { value: city.cityReflection }
    shader.vertexShader =
      'attribute float pane; varying vec3 carPane;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        carPane = vec3(0., 0., pane);
        if (pane > 0.) {
          vec2 offset = (mat3(instanceMatrix) * position).xz;
          float travel = dot(instanceMatrix[3].xz, vec2(.014, .019));
          carPane.xy = .083 * offset + .21 * vec2(sin(travel), cos(travel));
        }`,
      )
    shader.fragmentShader =
      'uniform sampler2D carCity; varying vec3 carPane;\n' +
      shader.fragmentShader
        .replace(
          '#include <lights_fragment_maps>',
          `
        if (carPane.z == 0.) {
          #include <lights_fragment_maps>
        }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          if (carPane.z > 0.) {
            vec3 ray = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
            ray.xz += carPane.xy;
            ray.y = .19 * ray.y + .26 * carPane.z - .049;
            vec3 image = textureLod(carCity, equirectUv(normalize(ray)), 1.65).rgb;
            float edge = 1. - saturate(dot(geometryViewDir, normal));
            float gain = (.33 + .48 * edge) * (1. - .95 * evening * evening);
            outgoingLight = .55 * outgoingLight + image * vec3(.63,.83,1.) * gain;
          }
          #include <opaque_fragment>`,
        )
  }
  return mat
}

export function cityCars(w, pools, parked, assets) {
  const city = w.scene.userData
  const material = finishesFor(city)
  const group = new T.Group()
  group.name = 'Street and bridge vehicles'
  group.visible = false
  const draws = []
  const maxNear = 16
  function batch(name, geom, mat, count) {
    const mesh = new T.InstancedMesh(geom, mat, count)
    mesh.name = name
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if (mat === material.body || mat === material.distant || mat === compact) {
      mesh.setColorAt(0, new T.Color())
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    }
    if (mat !== material.seats && mat !== material.wheel) {
      geom.setAttribute(
        'state',
        new T.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage),
      )
    }
    group.add(mesh)
    draws.push(mesh)
    return mesh
  }

  const models = {}
  const compact = compactFinish(city, material.distant)
  const close = reducedCarFinish(w.scene)
  let reduced = !!w.low
  const part = (name) => assets.getObjectByName(name).geometry
  const wheels = batch('Rotating tyres', part('Wheel'), material.wheel, 4 * maxNear)
  for (const name of new Set(Object.values(families))) {
    const dims = assets.getObjectByName(name + 'Paint').userData
    const count =
      pools.reduce((sum, p) => sum + (families[p.type] === name ? p.cars.length : 0), 0) +
      parked.filter((p) => p.family === name).length
    const geometry = distantCar(dims, reduced)
    models[name] = {
      ...dims,
      body: batch(
        name + ' shell',
        exterior(part(name + 'Paint'), part(name + 'Trim')),
        material.body,
        maxNear,
      ),
      glass: batch(name + ' windows', part(name + 'Glass'), material.glass, maxNear),
      seats: batch(
        name + ' cabin',
        cabinGeometry(dims, assets.getObjectByName(dims.pose + 'Driver')),
        material.seats,
        maxNear,
      ),
      shells: { [reduced]: geometry },
      medium: batch(name + ' traffic', geometry, reduced ? compact : material.distant, Math.max(1, count)),
    }
  }
  function nearMaterials() {
    const finish = reduced ? close : material
    for (const family of Object.values(models)) {
      family.body.material = finish.body
      family.glass.material = finish.glass
    }
  }
  nearMaterials()
  assets.traverse((o) => o.material?.dispose())
  const traffic = []
  pools.forEach(({ cars, type, color: tint }) => {
    const family = models[families[type]]
    const scale = trafficScale(families[type])
    const color = new T.Color(tint)
    for (const car of cars) traffic.push({ car, family, color: car.paint ?? color, scale })
  })
  for (const car of parked)
    traffic.push({
      car,
      family: models[car.family],
      color: new T.Color(car.color),
      scale: car.scale ?? 1,
      parked: true,
    })
  w.scene.add(group)

  const bounds = new T.Sphere(new T.Vector3(), 6),
    frustum = new T.Frustum(),
    projection = new T.Matrix4()
  const model = new T.Object3D(),
    tire = new T.Object3D(),
    transform = new T.Matrix4()
  const visible = []
  function draw(patches, dt) {
    if (reduced !== !!w.low) {
      reduced = !!w.low
      nearMaterials()
      for (const family of Object.values(models)) {
        const { medium, shells } = family
        const state = medium.geometry.attributes.state
        medium.geometry = shells[reduced] ??= distantCar(family, reduced)
        medium.geometry.setAttribute('state', state)
        medium.material = reduced ? compact : material.distant
      }
    }
    for (const mesh of draws) mesh.count = 0
    // The map is orthographic. In the river view select detail by distance
    // from the real perspective lens instead of the map camera behind it.
    const lens = w.follow === 'river' ? w.riverCamera() : passengerLens(w)
    const limit = lens ? (w.low ? 4 : 8) : w.low ? 8 : maxNear
    const focal = lens && lens.projectionMatrix.elements[5] * w.h * 0.5
    if (lens) {
      lens.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse),
      )
    }
    visible.length = 0
    const margin = w.scale * 6
    const high = w.scale >= (w.low ? 9.5 : 7.2)
    for (const item of traffic) {
      const { car } = item
      if (!item.parked && !car.visible) continue
      if (lens) {
        bounds.center.set(car.x, car.y, car.z)
        item.distance = bounds.center.distanceToSquared(lens.position)
        // River reflections repeat this draw. Skip distant lot details
        // sooner than moving traffic, which is visible at smaller sizes.
        if (item.distance > 500 ** 2 || !frustum.intersectsSphere(bounds)) continue
        const span = focal * item.family.length * item.scale
        if (item.distance > (span / (item.parked ? 16 : 10)) ** 2) continue
        item.close = item.distance < Math.min(125, span / (w.low ? 85 : 65)) ** 2
      } else {
        const p = w.screen(car, car.y)
        if (!car.tracked && (p.x < -margin || p.y < -margin || p.x > w.w + margin || p.y > w.h + margin))
          continue
        item.distance = car.tracked ? -1 : (p.x - w.w / 2) ** 2 + (p.y - w.h / 2) ** 2
      }
      visible.push(item)
    }
    if ((high || lens) && visible.length > limit) visible.sort((a, b) => a.distance - b.distance)
    const count = lens ? Math.min(visible.length, w.low ? 60 : 100) : visible.length
    for (let i = 0; i < count; i++) {
      const item = visible[i],
        { car, family, color, scale, parked } = item
      const { body, glass, seats, medium, axle, radius, track } = family
      const sharp = i < limit && (lens ? item.close : high)
      const shell = sharp ? body : medium
      const state = parked ? -1 : car.braking ? 1 : 0
      model.position.set(car.x, car.y, car.z)
      model.rotation.set(0, car.yaw, car.grade || 0, 'YXZ')
      model.scale.setScalar(scale)
      model.updateMatrix()
      if (patches.visible && !parked) {
        transform.copy(model.matrix).scale(unscale.setScalar(1 / scale))
        patches.setMatrixAt(patches.count++, transform)
      }
      shell.geometry.attributes.state.setX(shell.count, state)
      shell.setColorAt(shell.count, color)
      shell.setMatrixAt(shell.count++, model.matrix)
      if (!sharp) continue
      glass.geometry.attributes.state.setX(glass.count, state)
      glass.setMatrixAt(glass.count++, model.matrix)
      if (!parked) seats.setMatrixAt(seats.count++, model.matrix)
      const travel = parked ? 0 : car.speed * dt
      item.spin = (item.spin || 0) + travel / (radius * scale)
      if (travel > 0) {
        const turn = car.yaw - (item.yaw ?? car.yaw)
        item.steer = T.MathUtils.clamp(Math.atan((2 * axle * scale * Math.sin(turn)) / travel), -0.53, 0.53)
      }
      item.yaw = car.yaw
      for (const a of sides)
        for (const b of sides) {
          tire.position.set(a * axle, radius, b * track)
          tire.scale.setScalar(radius)
          tire.rotation.set(
            0,
            (b === 1 ? 0 : Math.PI) + (a === 1 ? item.steer || 0 : 0),
            -b * item.spin,
            'YXZ',
          )
          tire.updateMatrix()
          wheels.setMatrixAt(wheels.count++, transform.multiplyMatrices(model.matrix, tire.matrix))
        }
    }
    for (const mesh of draws) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      for (const buffer of [mesh.instanceMatrix, mesh.instanceColor, mesh.geometry.attributes.state]) {
        if (!buffer) continue
        buffer.clearUpdateRanges()
        buffer.addUpdateRange(0, mesh.count * buffer.itemSize)
        buffer.needsUpdate = true
      }
    }
    if (patches.visible) patches.instanceMatrix.needsUpdate = true
  }
  const unscale = new T.Vector3(),
    sides = [-1, 1]
  return { group, draw }
}
