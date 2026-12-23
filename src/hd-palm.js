import { CanvasTexture, ImageLoader, SRGBColorSpace } from 'three'

// Preserve the exact crown, trunk lean and root of the palm it replaces.
// Only the two lower cells of the original tree atlas are needed here.
export async function palmAtlas() {
  const bark = await new ImageLoader().loadAsync('/hd-palm-bark.webp')
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  for (let i = 0; i < 5; i++) {
    ctx.save()
    ctx.translate(762, i * 102)
    ctx.scale(1, i % 2 ? -1 : 1)
    ctx.drawImage(bark, 0, i % 2 ? -103 : 0, 268, 103)
    ctx.restore()
  }
  paintFan(ctx)
  const atlas = new CanvasTexture(canvas)
  atlas.colorSpace = SRGBColorSpace
  atlas.repeat.y = 2
  atlas.anisotropy = 4
  return atlas
}

// The alpha test is shared by the visible pass and Three's shadow pass.
export function sunlight(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    #if NUM_DIR_LIGHTS > 0
      if (vMapUv.x < .5) {
        vec3 toSun = directionalLights[0].direction;
        vec3 toEye = normalize(vViewPosition);
        float through = pow(saturate(dot(-toSun, toEye)), 4.);
        float vein = abs(dot(normal, toSun));
        outgoingLight += diffuseColor.rgb * vec3(1., .85, .27)
          * (.12 + through * 1.48) * (.51 + .49 * vein) * (1. - dusk);
      }
    #endif
    #include <opaque_fragment>
    `,
  )
}

export function paintFan(ctx) {
  // Blades join at the base of the fan and split towards the tips.
  // A dark fold on one side of each blade picks up the transmitted sunlight.
  function stroke(x, y, endX, endY, width, color) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(endX, endY)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  stroke(256, 494, 256, 219, 10, '#88783a')
  stroke(254, 494, 254, 218, 3, '#bea866')
  for (let i = -28; i <= 28; i++) {
    const a = i * 0.057,
      noise = Math.sin(213.81 * i) * Math.cos(54.7 * i)
    const x = 256 + (207 + noise * 18) * Math.sin(a)
    const y = 285 - (234 + noise * 23) * Math.cos(a) + Math.abs(i) * 1.5
    const mid = 226 + Math.abs(i) * 4
    const width = 6 + noise * 2
    const dx = width * Math.cos(a),
      dy = width * Math.sin(a)
    ctx.beginPath()
    ctx.moveTo(256, mid)
    ctx.quadraticCurveTo(256 + (x - 256) * 0.53 - dx, (y + mid) * 0.5 - dy, x, y)
    ctx.quadraticCurveTo(256 + (x - 256) * 0.62 + dx, (y + mid) * 0.5 + dy, 256, mid + 12)
    const shade = 84 + noise * 36
    ctx.fillStyle = 'rgb(' + shade + ' ' + (shade + 32) + ' ' + shade * 0.52 + ')'
    ctx.fill()
    stroke(256, mid + 5, x, y, 1.4, '#dce68485')
  }
}
