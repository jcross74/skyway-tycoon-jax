// Match the actual frontage in geo.json, independent of polygon start vertex.
// The rest of these buildings are retained for occlusion and track clearances.
export const churchwell = {
  start: [557, -57],
  end: [588, -50],
  floors: 4,
  height: 20.4,
  wall: 0x994d36,
}
export const memorial = {
  start: [798, 2],
  end: [861, 18],
  floors: 3,
  height: 12.6,
  wall: 0xb6a995,
}

export function edgeMatches({ start, end }, [x, z], [u, v]) {
  return x === start[0] && z === start[1] && u === end[0] && v === end[1]
}

export function bayParcel(x, z, ring) {
  if (x < 550 || x > 910 || z < -100 || z > 35) return
  for (const site of [churchwell, memorial]) {
    if (
      ring.some((a, i) => {
        const b = ring[(i + 1) % ring.length]
        return edgeMatches(site, a, b) || edgeMatches(site, b, a)
      })
    )
      return site
  }
}

// The old storefront selector put a random business on every flat wall
// facing a street. Reserve both sides of Bay, including corner returns and
// the former Gator Bowl Blvd. No tenant name without a matched parcel.
const centerline = [
  [-1594, -522],
  [-1236, -428],
  [-784, -315],
  [-522, -262],
  [-279, -257],
  [-176, -233],
  [542, -48],
  [1026, 71],
  [1349, 161],
  [1530, 214],
  [1610, 263],
  [1751, 317],
  [2176, 432],
  [2308, 419],
]
export function onBayStreet(x, z) {
  if (x < -1630 || x > 2350 || z < -610 || z > 510) return false
  for (let i = 1; i < centerline.length; i++) {
    const [end, stop] = centerline[i]
    if (end < x && i + 1 < centerline.length) continue
    const [start, from] = centerline[i - 1]
    return Math.abs(z - from - ((stop - from) * (x - start)) / (end - start)) < 79
  }
  return false
}
