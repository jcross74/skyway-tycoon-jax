import { neighborhoodLinks } from './advice.js'
import { get, survey } from './game.js'
import { connected, letterFor } from './letters.js'
import { levels, corridors } from './metro.js'

// Fictional planning cases for the campaign. Quantities shown alongside
// these remarks come from the same survey used by the Build panel.
export const stories = {
  brooklyn:
    'Brooklyn residents head downtown as workers travel to the riverfront. A stop south of LaVilla could fill trains both ways each morning.',
  fivepoints:
    'Riverside commuters fill the roads downtown each morning. By afternoon, shoppers and restaurant crews are heading the other way. Five Points could keep those trains busy between rush hours.',
  avondale:
    'The morning rush through Riverside starts farther west. A train from Avondale would give residents a ride downtown and bring workers to the shops on St. Johns Avenue before opening time.',
  main: 'Springfield families and downtown workers share the same stretch of Main Street every morning. Extending the line north of Rosa Parks would put both ends of that commute on the Skyway.',
  square:
    'Passengers see San Marco on the signs, but the platform is still on the Southbank. We’re leaving the Square’s restaurants, theater crowds and surrounding homes beyond walking distance for many riders.',
  arena:
    'The arena and ballpark can empty onto the same streets within minutes. A stop here would carry those crowds and give us a starting point for service to EverBank.',
  stadium:
    'After a Jaguars game, thousands of fans leave just as stadium crews finish their shifts. A station at EverBank would give both groups a way out of the Bay Street traffic.',
  arlington:
    'From the Jacksonville University boathouse you can see downtown. Getting there means joining the bridge traffic. A crossing from the Stadium District could carry students to campus and Arlington commuters to work.',
  regency:
    'Families along Atlantic Boulevard need to reach jobs and shops in Regency as well as offices downtown. Carry the line east of University Boulevard so riders can make either trip.',
  north:
    'Our nursing students split their week between FSCJ North Campus and clinics in Springfield. A Northside line could serve those students, hospital staff and families coming in for appointments.',
  west: 'Students bound for Kent Campus and workers on Blanding Boulevard sit in the same traffic. A Westside branch could connect both groups to the Riverside line.',
  south:
    'Southside workers heading to evening classes at Deerwood need a way off Philips Highway. A line from Kings Avenue could take them straight from work to campus.',
  southeast:
    'UNF students head to class while retail workers head to Town Center. Connect those destinations to FSCJ South and students could get from lectures to afternoon shifts by train.',
  campuses:
    'A transfer between colleges can change a student’s entire commute. Let’s link all nine campuses so students can change programs without losing their ride to class.',
  airport:
    'The airport commute starts long before the first departures. A Northside branch to JAX would serve baggage crews, terminal staff and travelers heading for the same curb.',
  cecil:
    'Out on 103rd Street, aviation trainees and commerce center employees travel to neighboring sites. One line could bring entire shifts to work and connect apprentices to classes at Cecil.',
  beaches:
    'On weekends the rush heads east. Beach visitors, hotel crews and restaurant staff all need to cross the Intracoastal. Let’s give them a train to the coast.',
  complete:
    'Every district on our map now has a way into the network. Our next job is to make sure the busiest platforms have enough trains when the crowds arrive.',
}

// One recording per key. Keep live figures and station names in the
// instructions alongside the mayor’s words so the transcript stays exact.
export const briefings = {
  ...stories,
  local:
    'We’ve reached the neighborhood, but many homes and workplaces are still a long walk from the nearest station. Where would a second stop help most?',
  fleet:
    'Our trains are filling up before everyone can get on. Let’s make room for the riders we have before we extend the line.',
  upgrade:
    'Stairs can put a platform out of reach for people who use wheelchairs or push strollers. Let’s add elevators and give riders some shelter from the rain.',
  fares:
    'Our trains are busy, but we’re spending more than we take in. Help me balance the books before we build again.',
  metro:
    'Across the county, students and shift workers still need a way to reach the Skyway. Let’s see where we could bring the trains closer.',
  victory:
    'You connected all six neighborhoods, and the Skyway is turning a profit. That gives us room to keep building.',
}

const regional = Object.keys(corridors)
const spotlight = [null, 'arlington', 'regency', 'southeast', 'airport', 'cecil', 'beaches']

export function nextStory(s, level, isWater, planner) {
  const told = new Set(s.visits.map((v) => v.story))
  // At the first few thresholds follow the local campaign. Once expansions
  // reach the outer county, feature the specific corridor the target funds.
  if (level < 4 && s.step < 4) {
    const links = neighborhoodLinks(s).filter(
      ({ from, stop }) => !survey(s, from, stop, [], 'elevated', isWater, planner).error,
    )
    const link = links.find(({ stop }) => !told.has(stop.id))
    if (link) return { story: link.stop.id, from: link.from }
  }
  const routes = [spotlight[level], ...regional].filter((id) => id && !connected(s, letterFor(id)))
  return { story: routes.find((id) => !told.has(id)) || routes[0] || 'complete' }
}

// Use the daily count shown in the HUD. Regional grants are still settled
// independently at close of service, after the fare requirement is met.
export function recordVisit(s, riders, previousHigh, grant, isWater, planner) {
  if (s.status === 'lost') return
  const level = levels.findLastIndex((t) => t.riders <= riders)
  const target = levels[level].riders
  if (target <= Math.max(previousHigh, s.visits.at(-1)?.riders || 0)) return
  // A jump across several targets is one occasion, with one recommendation.
  s.visits = [...s.visits, { riders: target, ...nextStory(s, level, isWater, planner), grant, pending: true }]
}

export function visitLink(s, visit) {
  if (!visit.from || !get(s, visit.from)) return
  return neighborhoodLinks(s).find((link) => link.stop.id === visit.story && link.from === visit.from)
}
