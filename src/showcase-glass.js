import * as T from 'three'

// Bake small repeating sets of offices. Metalness and roughness live in the
// same texture. Only the glass reflects the river, with subtly different normals
// from pane to pane. Fluorescent strips and blinds sit behind the mullions.
export function cladding(random, masonry) {
  function sheet(color) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 512, 512)
    return ctx
  }
  const base = sheet(masonry ? '#e6dfd5' : '#49606a')
  const channels = sheet('#00b90b')
  const normals = sheet('#8080ff')
  const normalField = normals.getImageData(0, 0, 512, 512)
  const glow = sheet('black')
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < (masonry ? 8 : 16); j++) {
      const x = masonry ? j * 64 + 12 : j * 32 + 1,
        y = i * 64 + (masonry ? 13 : 5)
      const width = masonry ? 40 : 30,
        height = masonry ? 43 : 51
      const shade = Math.floor(random() * 24)
      const light = random() < 0.13
      const gradient = base.createLinearGradient(0, y, 0, y + height)
      gradient.addColorStop(0, '#0b161f')
      gradient.addColorStop(0.25, 'rgb(' + [shade + 12, shade + 31, shade + 47] + ')')
      gradient.addColorStop(1, 'rgb(' + [shade + 36, shade + 61, shade + 76] + ')')
      base.fillStyle = gradient
      base.fillRect(x, y, width, height)
      channels.fillStyle = masonry ? '#004063' : '#001ab0'
      channels.fillRect(x, y, width, height)
      // A tiny bow in each sealed unit gently bends the reflected roofline.
      // Bake this once to let mipmaps filter the effect on the far skyline.
      const lean = random() * 2.0 - 1
      const pitch = random() * 1.8 - 0.9
      for (let v = 0; v < height; v++)
        for (let u = 0; u < width; u++) {
          const sx = (2 * (u + 0.5)) / width - 1,
            sy = (2 * (v + 0.5)) / height - 1
          const k = 4 * ((y + v) * 512 + x + u)
          normalField.data[k] = 127.5 + lean + 1.25 * sx * (1 - sy * sy)
          normalField.data[k + 1] = 127.5 + pitch - 1.05 * sy * (1 - sx * sx)
        }
      for (const k of [0, 1]) {
        base.fillStyle = k ? '#ffffff5c' : '#1a2734'
        base.fillRect(x - 1 + k, y, 1, height)
        base.fillRect(x, y + height - k, width, 1)
      }
      if (light) {
        glow.fillStyle = random() < 0.6 ? '#99764c' : '#6e7775'
        glow.fillRect(x + 2, y + 2, width - 4, height - 4)
        glow.fillStyle = '#ffefbe'
        glow.fillRect(x + 6, y + 9, width - 12, 2)
        glow.fillStyle = '#282221'
        glow.fillRect(x + 3, y + height - 15, width / 3, 13)
      } else if (random() < 0.22) {
        const blinds = random() * height * 0.97
        base.fillStyle = '#d6cebf62'
        base.fillRect(x + 1, y, width - 2, blinds)
        base.fillStyle = '#0d172759'
        for (let row = 2; row < blinds; row += 3) base.fillRect(x + 1, y + row, width - 2, 1)
      }
      if (masonry) {
        base.fillStyle = '#291c1844'
        base.fillRect(x - 3, y + height + 3, width + 6, 3)
        base.fillStyle = '#ffffffbd'
        base.fillRect(x - 3, y + height + 1, width + 6, 2)
        base.fillStyle = '#54453652'
        base.fillRect(x + width + 11, y - 13, 1, 64)
      }
    }
  }
  function wrap(ctx, srgb) {
    const texture = new T.CanvasTexture(ctx.canvas)
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.anisotropy = 4
    if (srgb) texture.colorSpace = T.SRGBColorSpace
    return texture
  }
  normals.putImageData(normalField, 0, 0)
  const orm = wrap(channels)
  return new T.MeshStandardMaterial({
    map: wrap(base, true),
    normalMap: wrap(normals),
    vertexColors: true,
    userData: { riverWindows: true },
    roughnessMap: orm,
    metalnessMap: orm,
    metalness: 1,
    roughness: 1,
    envMapIntensity: 0.75,
    emissiveMap: wrap(glow, true),
    emissive: 0xfff4df,
    emissiveIntensity: 0.33,
  })
}

// Reuse the ride's static river capture. Reflect a new ray for each pixel
// (including the pane normal) every frame. Projecting it onto the far bank
// keeps the horizon below the upper floors while we pass a building.
const riverReflection = /* glsl */ `
  vec3 eyeRay = normalize(vViewPosition);
  vec3 reflectedRay = inverseTransformDirection(reflect(-eyeRay, normal), viewMatrix);
  vec3 facade = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz;
  float mask = smoothstep(0.05,0.53,metalnessFactor);
  float grazing = pow(1.0-saturate(dot(eyeRay, normal)), 4.0);
  vec3 nearBank = facade - capturePosition;
  // Limit the offset on distant background blocks to avoid reversing rays.
  vec3 farRay = reflectedRay * 740.0 + nearBank * min(1., 536. / max(length(nearBank),1.));
  vec3 lookup = mix(normalize(farRay), reflectedRay, smoothstep(.13,.65,abs(reflectedRay.y)));
  vec3 city = textureCube(riverView, lookup).rgb;
  // Low-iron glass has a cool grey-green absorption at grazing angles.
  vec3 filterColor = vec3(.72,.92,1.0) * mix(vec3(.77),vColor.rgb,.30);
  float amount = mask * (.16 + .31 * grazing);
  vec3 bounced = min(city,vec3(4.0)) * filterColor;
  // Vary fluorescent light intensity between repeats of the office atlas.
  vec2 repeatCell = floor(vMapUv + 0.001);
  float level = fract(52.982 * fract(dot(repeatCell, vec2(.06711,.00584)) + .11));
  outgoingLight -= totalEmissiveRadiance * (.85 * level);
  outgoingLight += amount * (bounced - reflectedLight.indirectSpecular);
`

// Called after the once-per-ride capture. No feedback path while rendering
// into the cube, no per-frame reflection cameras for individual towers.
export function applyReflections(scene, cube, origin) {
  scene.traverse((mesh) => {
    const material = mesh.material
    if (!material) return
    if (material.userData.roadFinish) {
      material.envMap = cube
      material.needsUpdate = true
    }
    if (!material.userData.riverWindows) return
    material.onBeforeCompile = (shader) => {
      shader.uniforms.riverView = { value: cube }
      shader.uniforms.capturePosition = { value: origin }
      shader.fragmentShader =
        'uniform samplerCube riverView;\nuniform vec3 capturePosition;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          riverReflection + '\n#include <opaque_fragment>',
        )
    }
    material.needsUpdate = true
  })
}
