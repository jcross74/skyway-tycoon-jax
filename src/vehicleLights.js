import { Color, Float32BufferAttribute, MeshLambertMaterial } from 'three'
import { railScale, trackOffset } from './guideways.js'

// The models store a flat color per face. Mark the lenses and panes once at
// load time so hundreds of cars can share one time-of-day uniform.
const road = new Map([
  [0xfff8c1, [1.3, 1.04, 0.61]],
  [0xfb3b25, [1, 0.045, 0.01]],
  [0xff9929, [0.77, 0.27, 0.012]],
])
const rail = new Map([
  [0xffffff, [1.4, 1.28, 1.1]],
  [0xfffcd2, [1.4, 1.21, 0.81]],
  [0xffcf71, [1.1, 0.78, 0.38]],
  [0x13384e, [0.5, 0.285, 0.105]],
  [0x285b74, [0.7, 0.45, 0.16]],
  [0x377888, [0.67, 0.41, 0.15]],
  [0x65a7ac, [0.74, 0.5, 0.165]],
  [0xffbc42, [0.88, 0.44, 0.012]],
])

export function enamelLights(world, geometries, type) {
  const previous = world.scene.userData[type + 'Lights']
  if (previous) return previous
  const palette = type === 'rail' ? rail : road
  const paint = new Color()
  for (const g of geometries) {
    if (g.hasAttribute('lamps')) continue
    const { color } = g.attributes
    const glow = new Float32BufferAttribute(new Float32Array(color.count * 3), 3)
    for (let i = 0; i < color.count; i++) {
      const tint = palette.get(paint.fromBufferAttribute(color, i).getHex())
      if (tint) glow.setXYZ(i, ...tint)
    }
    g.setAttribute('lamps', glow)
  }
  const mat = new MeshLambertMaterial({ vertexColors: true })
  if (type === 'road') mat.defines = { ...mat.defines, ROAD_PAINT: 1 }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.evening = world.scene.userData.windowLight
    shader.vertexShader =
      'attribute vec3 lamps; varying vec3 lightTint;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        #if defined(ROAD_PAINT) && defined(USE_INSTANCING_COLOR)
          // Map cars reserve pure white for paint. Lenses, glass and tyres stay neutral.
          if (min(color.r, min(color.g, color.b)) < .999) vColor.rgb = color.rgb;
        #endif
        lightTint = lamps;`,
      )
    shader.fragmentShader =
      'uniform float evening; varying vec3 lightTint;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += smoothstep(.36,.94,evening)*lightTint;',
      )
  }
  world.scene.userData[type + 'Lights'] = mat
  return mat
}

// Pool the light from the globe lamps on the tiles without extra Three.js
// lights or per-station draw calls. Station geometry uses local coordinates.
export function platformPaint(world) {
  const data = world.scene.userData
  if (data.platformPaint) return data.platformPaint
  const mat = new MeshLambertMaterial({ vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.evening = data.windowLight
    shader.vertexShader =
      'varying vec3 deck;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        deck = position;
        deck.z -= sign(deck.z) * ${trackOffset};
        if (deck.y > 23.) deck.y = 23. + (deck.y - 23.) / ${railScale};`,
      )
    shader.fragmentShader =
      'uniform float evening; varying vec3 deck;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      if(evening > .36) {
        float bulb = min(min(abs(deck.x+38.),abs(deck.x+29.6)),abs(deck.x-4.7));
        float radius = length(vec2(bulb, deck.z-11.36));
        float wash = (1.-smoothstep(1.,10.,radius))*.41;
        wash += .22*step(8.,deck.x)*step(4.,deck.z);
        wash += .19*step(deck.z,-4.);
        wash *= 1.-smoothstep(.0,5.,abs(deck.y-24.45));
        float sign = smoothstep(26.,31.,deck.y)*step(.62,diffuseColor.r);
        float lantern = step(radius,.62)*step(abs(deck.y-32.4),.6);
        totalEmissiveRadiance += (sign + lantern + wash) *
          vec3(1.,.67,.29)*diffuseColor.rgb*smoothstep(.36,.94,evening);
      }`,
      )
  }
  data.platformPaint = mat
  return mat
}
