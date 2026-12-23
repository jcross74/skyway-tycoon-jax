import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { preloadCommuters } from './commuter.js'
import { scenicCommuter } from './scenic-commuter.js'
import { launchWake } from './hd-wake.js'

const scale = 0.59

// Each party moves with the deck. Only visible boats update their riders.
function riders(kind, boatIndex) {
  const positions = {
    ferry: [
      [7, -4.9, 12.08, 7.1, 0.31],
      [4, -6.9, 12.08, 7.23, -0.64],
      [8, -18.6, 12.08, -5.54, 2.96],
      [2, 21, 4.54, 5.56, 0.68],
      [9, -8.3, 4.54, 9.23, -0.23],
      [5, 3.9, 4.54, 9.3, 0.1],
    ],
    taxi: [
      [17, -15.45, 3.79, 4.51, 0.28],
      [3, -15.4, 3.79, 2.45, 1.8],
      [0, -3.73, 3.79, -0.4, 1.24],
    ],
    sail: [
      [6, -15.72, 2.86, 0, 1.51],
      [17, -12.9, 2.86, 1.22, -0.68],
    ],
  }
  const party = new T.Group()
  for (const [id, x, y, z, yaw] of positions[kind]) {
    const actor = scenicCommuter(id, id + boatIndex * 17)
    if (!actor) continue
    actor.position.set(x, y, z).multiplyScalar(scale)
    actor.rotation.y = yaw
    actor.castShadow = false
    party.add(actor)
  }
  return party
}

function lettering(kind) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#123146'
  ctx.fillRect(0, 0, 1024, 96)
  ctx.fillStyle = '#dbb46c'
  for (const y of [0, 90]) ctx.fillRect(0, y, 1024, 6)
  ctx.fillStyle = '#fff8df'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 88px sans-serif'
  const title = kind === 'ferry' ? 'S T.   J O H N S' : 'J A X   W A T E R   T A X I'
  ctx.fillText(title, 512, 51, 948)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshLambertMaterial({
    map,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  })
  const group = new T.Group()
  const ferry = kind === 'ferry'
  const geometry = new T.PlaneGeometry(ferry ? 8.12 : 7.56, ferry ? 0.815 : 0.681)
  for (const side of [-1, 1]) {
    const sign = new T.Mesh(geometry, material)
    sign.rotation.y = (side * Math.PI) / 2
    sign.position
      .set(ferry ? -2.32 : -0.91, ferry ? 11.52 : 10.052, side * (ferry ? 9.68 : 6.81))
      .multiplyScalar(scale)
    if (!ferry) sign.rotateX(-0.167)
    group.add(sign)
  }
  return group
}

function vesselModels(scene, source, clock) {
  const { windowLight, cityReflection } = scene.userData
  const models = {}
  for (const kind of ['ferry', 'taxi', 'sail']) {
    const model = new T.Group()
    for (const item of source.children) {
      const [name, part] = item.name.split('_')
      if (name !== kind) continue
      const hull = item.clone()
      const finish = hull.material
      const gain = { Hull: 0.61, Metal: 1.24, Glass: 1.68, Cloth: 0.25, Lights: 0.11 }[part]
      finish.envMap = cityReflection ?? null
      if (part === 'Hull') {
        // Blue-green bounced light below the rub strip and faint caustics
        // just above the moving waterline.
        finish.onBeforeCompile = (shader) => {
          shader.uniforms.time = clock
          shader.uniforms.dusk = windowLight
          shader.vertexShader =
            'varying vec3 local;\n' +
            shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocal=position;')
          shader.fragmentShader =
            'varying vec3 local; uniform float time,dusk;\n' +
            shader.fragmentShader.replace(
              '#include <opaque_fragment>',
              `
            float wash=(1.-smoothstep(-.17,1.78,local.y))*(1.-dusk*.88);
            float t=local.x*1.5+sin(local.z*1.8+time*1.45)+local.y;
            float bands=sin(t+time*.86)+.36*sin(t*2.3-time*1.6+local.z);
            outgoingLight+=vec3(.021,.101,.106)*wash*(.46+.74*smoothstep(.4,1.27,bands));
            #include <opaque_fragment>
          `,
            )
        }
      }
      if (part === 'Lights')
        finish.onBeforeCompile = (shader) => {
          shader.uniforms.dusk = windowLight
          shader.fragmentShader =
            'uniform float dusk;\n' +
            shader.fragmentShader.replace(
              '#include <emissivemap_fragment>',
              '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*dusk*5.;',
            )
        }
      finish.onBeforeRender = () => {
        const night = windowLight.value
        finish.envMapIntensity = gain * (1 - 0.9 * night)
        if (part === 'Glass') finish.emissive.setRGB(0.16 * night, 0.093 * night, 0.048 * night)
      }
      // Cached city sun shadows must not leave a boat's silhouette behind.
      hull.receiveShadow = true
      model.add(hull)
    }
    if (kind !== 'sail') model.add(lettering(kind))
    models[kind] = model
  }
  return models
}

export async function riverFleet(world) {
  const [source] = await Promise.all([
    new GLTFLoader().loadAsync('/river-fleet.glb'),
    preloadCommuters(true),
  ])
  const clock = { value: 0 }
  const models = vesselModels(world.scene, source.scene, clock)
  const fleet = world.boats.map((vessel, i) => {
    const { boat, kind } = vessel
    const original = boat.children[0]
    const body = models[kind].clone()
    const people = riders(kind, i)
    body.name = 'River fleet · ' + kind
    body.visible = false
    body.add(people)
    boat.add(body)
    const wake = launchWake(world, vessel, scale)
    return { boat, body, original, people, wake }
  })
  const matrix = new T.Matrix4(),
    frustum = new T.Frustum(),
    sphere = new T.Sphere()
  return (camera) => {
    const hd = world.hdActive && camera
    if (hd) {
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
    }
    const time = (clock.value = world.reduce ? 0 : world.clock)
    for (const { boat, body, original, people, wake } of fleet) {
      original.visible = !hd
      body.visible = !!hd
      if (hd) body.rotation.copy(original.rotation)
      const visible = hd && frustum.intersectsSphere(sphere.set(boat.position, 112))
      const close =
        visible && (!camera.isPerspectiveCamera || camera.position.distanceToSquared(boat.position) < 380 ** 2)
      people.visible = close
      if (close) for (const actor of people.children) actor.userData.stand(time)
      wake(close, time)
    }
  }
}
