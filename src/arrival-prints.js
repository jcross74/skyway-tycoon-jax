import { arrivalSites } from './arrival-sites.js'
import { exitSite } from './intercom.js'

// Fractions of the directions recording where the narrator moves to the
// next subject. The short lead-in ("Exit here for") belongs to the first.
const changes = {
  central: [.49, .71], johnson: [.34, .57], eastbay: [.45, .7], beaches: [.37, .69], unf: [.42, .68],
  arena: [.47], lavilla: [.62], arts: [.46], riverplace: [.55], florida: [.51],
  baptist: [.5], ritz: [.46], parkking: [.55], library: [.45], fivepoints: [.43],
  airport: [.49], sanmarco: [.51], square: [.61], stadium: [.45], willow: [.56],
  'fscj-south': [.43], 'fscj-kent': [.68], 'fscj-downtown': [.68], 'fscj-north': [.54],
  'uf-lavilla': [.44], 'beaches-town': [.57], durkee: [.48], penman: [.44],
}

export function printIndex(id, elapsed, duration) {
  const places = arrivalSites.get(id)
  if (!places || duration <= 0 || elapsed >= duration) return -1
  const intro = places[0].station ? 1 : 0
  if (elapsed < -.25) return intro ? 0 : -1
  if (places.length === intro + 1) return intro
  const cuts = changes[id] || [.56]
  const next = cuts.findIndex(cut => elapsed < duration * cut)
  return next === -1 ? places.length - 1 : next + intro
}

export const printUrl = (id, index, night = false) =>
  '/arrivals/' + (night ? 'night/' : '') + id + '-' + index + '.webp'

// One small set of pre-rendered views per approach, including in the 2D
// renderer. The moving train keeps the entire WebGL frame budget.
export function approachPrints(frame) {
  const title = frame.querySelector('strong')
  const counter = frame.querySelector('small')
  let next, id, prints, current, entrancePrint
  function hide() {
    if (!frame.hidden) frame.hidden = true
    current = null
  }
  function present(print, count, reduced) {
    if (!print || !print.image.complete || !print.image.naturalWidth) return hide()
    if (current === print) return
    const enter = frame.hidden
    current = print
    frame.querySelector('img')?.remove()
    frame.prepend(print.image)
    title.textContent = print.name
    counter.textContent = count
    frame.hidden = false
    if (!reduced && enter) frame.animate([{opacity:0, transform:'translateY(6px)'}, {opacity:1,transform:'none'}], { duration:180, easing:'ease-out' })
  }
  return (city, train, rate, cue, reduced, night, sight) => {
    // The fixed map may face the back of the building. Reuse the arrival
    // view for the correct stop and attraction, even when their IDs differ.
    if (sight?.print) {
      next = null
      const [station, index] = sight.print
      const url = printUrl(station, index, night)
      if (entrancePrint?.url !== url) {
        const image = new Image()
        image.alt = ''
        image.src = url
        entrancePrint = {image, url, name:sight.name}
      }
      return present(entrancePrint, '', reduced)
    }
    if (!train || train.stop || !train.model.visible || !rate || train.secondsToStop / rate > 16) {
      next = null
      return hide()
    }
    if (next !== train.next) {
      // Keep one time of day for the entire announcement, even through dusk.
      next = train.next
      const stop = city.stops.find(p => p.id === next)
      id = stop && exitSite(stop)
      prints = arrivalSites.get(id)?.map(({ name }, i) => {
        const image = new Image()
        image.alt = ''
        image.src = printUrl(id, i, night)
        return { name, image }
      })
    }
    if (!prints) return hide()
    // An explicit null means the PA isn't giving directions on this leg.
    // With voice disabled, keep the pictures available at normal speed.
    const timing = cue === undefined && rate === 1 && train.secondsToStop <= 7.8
      ? { elapsed: 6 - train.secondsToStop, duration: 5.35 }
      : cue
    if (!timing) return hide()
    const index = printIndex(id, timing.elapsed, timing.duration)
    return present(prints[index], prints.length > 1 ? (index + 1) + ' / ' + prints.length : '', reduced)
  }
}
