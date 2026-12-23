import { sites, stations } from './locations.js'
import { metroSites } from './metroSites.js'

export const project = (lat, lon) => ({ x: (lon + 81.66) * 96150, z: (30.325 - lat) * 110900 })
export const locate = (o) => ({ ...o, ...project(o.lat, o.lon) })
export const proposals = [...sites, ...metroSites].map(locate)
export const namedStops = new Map([...stations.map(locate), ...proposals].map(p => [p.id, p]))
