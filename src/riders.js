import { treadDepth, riserHeight } from './platform.js'

export const walkingStep = 1.35

// Local +Z faces forward. Queue positions are measured from the center of the
// station, keeping a clear path to the four doorways and the stairs.
const skin = [0xf2bd92, 0xc58359, 0x845037, 0x583527, 0xe1a875]
const hair = [0x2c2626, 0x39291f, 0x191d22, 0x95583b, 0x584837, 0xd4ab71, 0xaca9a6]
const jeans = 0x355878,
  slacks = 0x283446,
  black = 0x242933,
  cream = 0xf6f2e5

// Shirt, trousers, complexion, hair, height, silhouette, accessory.
const commuters = [
  [0xaf3c3a, slacks, 2, 2, 0.98, 'bun', 'tote'],
  [0xf0b534, jeans, 1, 1, 1.01, 'short', 'rucksack'],
  [0x457494, black, 0, 4, 1.04, 'short', 'phone'],
  [0x0b806f, 0xceaf80, 2, 2, 0.94, 'long', 'phone'],
  [0x425772, slacks, 3, 2, 1.06, 'short', 'case'],
  [0xe4824c, 0x36444e, 0, 3, 0.97, 'long', 'tote'],
  [0xeee8dd, 0x805846, 4, 1, 1.01, 'cap', 'rucksack'],
  [0x38746c, jeans, 0, 6, 1.02, 'short', ''],
  [0x884f7b, 0x403655, 3, 2, 0.99, 'bun', ''],
  [0x325aaa, 0xb7a584, 2, 0, 1.03, 'cap', 'case'],
  [0xf0e0a3, black, 1, 0, 0.95, 'long', ''],
  [0x528dac, 0x263d53, 0, 5, 0.98, 'bun', 'rucksack'],
  [0xbb632d, jeans, 3, 2, 1.04, 'short', ''],
  [0x36567a, 0x373c46, 4, 1, 0.97, 'long', 'phone'],
  [0x58733e, slacks, 0, 4, 1.01, 'short', 'case'],
  [0xdee8f0, jeans, 2, 0, 1.06, 'short', 'phone'],
  [0xcc5160, 0x394157, 0, 5, 0.96, 'long', 'rucksack'],
  [0x193d62, 0xc6b397, 4, 6, 1.01, 'short', ''],
]

const teal = 0x00949a,
  ink = 0x101a22,
  white = 0xfffcf3
// The last field is a single jersey digit, sized for platform zoom.
const supporters = [
  [teal, black, 2, 2, 1.04, 'cap', '', 7],
  [white, jeans, 0, 4, 0.97, 'bun', '', 8],
  [ink, 0xc4a478, 3, 2, 1.08, 'short', '', 1],
  [teal, jeans, 1, 0, 0.94, 'long', '', 0],
  [white, black, 4, 1, 1.02, 'cap', '', 7],
  [teal, 0x9b7a51, 0, 5, 0.99, 'short', '', 8],
]
const people = [...commuters, ...supporters]
export const fanOutfits = supporters.map((_, i) => commuters.length + i)

function ease(t) {
  const v = Math.max(0, Math.min(t, 1))
  return v * v * (3 - 2 * v)
}

// Two footfalls per cycle. The root travels at constant speed, so the stance
// foot moves backward at that same speed in local space and stays planted.
function footPose(phase, slope, scale) {
  const swing = phase >= 0.5
  const t = (2 * phase) % 1
  const lift = swing ? Math.sin(t * Math.PI) : 0
  const step = slope ? treadDepth : walkingStep
  let travel = 0.5 - t
  let rise = 0
  if (swing) {
    // On the ascent, lift before reaching the riser. Descending reverses
    // that timing, keeping the heel clear until it passes the tread edge.
    const forward = slope ? ease((t - (slope > 0 ? 0.22 : 0.02)) / 0.76) : ease(t)
    travel += 2 * forward - 1
    rise = 2 * ease((t - (slope > 0 ? 0 : 0.56)) / 0.44) - 1
  }
  // The tread centers are half a riser above the line joining the landings.
  const tread = slope ? (0.5 + slope * (0.5 - t + rise)) * riserHeight : 0
  return {
    z: (travel * step) / scale,
    y: (tread + lift * (slope ? 0.14 : 0.225)) / scale,
    pitch: -lift * Math.cos(t * Math.PI) * (slope ? 0.17 : 0.48),
    planted: !swing || t === 0,
  }
}

function rider({ walls, cap, quad, box }, index, phase, slope, x, base, z, turn, cheer = null, inCar = false) {
  const [shirt, pants, person, cut, height, style, item, digit] = people[index]
  const scale = inCar ? 1.14 + (height - 1) * 0.47 : height
  const jersey = digit != null
  const trim = shirt === teal ? ink : teal
  const complexion = skin[person],
    locks = hair[cut]
  const c = Math.cos(turn),
    s = Math.sin(turn)
  const phone = item === 'phone',
    backpack = item === 'rucksack'
  const walking = phase >= 0
  const angle = phase * Math.PI * 2
  const stride = walking ? Math.cos(angle) * (slope ? 0.29 : 0.49) : ((index % 3) - 1) * 0.095
  const sway = walking ? Math.sin(angle) * 0.061 : 0
  // A small knee bend leads the shout. Both feet stay on the platform.
  const dip = !inCar && cheer ? -0.115 * Math.sin(Math.PI * cheer) : 0
  const bob = walking ? (slope ? -0.06 : -0.14) + Math.sin(angle) ** 2 * (slope ? 0.195 : 0.145) : dip
  const lean = walking ? 0.064 + slope * 0.044 : 0
  const girth = (style === 'long' || style === 'bun' ? 0.91 : 1.03) + (jersey ? 0.06 : 0)
  const soles = backpack || index % 5 === 0 ? cream : 0x232634

  let torso = false
  function point(a, y, b) {
    if (torso) {
      // The shoulders counter-rotate against the advancing thigh.
      const lift = Math.max(0, y - 1.91)
      b += lift * lean - a * Math.min(1, lift) * stride * 0.21
      a += sway
      if (cheer !== null) a += lift * cheer * ((index % 4) - 1.5) * 0.043
      y += bob
    }
    return [x + scale * (a * c + b * s), base + scale * y, z + scale * (b * c - a * s)]
  }
  // Stacked cross-sections keep the limbs tapered, even in profile.
  function ring([y, cx, cz, width, depth, pitch = 0], rounded) {
    const a = width / 2,
      b = depth / 2
    const at = (u, v) => point(cx + u * a, y + pitch * v * b, cz + v * b)
    return rounded
      ? [
          at(-0.5, -1),
          at(0.5, -1),
          at(1, -0.5),
          at(1, 0.5),
          at(0.5, 1),
          at(-0.5, 1),
          at(-1, 0.5),
          at(-1, -0.5),
        ]
      : [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
  }
  function loft(color, layers, rounded = false) {
    let last = ring(layers[0], rounded)
    for (const layer of layers.slice(1)) {
      const next = ring(layer, rounded)
      walls(last, next, color)
      last = next
    }
    cap(last, color)
  }
  function block(color, a, y, b, width, height, depth) {
    loft(color, [
      [y, a, b, width, depth],
      [y + height, a, b, width, depth],
    ])
  }

  if (!slope) cap(ring([0.008, 0, 0, walking ? 0.89 : 1.25, 0.87], true), 0x99a3a0)
  for (const d of [-1, 1]) {
    const foot = d * (walking ? 0.176 : 0.235 + 0.036 * (index % 3))
    const pose = walking
      ? footPose((phase + (d < 0 ? 0.5 : 0)) % 1, slope, scale)
      : { z: d * stride + 0.099, y: 0, pitch: 0, planted: true }
    const soleDepth = slope ? 0.455 : 0.54
    const soleY = pose.y + Math.abs(pose.pitch) * soleDepth * 0.5
    const front = pose.z - 0.088
    if (pose.planted || !slope) {
      const shadowY = slope ? pose.y : 0
      cap(
        ring([shadowY + 0.013, foot, pose.z, 0.35, slope ? 0.49 : 0.65], true),
        pose.planted ? 0x616d73 : 0x99a3a0,
      )
    }
    loft(soles, [
      [soleY, foot, pose.z, 0.251, soleDepth, pose.pitch],
      [soleY + 0.16, foot, pose.z - 0.047, 0.222, 0.37, pose.pitch],
    ])
    // Solve the knee in the plane of travel with two equal-length limbs.
    const ankleY = soleY + 0.128
    const hipY = 1.91 + bob
    const reach = Math.hypot(front, hipY - ankleY)
    const bend = Math.sqrt(Math.max(0, 0.897 ** 2 - (reach / 2) ** 2)) / reach
    const kneeY = (hipY + ankleY) * 0.5 + front * bend
    const kneeZ = front * 0.5 + (hipY - ankleY) * bend
    loft(pants, [
      [ankleY, foot, front, 0.206, 0.25],
      [kneeY, d * 0.202 + sway * 0.5, kneeZ, 0.25, 0.316],
      [hipY, d * 0.187 + sway, 0, 0.342, 0.41],
    ])
  }
  torso = true
  loft(pants, [
    [1.72, 0, 0, 0.69, 0.42],
    [2.02, 0, 0, 0.69, 0.447],
  ])
  const hem = index === 8 || index === 5 ? 1.65 : 1.91
  loft(
    shirt,
    [
      [hem, 0, 0, 0.808 * girth, 0.531],
      [2.24, 0, 0, 0.736 * girth, 0.53],
      [2.93, 0, 0, 0.864 * girth, 0.553],
      [3.086, 0, 0, 0.645 * girth, 0.425],
    ],
    true,
  )
  if (index === 4 || index === 15) {
    quad(
      point(-0.14, 2.94, 0.28),
      point(-0.005, 2.57, 0.283),
      point(0.005, 2.57, 0.283),
      point(0.14, 2.94, 0.28),
      cream,
    )
  }
  if (jersey) {
    // Draw strokes directly on both faces of the moving shirt. Flipping X
    // on the back keeps both the digit and the triangle winding correct.
    const print = shirt === white ? ink : white
    for (const face of [-1, 1]) {
      if (cheer !== null) {
        const collar = (a, y) => point(face * a, y, face * 0.283)
        quad(collar(0, 2.92), collar(0.22, 3.06), collar(0.12, 3.06), collar(0, 3.0), trim)
        quad(collar(0, 2.92), collar(0, 3.0), collar(-0.12, 3.06), collar(-0.22, 3.06), trim)
      }
      const at = (x, y) => point(face * x * girth, y, face * (0.28 + 0.017 * (y - 2.24)))
      function stroke(x, y, w, h, slant = 0) {
        quad(at(x, y), at(x + w, y), at(x + w + slant, y + h), at(x + slant, y + h), print)
      }
      if (digit === 7) {
        stroke(-0.174, 2.726, 0.348, 0.112)
        stroke(-0.117, 2.22, 0.13, 0.506, 0.161)
      } else if (digit === 1) {
        stroke(-0.05, 2.22, 0.134, 0.618)
        stroke(-0.15, 2.64, 0.1, 0.112, 0.1)
        stroke(-0.143, 2.22, 0.286, 0.1)
      } else {
        for (const x of [-0.174, 0.07]) stroke(x, 2.22, 0.104, 0.618)
        for (const y of [2.22, 2.73]) stroke(-0.07, y, 0.14, 0.108)
        if (digit === 8) stroke(-0.07, 2.474, 0.14, 0.106)
      }
    }
  }
  for (const d of [-1, 1]) {
    const shoulder = d * girth * 0.416
    if (cheer !== null) {
      // The forearm folds up first, then the shoulder lifts the elbow.
      // Both window rows use the same joints, facing opposite directions.
      const reach = ease(cheer + d * (index % 2 ? 0.035 : -0.035))
      const upper = -1.38 + reach * ((inCar ? 2.35 : 2.58) + 0.12 * (index % 3))
      // Bring the fists up inside the elbows, clear of the next passenger.
      const lower = -1.49 + ease(cheer * 1.28) * (2.89 + 0.13 * d + 0.11 * (index % 4) - 2 * Math.PI)
      const jointX = shoulder + d * 0.54 * Math.cos(upper)
      const jointY = 2.91 + 0.54 * Math.sin(upper)
      const forearmZ = 0.11 + 0.15 * Math.sin(Math.PI * reach)
      function segment(a, y, b, angle, from, to, width, depth, color) {
        const mid = (from + to) / 2
        const center = point(a + d * mid * Math.cos(angle), y + mid * Math.sin(angle), b)
        box(...center, scale * (to - from), scale * width, scale * depth, color, c * d * angle)
      }
      segment(shoulder, 2.91, 0, upper, -0.12, 0.43, 0.265, 0.32, shirt)
      segment(shoulder, 2.91, 0, upper, 0.39, 0.46, 0.27, 0.33, 0xe1aa44)
      segment(shoulder, 2.91, 0, upper, 0.46, 0.56, 0.26, 0.32, trim)
      segment(jointX, jointY, forearmZ, lower, -0.075, 0.53, 0.18, 0.215, complexion)
      segment(jointX, jointY, forearmZ, lower, 0.45, 0.53, 0.202, 0.23, trim)
      segment(jointX, jointY, forearmZ, lower, 0.53, 0.79, 0.243, 0.26, complexion)
      segment(jointX - d * 0.097, jointY, forearmZ + 0.102, lower, 0.56, 0.702, 0.12, 0.12, complexion)
      continue
    }
    const elbow = d * (0.524 + (d === 1 && phone ? 0.02 : 0))
    const wrist = d * (phone && d === 1 ? 0.274 : 0.57)
    const swing = -stride * d * (d < 0 && (item === 'tote' || item === 'case') ? 0.54 : 0.91)
    const armLift = swing ** 2 * 0.54
    const elbowZ = phone && d === 1 ? 0 : swing * 0.46
    const sleeve = !jersey && (index % 3 === 1 || index === 15)
    const holding = phone && d === 1
    loft(shirt, [
      [2.38 + armLift * 0.5, elbow, elbowZ, 0.19, 0.23],
      [2.89, shoulder, 0, 0.248, 0.32],
      [3.023, shoulder * 0.94, 0, 0.154, 0.237],
    ])
    if (jersey) {
      const cuff = 2.38 + armLift * 0.5
      const stripe = ring([cuff + 0.09, elbow, elbowZ, 0.249, 0.308])
      walls(ring([cuff, elbow, elbowZ, 0.24, 0.276]), stripe, trim)
      walls(stripe, ring([cuff + 0.15, elbow, elbowZ, 0.26, 0.32]), 0xe1aa44)
    }
    if (holding) {
      loft(sleeve ? shirt : complexion, [
        [2.32, elbow, 0.05, 0.2, 0.24],
        [2.56, wrist, 0.49, 0.16, 0.18],
      ])
      block(complexion, wrist, 2.48, 0.52, 0.181, 0.182, 0.18)
      block(black, wrist, 2.565, 0.54, 0.187, 0.328, 0.066)
      block(0x88bdd5, wrist, 2.65, 0.502, 0.15, 0.216, 0.021)
    } else {
      loft(sleeve ? shirt : complexion, [
        [1.867 + armLift, wrist, 0.058 + swing, 0.155, 0.173],
        [2.452 + armLift * 0.5, elbow, elbowZ, 0.174, 0.21],
      ])
      block(complexion, wrist, 1.706 + armLift, 0.06 + swing, 0.16, 0.2, 0.203)
    }
  }

  const head = phone ? 0.102 : 0.014
  block(complexion, 0, 3.05, head / 2, 0.241, 0.224, 0.23)
  loft(
    complexion,
    [
      [3.197, 0, head + 0.047, 0.355, 0.365],
      [3.416, 0, head, 0.508, 0.534],
      [3.682, 0, head, 0.517, 0.535],
    ],
    true,
  )
  block(complexion, 0, 3.372, head + 0.275, 0.087, 0.099, 0.085)
  if (cheer !== null) block(ink, 0, 3.29 - cheer * 0.045, head + 0.257, 0.121, 0.022 + cheer * 0.089, 0.024)
  for (const d of [-1, 1]) block(black, 0.108 * d, 3.478, head + 0.269, 0.054, 0.044, 0.019)
  const long = style === 'long'
  loft(
    locks,
    [
      [long ? 2.816 : 3.33, 0, head - 0.218, long ? 0.583 : 0.393, long ? 0.261 : 0.161],
      [3.592, 0, head - 0.099, 0.565, 0.448],
      [3.608, 0, head, 0.552, 0.578],
      [3.797, 0, head, 0.51, 0.559],
      [3.866, 0, head, 0.32, 0.34],
    ],
    true,
  )
  if (style === 'bun')
    loft(
      locks,
      [
        [3.59, 0, -0.266, 0.215, 0.207],
        [3.748, 0, -0.315, 0.339, 0.29],
        [3.882, 0, -0.296, 0.203, 0.173],
      ],
      true,
    )
  if (style === 'cap') {
    loft(
      shirt,
      [
        [3.621, 0, 0, 0.592, 0.633],
        [3.82, 0, 0, 0.556, 0.5],
        [3.911, 0, 0, 0.27, 0.31],
      ],
      true,
    )
    block(jersey ? trim : shirt, 0, 3.629, 0.32, 0.537, 0.049, 0.46)
  }

  if (backpack) {
    const bag = index === 6 ? 0x98472b : 0x24405d
    for (const d of [-1, 1]) {
      loft(bag, [
        [2.41, d * 0.291, 0.24, 0.069, 0.054],
        [3.082, d * 0.236, 0.219, 0.084, 0.102],
      ])
    }
    loft(
      bag,
      [
        [2.143, 0, -0.386, 0.66, 0.38],
        [2.892, 0, -0.343, 0.622, 0.37],
        [3.052, 0, -0.301, 0.453, 0.283],
      ],
      true,
    )
    block(0x41576a, 0, 2.236, -0.582, 0.484, 0.352, 0.082)
    block(cream, 0, 2.532, -0.625, 0.394, 0.038, 0.012)
  } else if (item === 'tote' || item === 'case') {
    const bag = item === 'tote' ? 0xb76e36 : 0x433b36
    const swing = stride * 0.54
    const lift = swing ** 2 * 0.54
    for (const d of [-1, 1]) block(bag, -0.57, 1.43 + lift, 0.055 + swing + d * 0.112, 0.058, 0.343, 0.064)
    block(bag, -0.57, 0.896 + lift, 0.055 + swing, 0.248, 0.637, 0.773)
    block(0xcfb087, -0.701, 1.353 + lift, 0.055 + swing, 0.019, 0.101, 0.113)
  }
}

// +Z faces forward. A negative phase is a stationary pose.
export function buildWalker(parts, wardrobe, phase, slope = 0, cheer = null) {
  rider(parts, wardrobe, phase, slope, 0, 0, 0, 0, cheer)
}

export function buildTrainFan(parts, wardrobe, x, side, cheer) {
  rider(parts, wardrobe, -1, 0, x, 1.54 + 0.12 * cheer, side * 2.91, side > 0 ? 0 : Math.PI, cheer, true)
}
