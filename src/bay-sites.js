// Local metres, relative to the intersection with Ocean. Bay runs between
// (-176,-233) and (542,-48) in the extract. The next street north is Forsyth.
// https://images1.showcase.com/d2/Wo-Hhut4aqx0GUCfHBe1an8EACnDC7HrxkKuEJaxKXc/document.pdf#page=5
export const bayAngle = Math.atan2(185, 718)
const c = Math.cos(bayAngle),
  s = Math.sin(bayAngle)
export function bayPoint(u, v) {
  return [309 + u * c - v * s, -107 + u * s + v * c]
}
export const cowford = { west: 13, front: -13.5, width: 17.64, depth: 20.42 }
export const holmes = { west: cowford.west + cowford.width, front: cowford.front, pitch: 6.57, depth: 27 }
export const bayPalms = [27.82, 38, 41.5, 56.84, 61.35].map((u) => bayPoint(u, -10.93))

// Look up the parcel by its height and location, independent of vertex order.
export function everBankOutline(buildings = []) {
  return buildings.find(([h, ring]) => h === 130 && Math.hypot(ring[0][0] + 221, ring[0][1] + 295) < 115)?.[1]
}
