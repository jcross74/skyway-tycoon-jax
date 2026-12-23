import { core } from './arrival-core.js'
import { inner } from './arrival-inner.js'
import { north } from './arrival-north.js'
import { east } from './arrival-east.js'
import { arrivalKit } from './arrival-kit.js'

// Each array follows the spoken order. Existing landmarks have a camera
// target here too, so the same list drives modeling and the ride cut-ins.
export const arrivalSites = new Map(Object.entries({ ...core, ...inner, ...north, ...east }))

// When the platform itself names a sight, give it the station-name portion
// of the announcement before showing the other places along the walk.
function station(id, name, x, z, w, d, h, angle, draw) {
  // A hot reload can reuse a district module. Keep its original list intact
  // so a second pass never inserts an extra station image.
  arrivalSites.set(id, [{station:true, name, x, z, w, d, h, angle, draw}, ...arrivalSites.get(id)])
}
station('stadium','EverBank Stadium',2185,118,316,309,64,.27)
station('arena','VyStar Veterans Memorial Arena',1440,-66,178,158,41,.26)
station('florida','Florida Theatre',390,-160,38,39,36,Math.PI+.245)
station('beaches','Jacksonville Beach Pier',26187,3484,389,73,16,-.172)
station('mathews','Mathews Bridge',3810,-248,652,98,94,.04)
station('regency','Regency Square Mall',10229,191,490,315,27,0)
station('klutho','Klutho Park',184,-1554,86,89,14,.25)
station('uf-lavilla','UF Jacksonville',-1031,-416,81,71,41,.25)
station('library','San Marco Library',567,1759,66,29,12,.03,k => {
  k.hall(0,-2,61,20,8,'',0x24726d,0xcc8462)
  for (const s of [-1,1]) {
    k.beam([0,12,8],[s*11,8,8],12,.8,0x3d7d75)
    k.box(s*8,12,.8,.8,0,9,0xffefd1)
  }
  k.box(0,13,21,1,6,8.6,0x1b4457)
  k.sign('SAN MARCO LIBRARY',0,7.36,13.55,20,2.48,0,0xffefd1)
})
station('johnson','James Weldon Johnson Park',64,-480,68,67,12,.25,k => {
  k.terrace(0,0,64,63,3,0,0,.22,0x70b75c)
  for (const s of [-1,1]) {
    k.walk(s*30,30,-s*30,-30,5)
    for (const u of [-21,0,21]) k.tree(25*s,u,10)
    k.disk(0,19*s,6,.22,.76,0xffefd1)
    k.disk(0,19*s,5,.76,.79,0x48bdc6)
    k.disk(0,19*s,1.1,.79,2.9,0xffefd1)
    for (const u of [-14,14]) {
      k.disk(u,7*s,.15,0,3.1,0x184456,6)
      k.disk(u,7*s,3,3.1,3.5,s>0?0xf6ae36:0x137c80,8)
    }
  }
  k.disk(0,0,10,.22,.41,0xf1d3a3)
})

export function addArrivalSites(kit) {
  const parts = arrivalKit(kit)
  // Long OSM outlines can overlap the new venue even when the mean
  // vertex falls outside its lot. Replace only those source buildings.
  for (const [x,z] of [[-412,1050], [487,1663], [-1565,992], [-2060,1142],
    [-549,-4938], [14336,3745]]) {
    kit.site(30.325 - z / 110900, x / 96150 - 81.66, 2)
  }
  const built = new Set()
  for (const places of arrivalSites.values()) {
    for (const place of places) {
      if (!place.draw || built.has(place)) continue
      built.add(place)
      const { x, z, w, d, angle, r = Math.hypot(w,d) / 2 } = place
      kit.site(30.325 - z / 110900, x / 96150 - 81.66, r, angle)
      place.draw(parts)
      // A close ride should submit just the models inside its own frustum.
      kit.finish('Station approach · ' + place.name)
    }
  }
}
