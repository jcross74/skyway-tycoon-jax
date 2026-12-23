import { MathUtils, Sphere, Vector3 } from 'three'

// All attractions draw from the street rig pool, including on the map.
export const visitorLimit = 28
const ramp = 0.42
const cycleLength = 1.24 // two 62 cm steps, in the street rig's scale

// Resolve each walk in the landmark's local axes while the kit is still
// building that site. Include both ends so a walker can enter the picture
// even when the far end of the aisle is outside the camera.
export function addVisitorSite({ scene, point }, name, entry, paths) {
  const extent = new Sphere()
  const guests = paths.map(({ x, z, y, toX, toZ, yaw, ...guest }) => {
    const [px, , pz] = point(x, y, z)
    const [fx, , fz] = point(toX ?? x + Math.sin(yaw), y, toZ ?? z + Math.cos(yaw))
    const length = Math.hypot(fx - px, fz - pz)
    extent.expandByPoint(new Vector3(px, y + 0.94, pz))
    if (guest.speed) extent.expandByPoint(new Vector3(fx, y + 0.94, fz))
    return {
      ...guest, x: px, y, z: pz,
      yaw: Math.atan2(fx - px, fz - pz),
      length, dx: (fx - px) / length, dz: (fz - pz) / length,
    }
  })
  extent.radius += 1.6
  ;(scene.userData.visitorSites ??= []).push({ name, guests, entry, extent })
}

export function visitorPose(path, seconds, reduced) {
  const { x, y, z, yaw, outfit, speed, pause, length } = path
  const pose = { px: x, py: y, pz: z, yaw, outfit, stride: 0, phase: -1 }
  if (!speed) return pose

  // Integrate a smooth start and stop. Position, feet and arm swing all
  // follow distance travelled, including a seek into the middle of a walk.
  const duration = length / speed + ramp
  const leg = duration + pause
  const time = ((reduced ? 0 : seconds) + 2 * leg * path.offset) % (2 * leg)
  const returning = time >= leg
  const t = time % leg
  const edge = Math.max(0, Math.min(t, duration - t))
  const u = Math.min(1, edge / ramp)
  const run = edge < ramp ? ramp * u ** 3 * (1 - u / 2) : edge - ramp / 2
  const distance = t < duration / 2 ? speed * run : length - speed * run
  const along = returning ? length - distance : distance
  pose.px += path.dx * along
  pose.pz += path.dz * along

  // Turn towards the display, linger there, then turn back down the aisle.
  const stop = t - duration
  const turn = 0.5 * (MathUtils.smoothstep(stop, 0, 0.68) + MathUtils.smoothstep(stop, pause - 0.68, pause))
  pose.yaw += Math.PI * path.turn * (returning ? 1 - turn : turn)
  if (!reduced && edge > 0) {
    pose.phase = (distance / cycleLength) % 1
    pose.stride = MathUtils.smoothstep(u, 0, 1)
  }
  return pose
}

export function visibleVisitors(world, camera, origin, frustum, bounds) {
  const visible = []
  if (!camera) return visible
  const above = camera.isOrthographicCamera
  const pixels = world.scale * camera.zoom
  // Skip outfits too small to read on the opening map. In perspective
  // keep the crowd local to the camera, even with a long river sightline.
  if (above && pixels < 1.8) return visible
  for (const { extent, guests } of world.scene.userData.visitorSites ?? []) {
    if (!frustum.intersectsSphere(extent)) continue
    if (!above && origin.distanceToSquared(extent.center) > (extent.radius + 160) ** 2) continue

    for (const [seed, path] of guests.entries()) {
      const pose = visitorPose(path, world.clock, world.reduce)
      bounds.center.set(pose.px, pose.py + 0.94, pose.pz)
      if (!frustum.intersectsSphere(bounds)) continue
      const d = bounds.center.distanceToSquared(origin)
      if (!above && d > 160 ** 2) continue
      const compact = above ? pixels < 10 : d >= 45 ** 2
      let rank = d
      if (above) {
        bounds.center.project(camera)
        rank = bounds.center.x ** 2 + bounds.center.y ** 2
      }
      // Keep the shoppers and garden walkers in detail ahead of the more
      // distant people behind the tables.
      visible.push({ ...pose, seed, d, compact, rank: rank * (path.speed ? 0.35 : 1) })
    }
  }
  visible.sort((a, b) => a.rank - b.rank)
  if (visible.length > visitorLimit) visible.length = visitorLimit
  return visible
}
