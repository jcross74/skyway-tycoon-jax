import { PerspectiveCamera } from 'three'
import { get } from './game.js'

// Anchor the street cutaways to the stopping times, not the wall clock.
// Each survey is eye (x,y,z), target (x,y,z), vertical field of view.
export function westScenes(when) {
  const b = when('brooklyn'),
    a = when('arts'),
    f = when('fivepoints'),
    v = when('vincent'),
    w = when('willow'),
    end = when('avondale')
  return [
    [0, 'LaVilla', 'lead'],
    [9, 'LaVilla', 'window'],
    [20, 'LaVilla', 'aerial'],
    [34, 'Brooklyn', 'window'],
    [b - 29, 'Brooklyn', 'lead'],
    [b - 19, 'Brooklyn Station', [-1126.03, 6, 175.94, -1136.25, 5.3, 141.7, 35]],
    [b - 13, 'YMCA · Riverside Avenue', [-1094, 7, 335, -1109, 8.4, 397, 36]],
    [b - 7, 'Brooklyn', 'lead'],
    [b + 5, 'Winston Family YMCA', [-999.6, 18, 435.1, -1089, 9, 423, 31]],
    [b + 12, 'Northbank Riverwalk', [-972, 32, 497, -1056, 5, 469, 40]],
    [a - 29, 'Riverside Avenue', 'window'],
    [a - 18, 'Under the Fuller Warren', [-1490, 25, 1078, -1503, 3, 992, 36]],
    [a - 11, 'Riverside Arts Market', [-1507, 6.2, 1037, -1502, 4, 1010, 44]],
    [a - 5, 'Arts Market', 'lead'],
    [a - 0.7, 'Market shoppers', [-1513.68, 1.64, 1030.79, -1508.24, 1.53, 1020.82, 31]],
    [a + 4, 'Cummer Museum', [-1654, 6.3, 1061, -1620.5, 5.6, 1074.4, 37]],
    [a + 10, 'The Italian Garden', [-1571, 15, 1115, -1531, 2.7, 1131, 48]],
    [a + 14.2, 'Garden walk', [-1567.94, 1.65, 1120.13, -1556.32, 1.47, 1123.38, 25]],
    [f - 14.1, 'Riverside', 'aerial'],
    [f - 10, 'Riverside Park', [-2010, 20, 1017, -2041, 4, 938, 44]],
    [f - 4, 'Five Points', 'lead'],
    [f + 6, 'Five on Park Street', [-1999.44, 4, 1148.64, -2018.93, 6, 1140.83, 48]],
    [f + 14, 'Park Street', 'window'],
    [f + 25, 'Riverside', 'aerial'],
    [f + 35, 'Memorial Park', [-1826, 58, 1516, -1861, 4, 1619, 45]],
    [f + 42, 'Life at Memorial Park', [-1851.4, 8, 1621.8, -1853.4, 7, 1650.2, 34]],
    [f + 48, 'Riverside', 'lead'],
    [f + 61, 'Riverside', 'window'],
    [f + 76, 'Riverside', 'side'],
    [v - 28, 'Riverside Baptist Church', [-3209, 11, 1576, -3176, 11, 1618, 44]],
    [v - 21, 'King Street', 'aerial'],
    [v - 10, 'St. Vincent’s', 'lead'],
    [v + 6, 'Riverside', 'window'],
    [w - 15, 'Willow Branch Park', [-3611, 36, 2240, -3618, 5, 2186, 42]],
    [w - 7, 'Willow Branch', 'lead'],
    [w + 6, 'Willow Branch', 'window'],
    [w + 18, 'Riverside & Avondale', 'lead'],
    [w + 31, 'Avondale', 'aerial'],
    [end - 46, 'St. Johns Avenue', 'window'],
    [end - 37, 'Avondale', 'lead'],
    [end - 31, 'Biscottis', [-4179.4, 2.42, 3102.6, -4162.2, 2.91, 3099.8, 34]],
    [end - 24, 'Brick Restaurant', [-4232, 3.6, 3147, -4237, 3.3, 3130.5, 35]],
    [end - 18, 'St. Johns Avenue', [-4269.5, 2.42, 3182.4, -4290.5, 3.12, 3185.7, 32]],
    [end - 12, 'Avondale', 'aerial'],
    [end - 6, 'Shoppes of Avondale', 'lead'],
  ]
}

export function westCamera(w, train, city, when, title) {
  const lens = new PerspectiveCamera(42, 1, 0.42, 2600)
  const scenes = westScenes(when)
  return (time, view) => {
    const [start, name, shot] = scenes.findLast(([t]) => time >= t)
    const tour = view === 'tour' && w.hdActive
    const label = tour ? name : get(city, train.stop || train.next).name
    if (title.textContent !== label) title.textContent = label
    if (!w.hdActive) return
    const mode = tour ? shot : view
    const [a, b] = train.cars
    const dx = a.position.x - b.position.x,
      dz = a.position.z - b.position.z
    const length = Math.hypot(dx, dz) || 1
    const c = dx / length,
      s = dz / length,
      p = train.model.position
    const u = w.reduce ? 0 : Math.min(1, (time - start) / 6) - 0.5
    if (Array.isArray(mode)) {
      const [x, y, z, tx, ty, tz, fov] = mode
      lens.position.set(x + u * (tz - z) * 0.073, y, z - u * (tx - x) * 0.073)
      lens.lookAt(tx, ty, tz)
      lens.fov = fov
    } else if (mode === 'window') {
      lens.position.set(p.x + 18.4 * c, 26.4, p.z + 18.4 * s)
      lens.lookAt(p.x + 70 * c, 23, p.z + 70 * s)
      lens.fov = 55
    } else if (mode === 'aerial') {
      lens.position.set(p.x + 66, 141, p.z + 74)
      lens.lookAt(p.x, 11, p.z)
      lens.fov = 47
    } else {
      const side = mode === 'side',
        right = side ? 51 : 6
      const ahead = side ? 8 - u * 11 : 41
      lens.position.set(p.x + ahead * c - right * s, side ? 41 : 35, p.z + ahead * s + right * c)
      lens.lookAt(p.x, 25, p.z)
      lens.fov = side ? 37 : 42
    }
    lens.aspect = w.w / w.h
    // Keep both ends of the banner and the full museum lintel on a tablet.
    const framing = Array.isArray(mode) ? 1.66 : 1.38
    lens.fov *= Math.min(1.6, Math.max(1, framing / lens.aspect))
    lens.updateProjectionMatrix()
    lens.updateMatrixWorld()
    w.streetLens = lens
  }
}
