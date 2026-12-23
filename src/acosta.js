// The straight portion of Central–San Marco in projected world metres.
// The roadway, cable masts and guideway share this axis between the ramps.
export const acostaNorth = [-580.746, 46.578, 0]
export const acostaSouth = [-224.991, 664.291, 0]

export function onAcosta(a, b) {
  const at = (p, [x, z]) => Math.abs(p.x - x) < 0.01 && Math.abs(p.z - z) < 0.01
  return (at(a, acostaNorth) && at(b, acostaSouth)) || (at(a, acostaSouth) && at(b, acostaNorth))
}
