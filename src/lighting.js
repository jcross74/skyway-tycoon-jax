import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
} from 'three'
import { project } from './game.js'
import { updateBridgeLights, paintBridgeLights } from './bridges.js'
import { installSignLights, updateSignLights } from './sign-lights.js'

const smooth = (a, b, t) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

// Keep the same service clock and finances. The unplayed hours pass between
// the last train and the first train of the morning.
export function daylight(minutes) {
  const morning = minutes < 720
  const night = morning ? 0.36 * (1 - smooth(420, 469, minutes)) : smooth(1015, 1090, minutes)
  const gold = morning ? 1 - smooth(420, 506, minutes) : smooth(940, 1028, minutes) * (1 - night)
  return { night, gold }
}

const noon = new Color(0xfff3d8),
  sunset = new Color(0xffd692),
  moon = new Color(0x8edfff)
const skyDay = new Color(0xe5fbff),
  skyDusk = new Color(0xfff6ec),
  skyNight = new Color(0x7bbdff)
const groundDay = new Color(0x80d1f1),
  groundNight = new Color(0x4083a8)
const csx = project(30.32447, -81.66407)

// A single depth-tested point batch lights the roads and the hanging bulbs
// at venues. Heads and halos share a radial falloff with no light per lamp.
export function installLighting(w, roads) {
  const lamps = w.scene?.userData.lamps ?? []
  for (const [type, bridge, points] of roads) {
    if (bridge || !['primary', 'secondary', 'trunk', 'tertiary'].includes(type)) continue
    const offset = type === 'trunk' ? 11 : type === 'primary' ? 9 : 7
    let next = 21,
      side = 1
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z
      const length = Math.hypot(dx, dz)
      for (; next < length; next += 54) {
        const px = x + (dx * next + side * dz * offset) / length,
          pz = z + (dz * next - side * dx * offset) / length
        if (!w.isWater({ x: px, z: pz })) lamps.push([px, 4.5, pz, 0xffc775])
        side *= -1
      }
      next -= length
    }
  }
  if (w.fallback) {
    w.lamps = lamps
    loadSignOverlay(w)
    return
  }
  installSignLights(w.scene)
  const positions = [],
    colors = [],
    tint = new Color()
  for (const [x, y, z, c] of lamps) {
    positions.push(x, y, z)
    colors.push(...tint.setHex(c).toArray())
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const mat = new ShaderMaterial({
    vertexColors: true,
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
    uniforms: { strength: { value: 0 }, diameter: { value: 4 } },
    vertexShader: `
      varying vec3 lamp;
      uniform float diameter;
      void main(){
        lamp=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=diameter;
      }`,
    fragmentShader: `
      varying vec3 lamp;
      uniform float strength;
      void main(){
        float r=2.*length(gl_PointCoord-vec2(.5));
        float a=1.-smoothstep(.04,.23,r)+.40*pow(max(0.,1.-r),3.);
        gl_FragColor=vec4(lamp,strength*a);
      }`,
  })
  w.lights = new Points(g, mat)
  w.lights.name = 'Jacksonville street and venue lights'
  w.lights.visible = false
  w.scene.add(w.lights)
}

export function updateLighting(w, minutes) {
  const { night, gold } = daylight(minutes)
  w.night = night
  w.gold = gold
  if (w.fallback) return
  // Dawn still has lit windows, but the first trains are already in sunshine.
  const shade = night ** 2
  w.sky.color
    .copy(skyDay)
    .lerp(skyDusk, gold * 0.6)
    .lerp(skyNight, shade)
  w.sky.groundColor.copy(groundDay).lerp(groundNight, shade)
  w.sky.intensity = 1.9 - shade * 1.24
  w.sun.color
    .copy(noon)
    .lerp(sunset, gold * 0.6)
    .lerp(moon, shade)
  w.sun.intensity = 2.64 + gold * 0.12 - shade * 2.29
  const city = w.scene.userData
  city.windowLight.value = night
  if (city.officeLights) {
    city.officeLights.visible = night > 0.01
    city.officeLights.material.opacity = 0.86 * night
  }
  for (const { normal, game } of city.csx || []) {
    game.visible = w.homeGame && minutes >= 12 * 60
    normal.visible = !game.visible
  }
  updateSignLights(w.scene, night)
  w.lights.visible = night > 0.01
  w.lights.material.uniforms.strength.value = night
  w.lights.material.uniforms.diameter.value =
    Math.min(26, Math.max(4, w.scale * 3.5)) * w.renderer.getPixelRatio()
  updateBridgeLights(w)
}

// The fixed-angle map has no live building meshes. Project only the visible
// parts of each sign, using the same origin and scale as the daytime tiles.
async function loadSignOverlay(w) {
  const image = new Image()
  image.src = '/signs/lights.webp'
  try {
    const [patches] = await Promise.all([
      fetch('/signs/lights.json').then(r => r.json()), image.decode(),
    ])
    w.signOverlay = { image, patches }
    w.dirty = true
  } catch {
    console.warn('Night signage unavailable. Keeping the signs in the base map.')
  }
}

function paintSignOverlay(ctx, w, game) {
  if (!w.signOverlay || (!game && w.night <= .01)) return
  const { image, patches } = w.signOverlay
  const origin = w.screen({x:0, z:0})
  const message = game ? 'game' : 'normal'
  ctx.save()
  for (const [sx, sy, width, height, left, top, density, state] of patches) {
    const afternoon = state === 'afternoon'
    if (afternoon) {
      if (!game || w.night === 1) continue
    } else if (w.night <= .01 || (state && state !== message)) continue
    const x = origin.x + left*w.scale, y = origin.y + top*w.scale
    const k = w.scale / density
    if (x > w.w || y > w.h || x + width*k < 0 || y + height*k < 0) continue
    ctx.globalAlpha = afternoon ? 1 : w.night ** 2
    ctx.drawImage(image, sx, sy, width, height, x, y, width*k, height*k)
  }
  ctx.restore()
}

// In fixed-angle mode the city is one prerendered image. Tint that image
// before drawing the illuminated signs, moving fleet and transit overlays.
export function paintLighting(ctx, w) {
  ctx.save()
  if (w.gold) {
    ctx.fillStyle = '#ffb23b'
    ctx.globalAlpha = w.gold * 0.067
    ctx.fillRect(0, 0, w.w, w.h)
  }
  if (w.night > 0.01) {
    ctx.fillStyle = '#032737'
    ctx.globalAlpha = w.night ** 2 * 0.72
    ctx.fillRect(0, 0, w.w, w.h)
    ctx.fillStyle = '#ffd685'
    ctx.globalAlpha = w.night * 0.84
    const d = Math.min(3, Math.max(1.2, w.scale * 0.8))
    for (const [x, y, z] of w.lamps) {
      const p = w.screen({ x, z }, y)
      if (p.x < 0 || p.x > w.w || p.y < 0 || p.y > w.h) continue
      ctx.fillRect(p.x - d * 0.5, p.y - d * 0.5, d, d)
    }
  }
  ctx.restore()
  paintBridgeLights(ctx, w)
  const game = w.homeGame && w.kismetMinutes >= 720
  if (game && !w.signOverlay) {
    const p = w.screen({ x: csx.x + 23 * Math.sin(0.3), z: csx.z + 23 * Math.cos(0.3) }, 96.62)
    const a = w.rotation - 0.3
    ctx.save()
    ctx.transform(w.scale * Math.cos(a), w.scale * w.st * Math.sin(a), 0, w.scale * w.ct, p.x, p.y)
    ctx.fillStyle = '#007781'
    ctx.fillRect(-26, -6, 52, 12)
    ctx.fillStyle = '#fff6d5'
    ctx.textAlign = 'center'
    ctx.font = '900 10px Arial, sans-serif'
    ctx.fillText('GO JAGS', 0, 3.5, 48)
    ctx.restore()
  }
  paintSignOverlay(ctx, w, game)
}
