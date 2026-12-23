import { PerspectiveCamera } from 'three'

// Trip time in seconds on the Central express. Each location uses either
// a surveyed sightline (eye, target, vertical field of view) or a shot
// relative to the moving pair of coaches. The service owns the train pose.
const scenes = [
  [0, 'Central Station', 'lead'],
  [7, 'West Bay Street', 'window'],
  [13, '100 West Bay', [56, 5, -181, 35, 9, -165, 47]],
  [18, 'Laura Street', [41, 4.7, -84, 21, 4.2, -97, 44]],
  [24, 'Downtown', 'lead'],
  [31, 'Cowford Chophouse', [307, 6, -104, 335, 6.8, -113, 44]],
  [36, 'The Holmes Building', [399, 6, -80, 374, 5, -100, 46]],
  [41, 'The Elbow', 'window'],
  [46, 'Decca Live & SIP', [586, 6, -36, 617, 11, -45, 45]],
  [51, 'East Bay Street', 'lead'],
  [59, 'USS Orleck', [822, 30, 143, 898, 9, 226, 41]],
  [66, 'Fire Station No. 3', [943, 5, 60, 930, 5, 75, 42]],
  [72, 'The Shipyards', 'side'],
  [81, 'Hogans Creek', 'window'],
  [89, 'Sports Complex', 'lead'],
  [94, 'VyStar Ballpark', [1555, 84, 342, 1570, 30, -223, 32]],
  [99, 'East Bay Street', 'side'],
  [105, 'Stadium District', 'window'],
  [110, 'One Tower Court', [1860, 32, 364, 1790, 16, 391, 39]],
  [115, 'Four Seasons', [1815, 42, 344, 1907, 28, 456, 43]],
  [120, 'Daily’s Place', [2066, 28, 421, 2127, 20, 314, 46]],
  [124, 'EverBank Stadium', [1870, 93, 405, 2164, 27, 164, 36]],
  [130, 'EverBank Stadium', 'arrival'],
]

export function bayCamera(w, train, title) {
  const lens = new PerspectiveCamera(40, 1, 0.45, 2800)
  return (time, angle) => {
    const [start, name, shot] = scenes.findLast(([t]) => time >= t)
    const label =
      angle === 'venue'
        ? w.stadium2028
          ? 'Stadium of the Future'
          : 'Open-air EverBank'
        : angle === 'platform' || angle === 'boards'
          ? 'EverBank Stadium'
          : name
    if (title.textContent !== label) title.textContent = label
    if (!w.hdActive || (angle !== 'venue' && (angle !== 'tour' || shot === 'arrival'))) return
    const p = train.model.position
    const [a, b] = train.cars
    const dx = a.position.x - b.position.x,
      dz = a.position.z - b.position.z
    const length = Math.hypot(dx, dz) || 1
    const c = dx / length,
      s = dz / length
    const u = w.reduce ? 2.5 : time - start
    // A slow dolly at street level keeps passing pillars out of the frame.
    if (angle === 'venue') {
      const orbit = w.reduce ? 0 : (time - 110) / 31
      const a = -0.82 + orbit * 1.18
      const range = 468 - 60 * Math.sin(orbit * 1.53)
      lens.position.set(
        2184 + range * Math.sin(a),
        155 + 63 * Math.cos(orbit * 2.9),
        118 + range * Math.cos(a),
      )
      lens.lookAt(2174, 30, 144)
      lens.fov = 35
    } else if (Array.isArray(shot)) {
      const [x, y, z, tx, ty, tz, fov] = shot
      const slide = (u - 2.5) * 0.018
      lens.position.set(x + (tz - z) * slide, y, z - (tx - x) * slide)
      lens.lookAt(tx, ty, tz)
      lens.fov = fov
    } else if (shot === 'window') {
      lens.position.set(p.x + 18.5 * c, 27.2, p.z + 18.5 * s)
      lens.lookAt(p.x + 70 * c, 24.5, p.z + 70 * s)
      lens.fov = 53
    } else {
      const side = shot === 'side'
      const ahead = side ? 16 - u * 3 : 39 - u * 0.85
      // At Central, look down the gap between the two platform roofs.
      const right = side ? 49 : start === 0 ? -5 : 3.6
      lens.position.set(p.x + ahead * c - right * s, side ? 38 : 34, p.z + ahead * s + right * c)
      lens.lookAt(p.x, 25.5, p.z)
      lens.fov = side ? 35 : 42
    }
    lens.aspect = w.w / w.h
    lens.fov *= Math.min(1.45, Math.max(1, 1.38 / lens.aspect))
    lens.updateProjectionMatrix()
    lens.updateMatrixWorld()
    w.streetLens = lens
  }
}
