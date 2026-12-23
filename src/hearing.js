import { preferredChoice, hearingFor, requestFor } from './council.js'
import { eventIn, metrics, trainCost } from './game.js'

// Compare the same weekday one week apart. This keeps weekend demand and
// any fare changes out of the game-day comparison. No days elapse in play.
export function hearingOptions(s, quote) {
  const day = s.day + eventIn(s)
  function forecast(name, city, cost) {
    const game = metrics({ ...city, day })
    const weekday = metrics({ ...city, day: day + 7 })
    const monthly = weekday.running + weekday.upkeep
    const perRide = weekday.riders ? monthly / (30 * weekday.riders) : null
    return { name, cost, monthly, perRide, weekday, game }
  }
  const options = [forecast('Now', s, 0), forecast('Build', quote.next, quote.price)]
  if (s.trains < 40) options.push(forecast('+1 train', { ...s, trains: s.trains + 1 }, trainCost))
  return options
}

// The comparison sheet follows the speaker selected at the local hearing.
export function testimony(stop, s) {
  const id = hearingFor(stop)
  const choice = preferredChoice(s, id, stop.id)
  const request = requestFor(id, choice)
  return request ? [request.group, request.quote]
    : ['Downtown commuters', 'We already ride the Skyway. How would a longer line change service at the stops we use?']
}
