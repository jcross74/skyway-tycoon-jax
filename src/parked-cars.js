const families = ['Sedan', 'Pickup', 'Utility', 'Sport', 'GT', 'Cross', 'Summit', 'Trail', 'Volt']

// Capture the lot's coordinate frame while its landmark is being assembled.
// Keep parked vehicles out of both the static roof survey and the simulation.
export function parkedCar({ scene, point }, x, z, ground, yaw, color) {
  const [worldX, y, worldZ] = point(x, ground + 0.01, z)
  const [eastX, , eastZ] = point(x + 1, ground, z)
  const rotation = yaw - Math.atan2(eastZ - worldZ, eastX - worldX)
  // Stable choices even if another district is added earlier in the scene.
  const hash = Math.imul(Math.round(worldX * 10), 73856093) ^ Math.imul(Math.round(worldZ * 10), 19349663)
  const seed = (hash ^ (hash >>> 16)) >>> 0
  const cars = (scene.userData.parkedCars ??= [])
  cars.push({
    x: worldX,
    y,
    z: worldZ,
    yaw: rotation + ((seed % 13) - 6) * 0.004,
    family: families[seed % families.length],
    color,
    // Stalls are drawn at real scale, smaller than the overhead traffic.
    scale: 1,
  })
}
