import * as T from 'three'
import { buildSkyline } from '../src/showcase-skyline.js'
import { buildBridge } from '../src/showcase-bridge.js'
import { sunset, lightRiver } from '../src/showcase-light.js'
import { loadSignArt } from '../src/sign-art.js'
import { newGame } from '../src/game.js'
import { makeService } from '../src/world.js'
import { fairCrossing } from '../src/showcase-alignment.js'

// Render only the fixed features. A moving car or Skyway train in this
// capture would appear parked in every windshield.
export async function capture() {
  const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas') })
  renderer.setSize(1024, 512)
  const [hdr, geo] = await Promise.all([
    sunset(false),
    fetch('/geo.json').then((r) => r.json()),
    loadSignArt(),
  ])
  const scene = new T.Scene()
  const hop = makeService(newGame(), ['central', 'sanmarco', 'riverplace'], fairCrossing).hops[0]
  const light = lightRiver(scene, renderer, hdr, false)
  buildSkyline(scene, geo, hop)
  buildBridge(scene, geo, hop)
  const probe = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType })
  const camera = new T.CubeCamera(0.7, 2500, probe)
  camera.position.set(-265, 35, 360)
  const sun = scene.children.find((child) => child.isDirectionalLight)
  sun.position.set(-855, 221, 279)
  // Omit the live planar water shader, which would need a second camera.
  for (const mesh of scene.children) if (mesh.material?.uniforms?.sea) mesh.visible = false
  camera.update(renderer, scene)
  const map = new T.ShaderMaterial({
    uniforms: { probe: { value: probe.texture } },
    vertexShader: 'varying vec2 coord; void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      varying vec2 coord;
      uniform samplerCube probe;
      void main(){
        vec2 a=(coord-.5)*vec2(6.2831853,3.14159265);
        vec3 dir=vec3(cos(a.y)*cos(a.x),sin(a.y),cos(a.y)*sin(a.x));
        vec3 color=textureCube(probe,dir).rgb;
        // Deep water below the riverbank. Preserve the horizon silhouette.
        color=mix(color,vec3(.045,.115,.16),smoothstep(.11,.32,-dir.y));
        gl_FragColor=vec4(1.-exp(-1.15*color),1.);
        #include <colorspace_fragment>
      }`,
  })
  renderer.render(new T.Mesh(new T.PlaneGeometry(2, 2), map), new T.Camera())
  const data = renderer.domElement.toDataURL('image/webp', 0.94)
  light.dispose()
  probe.dispose()
  renderer.dispose()
  return data
}
