// Load the same scoreboard module as World, even when Vite has invalidated
// individual dependencies. The map baker otherwise loses the field artwork.
import { World } from '../src/world.js'
import { loadScoreboard } from '../src/scoreboard.js'
import { loadSignArt } from '../src/sign-art.js'
import { newGame } from '../src/game.js'

export async function staticCity() {
  const [geo] = await Promise.all([fetch('/geo.json').then((r) => r.json()), loadScoreboard(), loadSignArt()])
  const city = new World(document.querySelector('canvas'), geo, false)
  city.clearTracks(newGame())
  city.renderer.setPixelRatio(1)
  if (!city.scene.getObjectByName('Jaguars video board')) throw Error('Stadium scoreboard is missing')
  return city
}
