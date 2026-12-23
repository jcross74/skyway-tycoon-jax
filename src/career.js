// Career stamps are souvenirs of work the city already records. Derive them
// directly from lasting results so loading a save never re-awards a grant.
const ranks = [
  [0, 'Station agent'],
  [1, 'Dispatcher'],
  [3, 'Line supervisor'],
  [6, 'Operations chief'],
  [9, 'Skyway director'],
]

const stamps = [
  ['First tracks', 'Build your first stretch of track.', 'TrainTrack', s => s.serial > 0],
  ['Rush hour', 'Carry 7,500 riders in a day.', 'UsersRound', s => s.step >= 1],
  ['Good neighbor', 'Earn a grant from a public hearing.', 'Mail', s => Object.values(s.hearings).some(h => h.award > 0)],
  ['Branching out', 'Bring service to three new neighborhoods.', 'Waypoints', s => s.step >= 2],
  ['Game day', 'Open the EverBank Stadium station.', 'Trophy', s => s.stadiumGrant],
  ['Six for six', 'Connect all six neighborhoods in the city plan.', 'MapPin', s => s.step >= 3],
  ['In the black', 'Win the city campaign with 15,000 riders at a profit.', 'TrendingUp', s => s.step >= 4],
  ['Campus pass', 'Connect the nine campuses on the college route.', 'GraduationCap', s => s.completedMetro.includes('campuses')],
  ['Cleared for takeoff', 'Complete the airport route to JAX.', 'Plane', s => s.completedMetro.includes('airport')],
  ['Atlantic sunrise', 'Finish the Beaches route to Atlantic Beach.', 'Sun', s => s.completedMetro.includes('beaches')],
]

export function career(s) {
  const book = stamps.map(([name, goal, icon, check]) => ({ name, goal, icon, earned: check(s) }))
  const earned = book.filter(item => item.earned)
  const index = ranks.findLastIndex(([count]) => earned.length >= count)
  const next = ranks[index + 1]
  return { book, earned, level:index + 1, title:ranks[index][1], remaining:next ? next[0] - earned.length : 0 }
}

export function recognition(before, after) {
  const first = after.earned.find(stamp => !before.earned.some(prev => prev.name === stamp.name))
  if (!first) return null
  const extra = after.earned.length - before.earned.length - 1
  return {
    stamp: first,
    caption: extra ? first.name + ' and ' + extra + ' more' : first.name,
    promotion: after.level > before.level ? 'Level ' + after.level + ' · ' + after.title : '',
  }
}
