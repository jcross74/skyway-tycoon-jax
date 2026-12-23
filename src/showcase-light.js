import * as T from 'three'
import { skyLight } from './showcase-sky.js'
import { applyReflections } from './showcase-glass.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

// Poly Haven's Kloppenheim 06 (Pure Sky), Greg Zaal & Jarod Guest, CC0.
// The sun is at column 1255 / 2048. Orient it over the west bank and split
// the bright disc out of the diffuse light so the sun can cast shadows.
export async function sunset(low) {
  const [hdr, clouds] = await Promise.all([
    new HDRLoader().loadAsync('/acosta-sky.hdr'),
    low ? null : new T.TextureLoader().loadAsync('/acosta-clouds.webp').catch(() => null),
  ])
  hdr.userData.clouds = clouds
  hdr.addEventListener('dispose', () => clouds?.dispose())
  const data = hdr.image.data
  for (let i = 0; i < data.length; i += 4) {
    const gain = Math.min(1, 24 / T.DataUtils.fromHalfFloat(data[i])) * (i > 0.508 * data.length ? 0.31 : 1)
    if (gain < 1)
      for (let j = i; j < i + 3; j++)
        data[j] = T.DataUtils.toHalfFloat(gain * T.DataUtils.fromHalfFloat(data[j]))
  }
  hdr.mapping = T.EquirectangularReflectionMapping
  return hdr
}

function current() {
  // Periodic field of capillary waves sampled at two independent wind
  // velocities. Mip filtering calms the small ripples at long range.
  const size = 256,
    data = new Uint8Array(size * size * 4)
  const waves = Array.from({ length: 28 }, (_, i) => [
    Math.round(3 + 31 * Math.sin(i * 97)),
    Math.round(9 + 49 * Math.cos(i * 7)),
    3.1 * i,
  ])
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) * Math.PI * 2) / size,
      z = (Math.floor(i / size) * Math.PI * 2) / size
    let u = 0,
      v = 0
    for (const [dx, dz, phase] of waves) {
      const slope = Math.cos(dx * x + dz * z + phase)
      u += slope * dx
      v += slope * dz
    }
    data[4 * i] = T.MathUtils.clamp(128 + u * 0.49, 0, 255)
    data[4 * i + 1] = T.MathUtils.clamp(128 + v * 0.33, 0, 255)
    data[4 * i + 3] = 255
  }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export function lightRiver(scene, renderer, hdr, low) {
  scene.background = scene.environment = hdr
  scene.backgroundRotation.y = scene.environmentRotation.y = 0.709 - 2.93
  scene.backgroundIntensity = 0.57
  scene.environmentIntensity = 0.62
  scene.fog = new T.FogExp2(0xbfc3ca, 0.0007)
  const direction = new T.Vector3(-0.95, 0.245, 0.31).normalize()
  const sun = new T.DirectionalLight(0xffcc93, 3.19)
  sun.castShadow = true
  const res = low ? 2048 : 4096
  sun.shadow.mapSize.set(res, res)
  Object.assign(sun.shadow.camera, { left: -186, right: 186, bottom: -138, top: 138, near: 1, far: 2000 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.000023
  sun.shadow.normalBias = 0.046
  sun.shadow.radius = 1.5
  scene.add(sun, sun.target, new T.HemisphereLight(0xa2c5ef, 0x9e8466, 0.49))
  skyLight(scene, hdr, low, direction, sun)

  const mirror = new T.PerspectiveCamera()
  const reflection = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  const uniforms = {
    tick: { value: 0 },
    sunDir: { value: direction },
    sea: { value: current() },
    image: { value: reflection.texture },
    cameraSize: { value: new T.Vector2() },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D image,sea;
      uniform vec2 cameraSize;
      uniform vec3 sunDir;
      uniform float tick;
      varying vec3 p;
      void main(){
        vec3 d=cameraPosition-p;
        float dist=length(d);
        vec3 view=d/dist;
        vec2 uv=gl_FragCoord.xy/cameraSize;
        uv.y=1.-uv.y;
        vec2 a=texture2D(sea,p.xz/68.+vec2(-.019,.014)*tick).rg-.5;
        vec2 b=texture2D(sea,p.zx/27.+vec2(.017,.031)*tick).gr-.5;
        vec2 wind=a+.68*b;
        vec3 n=normalize(vec3(wind.x*.21,1.,wind.y*.3));
        vec2 bend=wind*vec2(.039,.137)*min(1.,450./dist);
        vec3 refl=texture2D(image,clamp(uv+bend,.001,.999)).rgb;
        float f=pow(1.-max(0.,dot(view,n)),4.);
        vec3 base=vec3(.021,.068,.077)*(1.+wind.r);
        vec3 lit=mix(base,refl*vec3(.79,.9,.96),.13+.74*f);
        float shine=max(dot(reflect(-view,n),sunDir),0.);
        lit+=vec3(1.,.67,.33)*(pow(shine,1700.)*6.+pow(shine,85.)*.13);
        gl_FragColor=vec4(mix(lit,vec3(.68,.7,.72),smoothstep(550.,2700.,dist)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const water = new T.Mesh(new T.PlaneGeometry(6500, 6500), material)
  water.rotation.x = -Math.PI / 2
  water.position.y = -1.5
  water.renderOrder = 2
  scene.add(water)
  const dir = new T.Vector3()
  // Move in whole texels in light space so the leaf shadows stay put
  // as the camera travels. The map's horizontal and vertical scales differ.
  const across = new T.Vector3(direction.z, 0, -direction.x).normalize()
  const up = direction.clone().cross(across)
  function snap(axis, step) {
    const offset = sun.target.position.dot(axis)
    sun.target.position.addScaledVector(axis, Math.round(offset / step) * step - offset)
  }
  // Take one panorama for office windows, car finishes and coach glass.
  // Position it over open water, well away from the blue bridge cables.
  // The reflected direction still changes as the viewer moves.
  const probe = new T.WebGLCubeRenderTarget(low ? 128 : 256, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  return {
    glaze(cars) {
      const camera = new T.CubeCamera(0.7, 2500, probe)
      camera.position.set(-265, 35, 360)
      sun.target.position.set(-390, 20, 386)
      sun.position.copy(sun.target.position).addScaledVector(direction, 900)
      renderer.shadowMap.needsUpdate = true
      water.visible = false
      camera.update(renderer, scene)
      applyReflections(scene, probe.texture, camera.position)
      water.visible = true
      for (const coach of cars)
        coach.traverse((o) => {
          if (o.isMesh && /^(Shield|Windows|Pane-?1|Wrap|Enamel)/.test(o.name))
            o.material.envMap = probe.texture
        })
    },
    render(camera, center, time) {
      // The reflected view and the direct image use one shadow pass.
      sun.target.position.set(center.x, 20, center.z)
      snap(across, 372 / res)
      snap(up, 276 / res)
      sun.position.copy(sun.target.position).addScaledVector(direction, 900)
      renderer.shadowMap.needsUpdate = true
      renderer.getDrawingBufferSize(uniforms.cameraSize.value)
      const scale = low ? 0.31 : 0.51
      const { x, y } = uniforms.cameraSize.value
      reflection.setSize(Math.ceil(x * scale), Math.ceil(y * scale))
      uniforms.tick.value = time
      camera.getWorldDirection(dir)
      mirror.copy(camera)
      mirror.position.y = 2 * water.position.y - camera.position.y
      dir.y *= -1
      mirror.lookAt(dir.add(mirror.position))
      water.visible = false
      renderer.setRenderTarget(reflection)
      renderer.render(scene, mirror)
      renderer.setRenderTarget(null)
      water.visible = true
      renderer.render(scene, camera)
    },
    dispose() {
      probe.dispose()
      reflection.dispose()
      uniforms.sea.value.dispose()
      sun.shadow.dispose()
    },
  }
}
