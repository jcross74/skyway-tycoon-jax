import { checkGoals, milestones } from './game.js'
import { money, number } from './format.js'

// Opening-day grants are immediate, but the city must cover the full price
// first. Run the real award rules on a copy, including the array claimRoutes
// appends to. Never count a conditional hearing payment as cash on hand.
export function projectForecast(next, projected) {
  const shortfall = Math.max(0, -next.cash)
  const city = { ...next, completedMetro: [...next.completedMetro] }
  const goal = milestones(next, projected)[next.step]
  const awards = shortfall ? [] : checkGoals(city, projected).filter(g => g.reward)
  const grant = city.grants - next.grants
  const result = { shortfall, grant, awards, balance: city.cash }
  if (!goal || shortfall) return result

  const remaining = Math.max(0, goal.goal - goal.value)
  const districtGoal = next.step === 1 || next.step === 2
  const unit = districtGoal ? 'neighborhood' : 'rider'
  const amount = money(goal.reward).replace('.00M', 'M')
  const gap = `${number(remaining)} more ${unit}${remaining === 1 ? '' : 's'}`
  let label = gap
  if (remaining && goal.reward) label += ' for ' + amount
  else if (!remaining && goal.reward) label = districtGoal ? 'Neighborhoods served' : 'Daily riders'
  else if (!remaining) label = goal.extra ? 'Wins the campaign' : 'Turn a profit to win'
  return { ...result, goal, label }
}
