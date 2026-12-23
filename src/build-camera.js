// The quote docks under the map on a phone and beside it on a wide screen.
// Fit the surveyed curves in the view that remains, in camera coordinates.
export function buildView(w, points, endHeight, { left, right, top, bottom }) {
  const co = Math.cos(w.rotation), si = Math.sin(w.rotation)
  const st = Math.sin(w.pitch), ct = Math.cos(w.pitch)
  const xs = points.map(p => co * p.x - si * p.z)
  const ys = points.map((p, i) =>
    (si * p.x + co * p.z) * st - ct * (i === points.length - 1 ? endHeight : 23))
  const x0 = Math.min(...xs), x1 = Math.max(...xs)
  const y0 = Math.min(...ys), y1 = Math.max(...ys)
  const width = Math.max(1, right - left)
  const height = Math.max(1, bottom - top)
  const padX = Math.min(96, width * 0.16)
  const padY = Math.min(85, height * 0.19)
  const scale = Math.min(0.69,
    (width - 2 * padX) / Math.max(1, x1 - x0),
    (height - 2 * padY) / Math.max(1, y1 - y0))
  const u = (x0 + x1 + (w.w - left - right) / scale) / 2
  const v = (y0 + y1 + (w.h - top - bottom) / scale) / (2 * st)
  return { x: co * u + si * v, z: -si * u + co * v, scale }
}
