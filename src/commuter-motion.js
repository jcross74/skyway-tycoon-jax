import { Vector3, Quaternion, Euler, MathUtils } from 'three'
import { treadDepth, riserHeight, platformHeight } from './platform.js'
import { walkingStep } from './riders.js'
import { railLevel, railScale } from './guideways.js'

export const stationSize = 2.08
const { sin, cos, PI } = Math
const { smoothstep, lerp } = MathUtils

// A stride is two footfalls. Over a contact half-cycle subtract exactly
// the root's forward displacement. The swing goes from the preceding tread
// to the following one, lifting early uphill and lowering late downhill.
export function footTarget(m, side, sole, station) {
  const stride = m.stride
  const p = ((m.phase + (side < 0 ? 0.5 : 0)) % 1) * 2
  const t = p % 1,
    swing = p >= 1
  const amount = m.stairBlend ?? Number(!!m.slope)
  const slope = m.slope || m.stairSlope || 0
  const step = lerp(station ? walkingStep / stationSize : 0.62, treadDepth / stationSize, amount)
  // Some boots are longer than the tread. Let the heel overhang on
  // ascent and the toe on descent, with clearance on the riser side.
  const overhang = Math.max(0, (sole[1] - sole[0] - step) * 0.5 + 0.022)
  const delay = 0.245 - 0.65 * Math.max(0, step - (sole[1] - sole[0]) - 0.044)
  const advance = lerp(
    smoothstep(t, 0, 1),
    slope > 0 ? smoothstep(t, delay, 0.89) : smoothstep(t, 0.11, 1 - delay),
    amount,
  )
  const move = 0.5 - t + (swing ? 2 * advance - 1 : 0)
  const arc = swing ? sin(t * PI) : 0
  const roll = swing
    ? 0.44 * sin((0.902 * t + 0.192) * PI)
    : 0.25 * smoothstep(t, 0.67, 1) - 0.125 * (1 - smoothstep(t, 0, 0.21))
  const pitch = lerp(roll, arc * 0.045 * slope, amount) * stride
  const pivot = pitch > 0 ? sole[1] : sole[0]
  const offset = (sole[1] + sole[0]) * 0.5 + slope * amount * overhang
  let rise = 0
  if (amount) {
    const up = slope > 0
    const lift = up ? smoothstep(t, 0, 0.65) : smoothstep(t, 0.35, 1)
    // Tread tops are level with their upper edge. Transform each top
    // through railLevel before blending so the topmost risers fit too.
    const level = (d) => {
      const delta = riserHeight * (0.5 + slope * (0.5 - t + d))
      const dy =
        m.scale === railScale && m.y != null
          ? (railLevel(Math.min(m.y + delta, platformHeight)) - railLevel(m.y)) / railScale
          : delta
      return Math.max(m.floor ?? -Infinity, Math.min(m.ceiling ?? Infinity, dy))
    }
    // The riser under the other shoe can be taller than the next one.
    // Preserve that intermediate height as the swinging foot passes it.
    const y = !swing
      ? level(0)
      : lift < 0.5
        ? lerp(level(-1), level(0), 2 * lift)
        : lerp(level(0), level(1), 2 * lift - 1)
    rise = (amount * y) / stationSize
  }
  return {
    z: (step * move - offset) * stride + side * 0.048 * (1 - stride) + pivot * (1 - cos(pitch)),
    y: rise + pivot * sin(pitch) + arc * stride * lerp(0.072, 0.046, amount),
    pitch,
    // Local sole center for the contact shadow. On the stairs only the
    // supporting shoe has a contact plane, the other crosses two risers.
    contact: swing ? 1 - smoothstep(arc * stride, 0, amount ? 0.25 : 0.9) : 1,
    height: rise,
  }
}

// Solve an anatomical two-link chain toward an ankle, with the knee
// constrained to the forward plane. The pelvis is lowered to stay within
// reach before solving either leg, avoiding a stretched trailing shin.
function kneeAt(hip, ankle, a, b, result, axis) {
  axis.subVectors(ankle, hip)
  const d = axis.length()
  axis.divideScalar(d)
  const along = (a * a - b * b + d * d) / (2 * d)
  const bend = Math.sqrt(Math.max(0, a * a - along * along))
  result
    .set(0, 0, 1)
    .addScaledVector(axis, -axis.z)
    .normalize()
    .multiplyScalar(bend)
    .addScaledVector(axis, along)
    .add(hip)
}

// All control points are expressed in the same actor-local space as the
// rest mesh. The packed skin only needs the transform from rest to posed.
export function animateCommuter({ joints, sole, name }, bones) {
  const euler = new Euler(),
    lift = new Quaternion(),
    tempRotation = new Quaternion(),
    temp = new Vector3(),
    axis = new Vector3(),
    origin = new Vector3()
  const states = {}
  for (const b of bones) {
    const rest = new Vector3(...joints[b.name])
    states[b.name] = { rest, position: new Vector3(), rotation: new Quaternion(), matrix: b.matrixWorld }
  }
  function transform(j) {
    origin.copy(j.rest).applyQuaternion(j.rotation).negate().add(j.position)
    j.matrix.makeRotationFromQuaternion(j.rotation).setPosition(origin)
  }
  function rotate(j, base, x = 0, y = 0, z = 0) {
    j.position.copy(j.rest).applyMatrix4(base.matrix)
    j.rotation.setFromEuler(euler.set(x, y, z, 'YXZ')).premultiply(base.rotation)
    transform(j)
  }
  function point(j, next, src, dst) {
    j.position.copy(src)
    j.rotation.setFromUnitVectors(
      axis.subVectors(next.rest, j.rest).normalize(),
      temp.subVectors(dst, src).normalize(),
    )
    transform(j)
  }
  const { pelvis, spine_01: lumbar, spine_02: middle, spine_03: chest, neck_01: neck, head } = states
  // Flex forward and then upward, rather than swinging sideways into
  // another fan. Elevations are relative to the chest, so the forearm
  // can lead the elbow and the wrist can stay upright on the punch.
  function raise(j, d, angle, spread, weight, roll = 0) {
    lift.setFromEuler(euler.set(-angle, 0, d * (spread - PI / 2), 'XYZ')).premultiply(chest.rotation)
    if (roll) lift.multiply(tempRotation.setFromEuler(euler.set(roll, 0, 0)))
    j.rotation.slerp(lift, weight)
    transform(j)
  }
  const sides = [1, -1].map((d) => {
    const side = (name) => states[name + (d > 0 ? '_l' : '_r')]
    const thigh = side('thigh'),
      calf = side('calf'),
      foot = side('foot')
    const a = calf.rest.distanceTo(thigh.rest),
      b = calf.rest.distanceTo(foot.rest)
    return {
      d,
      a,
      b,
      thigh,
      calf,
      foot,
      sole: sole.map((z) => z - foot.rest.z),
      ball: side('ball'),
      hip: new Vector3(),
      ankle: new Vector3(),
      knee: new Vector3(),
      collar: side('clavicle'),
      // Taller riders bend their elbows more under the window header.
      reach: smoothstep(
        side('upperarm').rest.y + d * (side('middle_01').rest.x - side('upperarm').rest.x),
        1.92,
        2.145,
      ),
      arm: side('upperarm'),
      elbow: side('lowerarm'),
      hand: side('hand'),
      finger: side('middle_01'),
      tip: side('middle_02'),
    }
  })
  return function pose(m) {
    const { stride, seed = 0, phase, slope } = m
    const cheer = m.reduce ? 0 : MathUtils.clamp(m.cheer ?? 0, 0, 1) * (1 - stride)
    const dip = sin(PI * cheer)
    const time = m.reduce ? 0 : m.time
    const idle = time * (1.35 + 0.09 * (seed % 5)) + seed * 3.1
    const angle = phase * 2 * PI
    const stairs = m.stairBlend ?? Number(!!slope)
    const incline = slope || m.stairSlope || 0
    const twist = cos(angle) * stride
    const weight = sin(angle) * stride
    const shift = (1 - stride) * sin(0.61 * idle)
    const breath = sin(idle) * 0.004
    const lean = (0.041 + stairs * (0.052 + 0.05 * incline)) * stride
    pelvis.rotation.setFromEuler(euler.set(0.012 * stride, -0.091 * twist, -0.04 * weight + 0.018 * shift))
    pelvis.position.copy(pelvis.rest)
    pelvis.position.x += weight * lerp(0.032, 0.047, stairs) + shift * 0.026
    pelvis.position.z += stride * (stairs * (0.022 + 0.035 * (incline - 1)) - 0.031)
    // Highest point near mid-stance. On steep stairs stay low between steps.
    let drop =
      lerp(-0.013 + breath, -0.019 - 0.041 * cos(angle) ** 2, stride) +
      stairs * (0.066 - 0.004 * cos(2 * angle) - 0.016 * incline * sin(2 * angle)) -
      0.046 * dip
    for (const leg of sides) {
      const { d, thigh, hip, ankle, foot, a, b } = leg
      const goal = footTarget(m, d, leg.sole, !!m.station)
      leg.pitch = goal.pitch
      leg.contact = goal.contact
      leg.height = goal.height
      leg.center = goal.z + (leg.sole[0] + leg.sole[1]) * 0.5
      hip.subVectors(thigh.rest, pelvis.rest).applyQuaternion(pelvis.rotation).add(pelvis.position)
      ankle.set(
        d * lerp(0.115, 0.078, stride),
        goal.y + foot.rest.y * cos(goal.pitch),
        goal.z + foot.rest.y * sin(goal.pitch),
      )
      const lateral = (hip.x - ankle.x) ** 2 + (hip.z - ankle.z) ** 2
      const reach = Math.sqrt(Math.max(0.01, (a + b - 0.004) ** 2 - lateral))
      drop = Math.min(drop, ankle.y + reach - hip.y)
    }
    pelvis.position.y += drop
    transform(pelvis)
    rotate(lumbar, pelvis, lean * 0.38, 0.055 * twist, 0.028 * weight)
    rotate(middle, lumbar, lean * 0.32, 0.056 * twist, 0.018 * weight)
    rotate(chest, middle, lean * 0.3 + breath - 0.024 * cheer, 0.061 * twist + shift * 0.045, -0.014 * shift)
    // Look toward the next tread while descending. Small glances and a
    // slower weight transfer keep adjacent waiting passengers independent.
    rotate(neck, chest, -lean * 0.5 + stairs * 0.062, -0.041 * twist, -0.022 * weight)
    rotate(
      head,
      neck,
      -lean * 0.34 + stairs * (incline < 0 ? 0.19 : 0.033) + 0.024 * sin(idle * 0.71) - 0.14 * cheer,
      -0.026 * twist + sin(idle * 0.58) * (0.055 + 0.21 * (1 - stride)),
      0.015 * cos(idle),
    )
    for (const leg of sides) {
      const { d, hip, knee, ankle, a, b, thigh, calf, foot, ball, collar, arm, elbow, hand, finger, tip } =
        leg
      hip.y += drop
      kneeAt(hip, ankle, a, b, knee, axis)
      point(thigh, calf, hip, knee)
      point(calf, foot, knee, ankle)
      foot.position.copy(ankle)
      foot.rotation.setFromEuler(euler.set(leg.pitch, d * 0.067 * (1 - stairs), 0, 'YXZ'))
      transform(foot)
      rotate(ball, foot)
      // Counter-swing with a delayed elbow. In the bind pose both arms
      // extend along X, so lower them about Z before adding swing.
      const swing = d * stride * cos(angle - 0.22)
      // The chant drives the lift, dip and second punch. A seeded lead
      // hand and a slight change of reach keep the two sides independent.
      const liftAmount = cheer + (cheer ? 0.057 * d * sin(seed * 3.8 + 1) * dip : 0)
      const spread = cheer ? sin(1.71 * seed + 2.25 * d) : 0
      const tuck = m.cabin ? leg.reach : 0
      const shoulder = lerp(0.89, 0.39, leg.reach)
      const raising = smoothstep(liftAmount, 0, 0.32)
      rotate(collar, chest, 0, 0.045 * twist, d * lerp(-0.14, shoulder, liftAmount))
      rotate(
        arm,
        collar,
        0.1 + swing * (0.31 - 0.105 * stairs) + 0.022 * sin(idle + 0.7 * d),
        0,
        -d * (1.244 - 0.025 * stairs - (name === 'David' ? 0.085 : 0)),
      )
      if (cheer) {
        const arc = (2.98 + 0.1 * spread) * liftAmount - (m.cabin ? 0.91 : 0.49) * dip
        const flare = 0.33 + 0.09 * spread + 0.19 * dip + (m.cabin ? 0.715 * tuck : 0.115) * liftAmount
        raise(arm, d, arc, flare, raising)
      }
      rotate(elbow, arm, 0, -d * (0.29 - 0.11 * swing + 0.09 * stairs), -d * 0.065)
      // Share pronation between the forearm and wrist. The fingers
      // fold back into the palm instead of curling across the face.
      const roll = liftAmount * (1.3 + 0.26 * spread)
      if (cheer) {
        const arc = (3.046 - 0.08 * spread) * liftAmount + (m.cabin ? 1.085 : 0.81) * dip
        const flare = m.cabin ? 0.05 - 0.21 * tuck + 0.07 * spread : 0.19 + 0.23 * spread
        raise(elbow, d, arc, flare, raising, -0.65 * roll)
      }
      const grip = smoothstep(cheer, 0, 0.48)
      const open = !m.cabin && spread > 0.44
      rotate(hand, elbow, -0.35 * roll, d * (0.035 + 0.105 * liftAmount * spread), d * 0.046)
      rotate(finger, hand, 0, 0, -d * lerp(0.28, open ? 0.12 : 1.48, grip))
      rotate(tip, finger, 0, 0, -d * lerp(0.45, open ? 0.15 : 1.53, grip))
    }
    return sides
  }
}
