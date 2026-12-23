// With npm run dev running, render the ride postcards from the actual city.
// Optional station IDs limit the render when touching up a single district.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { arrivalSites } from '../src/arrival-sites.js'

// Focus some frames on a facade, sculpture or marquee within a larger
// property. Coordinates here only move the lens, never the building.
const framing = {
  'airport-0': { pitch: .56, zoom: .82 },
  'airport-1': { x:-2364, z:-18434, turn: .19, pitch:.55, w:46, d:18, h:14 },
  'arena-1': { turn: .59, zoom: .93 },
  'arts-0': { x:-1502,z:1009, turn:.10, pitch:.29, w:47, d:23, h:10, zoom:1.06 },
  'arts-1': { x:-1623,z:1081, turn:-3.14, pitch:.26, w:46, d:16, h:13 },
  'avondale-1': { x:-4162,z:3100,turn:.40,pitch:.24,w:28,d:12,h:7,zoom:1.17 },
  'edgewood-1': { x:-4237,z:3131,turn:-.32,pitch:.28,w:31,d:12,h:8,zoom:1.12 },
  'baptist-0': { turn: -.22, pitch:.54 },
  'beaches-2': { turn: -.21, zoom:2.2, z:3815 },
  'beaches-town-1': { pitch:.54, turn: .18, zoom:1.18 },
  'brooklyn-0': { x:-1066,z:429, turn:.5, pitch:.26, w:62, d:36, h:21, zoom:1.11 },
  'central-0': { pitch:.54, turn:.28 },
  'cecil-0': { x:-22180, z:8272, turn:.23, pitch:.56, w:77, d:36, h:16 },
  'dunn-0': { pitch:.54, turn:.15, zoom:1.15 },
  'eastbay-0': { pitch:.54, turn:-.56, zoom:1.15 },
  'eastbay-1': { pitch:.54, turn:.28, zoom:1.08, h:54 },
  'edgewood-0': { pitch:.88, turn:.15, zoom:1.14 },
  'fivepoints-1': { x:-2018,z:1141, turn:.15, pitch:.22, w:28, d:13, h:14 },
  'florida-0': { x:390, z:-169, w:21, d:7, h:12, turn:-.32, pitch:.14, zoom:1.11, dy:.72 },
  'florida-1': { turn: .25, pitch:.54, x:612, z:-46, d:14, h:17, w:23 },
  'florida-2': { turn:-.51, pitch:.8, dy:8, h:15, w:21, d:19, z:-56 },
  'fscj-deerwood-0': { turn:-.14, pitch:.55, w:88, z:11475, d:38 },
  'fscj-kent-0': { x:-5685, z:2812, w:59, h:11, pitch:.57, turn:-.15 },
  'fscj-kent-1': { turn:.14, pitch:.62, x:-5625, d:23 },
  'fscj-north-0': { z:-11543, w:58, d:30, turn:-.23, pitch:.56 },
  'fscj-north-1': { z:-11541, w:58, d:30, turn:.26, pitch:.56 },
  'johnson-0': { turn: 1.47, pitch:1.1, zoom:1.02 },
  'johnson-2': { turn: -.28, pitch:.58, x:185, d:59 },
  'ju-0': { turn:.24, z:-2848, d:45, pitch:.56 },
  'lavilla-0': { x:-1131, z:-310, w:94, d:62, pitch:.53, turn:.27 },
  'ritz-0': { turn:-.22, pitch:.55, x:-684,z:-1105, d:23 },
  'rosa-0': { turn:.18 },
  'sanmarco-0': { turn:2.88, pitch:.69, zoom:1.15 },
  'sanmarco-1': { turn: .07, pitch:.92 },
  'square-0': { x:577,z:2353, d:21, turn:-.3, pitch:.54 },
  'square-1': { zoom:1.6, pitch:.54 },
  'stadium-0': { turn:-1.19, pitch:.54, w:252, d:245, zoom:1.08 },
  'stadium-1': { turn:-.3, pitch:.54, z:352, d:127, zoom:1.08 },
  'stadium-2': { pitch:.54, turn:-.56, zoom:1.15 },
  'uf-lavilla-2': { pitch:.91 },
  'waters-0': { turn:.23, zoom:1.3, pitch:.55 },
}

const night = process.env.NIGHT === '1'
const output = new URL('../public/arrivals/' + (night ? 'night/' : ''), import.meta.url)
await mkdir(output, {recursive:true})
const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport:{width:576, height:320}})
  page.on('pageerror', console.error)
  await page.route('**/scripts/arrival-prints.html', route => route.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto('http://127.0.0.1:5173/scripts/arrival-prints.html')
  await page.evaluate(async night => {
    const {staticCity} = await import('/scripts/staticCity.js')
    const {newGame} = await import('/src/game.js')
    const {animateFountain} = await import('/src/riverParks.js')
    const {sights} = await import('/src/sights.js')
    const {installLighting, updateLighting} = await import('/src/lighting.js')
    const world = await staticCity()
    const city = newGame()
    if (night) {
      const {roads} = await (await fetch('/geo.json')).json()
      installLighting(world, roads)
      world.homeGame = false
    }
    world.sun.shadow.mapSize.set(1024,1024)
    world.clock = 4
    // Bake a single frame with the same outfits and paths as the live city.
    let visitors
    async function poseVisitors() {
      const { commuter, preloadCommuters } = await import('/src/commuter.js')
      const { visitorPose } = await import('/src/hd-visitors.js')
      await preloadCommuters()
      const items = []
      for (const { guests } of world.scene.userData.visitorSites) {
        for (const [seed, path] of guests.entries()) {
          const pose = visitorPose(path, world.clock, false)
          const actor = commuter(path.outfit)
          if (!actor) throw Error('Missing visitor outfit ' + path.outfit)
          actor.userData.pose({ ...pose, seed, phase: Math.max(0, pose.phase), slope: 0, time: world.clock })
          actor.position.set(pose.px, pose.py, pose.pz)
          actor.rotation.y = pose.yaw
          actor.castShadow = true
          world.scene.add(actor)
          items.push(actor)
        }
      }
      return items
    }
    window.printPlace = async ({id,station,x,z,h,w,d,angle,turn,pitch,zoom = 1,dy = 0}) => {
      const hasVisitors = ['arts', 'memorial', 'florida'].includes(id)
      if (hasVisitors) visitors ??= await poseVisitors()
      if (visitors) for (const actor of visitors) actor.visible = hasVisitors
      world.sight = station && sights.find(site => site.id === id)
      // A close-up must use the entrance camera's lower tilt limit.
      // The city map clamps its pitch to .53 after framing the subject.
      if (!world.sight && pitch < .53) world.sight = { entrance:{x,z,y:0}, pitch }
      world.follow = world.sight?.entrance ? 'landmark' : null
      const skew = turn ?? (w < d*.8 ? 1.13 : -.32)
      world.rotation = skew - angle
      world.pitch = pitch ?? (h > .38 * w ? .56 : .68)
      const c = Math.abs(Math.cos(skew)), s = Math.abs(Math.sin(skew))
      const width = w*c + d*s
      const height = (w*s + d*c)*Math.sin(world.pitch) + h*Math.cos(world.pitch)
      world.scale = zoom * Math.min(world.w / (width*1.1), world.h / (height*1.06))
      const reach = (h*.43 + dy) / Math.tan(world.pitch)
      world.x = x - Math.sin(world.rotation)*reach
      world.z = z - Math.cos(world.rotation)*reach
      world.apply()
      // The train camera's cutaway keeps foreground trees and ordinary
      // buildings from obscuring the subject of an individual print.
      const {si,co,st,ct} = world
      world.clearTracks(city,{vehicle:world.sight?.entrance || {x:x-si*d*.28,z:z-co*d*.28,y:0},width:width*.49,si,co,st,ct})
      world.renderer.shadowMap.needsUpdate = true
      if (night) updateLighting(world, 1090)
      animateFountain(world)
      world.draw()
      return world.renderer.domElement.toDataURL('image/webp',.9)
    }
  }, night)
  const filter = process.argv.slice(2)
  for (const [id, places] of arrivalSites) {
    if (filter.length && !filter.includes(id)) continue
    for (const [index, place] of places.entries()) {
      const frame = JSON.parse(JSON.stringify({id,...place,...framing[id+'-'+index]}))
      const data = await page.evaluate(frame => window.printPlace(frame), frame)
      if (!data.startsWith('data:image/webp')) throw Error('Render failed for ' + place.name)
      await writeFile(new URL(id + '-' + index + '.webp',output), Buffer.from(data.split(',')[1], 'base64'))
    }
    console.log(id, places.length)
  }
} finally {
  await browser.close()
}
