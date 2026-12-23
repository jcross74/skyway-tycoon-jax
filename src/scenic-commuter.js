import { commuter } from './commuter.js'

// The Acosta scenes and river fleet use metres, so no game-map scaling.
// Pose immediately, including in stills and when the ride starts paused.
export function scenicCommuter(outfit, seed = outfit, cabin = false) {
  const actor = commuter(outfit, null, cabin, true)
  if (!actor) return null
  actor.castShadow = !cabin
  actor.userData.scenic = true
  actor.userData.stand = (time) => actor.userData.pose({ time, seed, cabin, phase: 0, stride: 0 })
  actor.userData.stand(0)
  return actor
}
