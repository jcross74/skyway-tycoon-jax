import { CanvasTexture, SRGBColorSpace, Vector2, Vector4 } from 'three'
import { fanJerseys, fanOutfits, jaguarsTeal } from './riders.js'

// Per-shirt measurements from the packed rigs, in bind-pose metres. The
// print must fit between the shortest hem and the open neck of each top.
const cuts = [
  ['kevin', 0.98, 1.465, 0.315],
  ['nina', 1.086, 1.453, 0.31],
  ['bob', 1.05, 1.507, 0.33],
  ['anna', 1.04, 1.343, 0.3],
  ['chen', 0.978, 1.486, 0.318],
  ['david', 0.922, 1.354, 0.32],
]
export const jerseyModels = cuts.map(([name]) => name)
const materials = new WeakMap()
const prints = new Map()
const hex = (color) => '#' + color.toString(16).padStart(6, '0')

function print(index) {
  if (prints.has(index)) return prints.get(index)
  const { color, number } = fanJerseys[index]
  const light = color === 0xfffcf3
  const cloth = hex(color)
  const ink = light ? '#10191e' : '#ffffff'
  const trim = light ? hex(jaguarsTeal) : '#081417'
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = cloth
  ctx.fillRect(0, 0, 512, 512)
  // Front and back panels share one small print. The nameplate and
  // digits are embedded in the knit so they move with the shoulders.
  for (let side = 0; side < 2; side++) {
    ctx.save()
    ctx.translate(128 + side * 256, 0)
    ctx.textAlign = 'center'
    ctx.fillStyle = ink
    ctx.font = '900 32px sans-serif'
    ctx.fillText(side ? 'JACKSONVILLE' : 'JAGUARS', 0, 130, side ? 176 : 131)
    ctx.strokeStyle = '#c69c5e'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-50, 142)
    ctx.lineTo(50, 142)
    ctx.stroke()
    ctx.translate(0, 370)
    ctx.scale(1, 1.15)
    ctx.font = '1000 222px sans-serif'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 14
    ctx.strokeStyle = trim
    ctx.strokeText(number, 0, 0, 136)
    ctx.lineWidth = 4
    ctx.strokeStyle = ink
    ctx.strokeText(number, 0, 0, 136)
    ctx.fillText(number, 0, 0, 136)
    ctx.restore()
  }
  // Contrast bands at the end of each short sleeve, over a dark base
  // layer for long sleeves. Sample the outside edge for the cuff.
  for (const [x, width, shade] of [
    [480, 5, ink],
    [488, 3, '#c69c5e'],
    [495, 17, trim],
  ]) {
    ctx.fillStyle = shade
    ctx.fillRect(x, 0, width, 512)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  texture.anisotropy = 4
  prints.set(index, texture)
  return texture
}

// Reuse the ordinary character's skin, hair, trousers and packed weights.
// Only the top tile of commuter_atlas.py gets a different fabric. Use the
// rest position so raised arms never drag the digits across a sleeve.
export function jerseyMaterial(base, outfit, cabin, joints) {
  if (materials.has(base)) return materials.get(base)
  const index = fanOutfits.indexOf(outfit)
  const [, hem, neck, sleeve] = cuts[index]
  const material = base.clone()
  material.name = 'Jacksonville jersey ' + fanJerseys[index].number
  if (cabin) material.emissive.setRGB(0.92, 0.86, 0.78)
  material.customProgramCacheKey = () => 'jacksonville-jersey'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.jersey = { value: print(index) }
    shader.uniforms.cut = { value: new Vector4(hem, neck, sleeve, 0.39) }
    shader.uniforms.shoulder = { value: new Vector2().fromArray(joints.upperarm_l) }
    shader.vertexShader =
      'varying vec3 clothPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nclothPoint = position;',
      )
    shader.fragmentShader =
      `
      varying vec3 clothPoint;
      uniform sampler2D jersey;
      uniform vec4 cut;
      uniform vec2 shoulder;
    ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      #include <map_fragment>
      // The imported shoulder and sleeve use different twist weights.
      // Color the underlayer that peeks through on an overhead reach.
      vec2 joint = vec2(abs(clothPoint.x), clothPoint.y) - shoulder;
      bool body = vMapUv.x < .6 && vMapUv.y > .4;
      // A loose hem and an exposed shoulder blade can pass through
      // the simplified fabric. Continue the print over that underlayer.
      bool torso = body && abs(clothPoint.x) < .184 &&
          clothPoint.y > cut.x - .065 && clothPoint.y < cut.y - .024;
      if (body && joint.x > -.063 &&
          abs(clothPoint.x) < cut.z - .05 && abs(joint.y) < .14) {
        diffuseColor.rgb = texture2D(jersey, vec2(.025,.54)).rgb;
      } else if (torso || (vMapUv.x > .6 && vMapUv.y > .6)) {
        float side = step(clothPoint.z, 0.);
        float x = abs(clothPoint.x);
        float chest = clamp(clothPoint.x / cut.w, -.36, .36);
        float h = clamp((cut.y - clothPoint.y) / (cut.y - cut.x), .01, .985);
        vec2 coord = vec2(.25 + .5 * side + (.5 - side) * chest, h);
        if (x > cut.z - .075) coord.x = .91 + clamp((x-cut.z+.075)/.075,0.,1.) * .085;
        diffuseColor.rgb = texture2D(jersey, coord).rgb;
        float seam = abs(h - .96);
        diffuseColor.rgb *= 1. - .17 * (1. - smoothstep(.002,.009,seam));
      }
    `,
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;')
  }
  materials.set(base, material)
  return material
}
