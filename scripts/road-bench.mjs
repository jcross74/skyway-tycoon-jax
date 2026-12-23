// With npm run dev running, use SHOTS=/tmp/roads node scripts/road-bench.mjs.
// Add GAME=1 ROUNDS=3 to measure the moving 3D simulation, excluding HUD and audio.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const dir = process.env.SHOTS || '/tmp/roads'
const game = process.env.GAME === '1'
const rounds = Number(process.env.ROUNDS || 1)
if (!Number.isInteger(rounds) || rounds < 1) throw Error('ROUNDS must be a positive integer')
await mkdir(dir, {recursive: true})
const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport: {width: 1200, height: 900}})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => {
    if (msg.type() === 'error' && /WebGL|THREE/.test(msg.text())) errors.push(msg.text())
  })
  // After hot reloads Vite may timestamp dependencies. Keep one instance of the
  // train, boat and artwork modules for both the preloaders and the renderer.
  await page.route('**/src/*.js*', async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/(\/src\/[\w.-]+\.js)\?t=\d+/g, '$1')
    await route.fulfill({response, body})
  })
  await page.route('**/scripts/bench.html', route =>
    route.fulfill({contentType:'text/html', body:'<canvas></canvas>'}))
  await page.goto(new URL('/scripts/bench.html', process.env.GAME_URL || 'http://127.0.0.1:5173/').href)
  const result = await page.evaluate(async ({game, rounds}) => {
    async function liveCity() {
      const {World} = await import('/src/world.js')
      const {cityPlanner} = await import('/src/routing.js')
      const {newGame, proposals, survey, advanceTime, serviceClock, gameTraffic, eventIn, secondsPerDay} = await import('/src/game.js')
      const {loadFleet} = await import('/src/models.js')
      const {addBoats, loadBoats} = await import('/src/boats.js')
      const {loadScoreboard, updateScoreboards} = await import('/src/scoreboard.js')
      const {loadSignArt} = await import('/src/sign-art.js')
      const {installLighting, updateLighting} = await import('/src/lighting.js')
      const {addKismet, updateKismet} = await import('/src/kismet.js')
      const {addTraffic} = await import('/src/cars.js')
      const {updateTrainFans} = await import('/src/trainFans.js')
      const [geo] = await Promise.all([
        fetch('/geo.json').then(r => r.json()), loadFleet(), loadBoats(), loadScoreboard(), loadSignArt(),
      ])
      const city = new World(document.querySelector('canvas'), geo, false)
      let state = newGame()
      city.planner = cityPlanner(geo, state, city.isWater)
      for (const [from, to] of [['lavilla','brooklyn'], ['brooklyn','arts']]) {
        const plan = survey(state, from, proposals.find(p => p.id === to), [], 'elevated', city.isWater, city.planner)
        if (plan.error) throw Error(plan.error)
        state = plan.next
      }
      await city.ready
      addBoats(city)
      installLighting(city, geo.roads)
      addKismet(city)
      addTraffic(city, geo.roads)
      city.clock = state.elapsed = 5 // Start in morning rush hour, at 7:50 AM.
      city.rebuild(state)
      function tick() {
        const dt = 1 / 60
        advanceTime(state, dt)
        const {minutes, peak} = serviceClock(state)
        city.minutes = minutes
        city.peak = peak
        city.gameTraffic = gameTraffic(state, minutes)
        city.homeGame = eventIn(state) === 0
        city.kismetMinutes = 420 + state.elapsed * 720 / secondsPerDay
        city.update(dt, 1)
        updateTrainFans(city, city.homeGame)
        updateScoreboards(city, city.homeGame)
        updateLighting(city, city.kismetMinutes)
        updateKismet(city)
      }
      return {city, tick}
    }
    const {staticCity} = await import('/scripts/staticCity.js')
    const start = performance.now()
    const {city, tick} = game ? await liveCity() : {city: await staticCity()}
    const {renderer} = city
    const gl = renderer.getContext()
    const pixel = new Uint8Array(4)
    const stats = {game, rounds}
    const views = {
      regional: {x:-850, z:420, scale:.09, rotation:-.45, pitch:.72},
      overview: {x:-850, z:420, scale:.31, rotation:-.45, pitch:.72},
      arts: {x:-1660, z:620, scale:1.16, rotation:-.04, pitch:1.15},
      close: {x:-1590, z:785, scale:4.4, rotation:-.25, pitch:.78},
    }
    function draw(view) {
      city.fly(view, true)
      tick?.()
      city.draw()
      // Synchronize with the GPU, avoiding vsync or time spent encoding PNGs.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      if (gl.isContextLost()) throw Error('WebGL context lost')
    }
    draw(views.arts)
    stats.startupMs = Math.round(performance.now()-start)
    stats.gpu = gl.getExtension('WEBGL_debug_renderer_info') && gl.getParameter(0x9246)
    for (const v of Object.values(views)) draw(v)
    window.photo = id => {
      draw(views[id])
      return renderer.domElement.toDataURL('image/png')
    }
    for (const [name, view] of Object.entries({...views, zoom:views.arts})) {
      const frames = 30
      const times = [], calls = [], triangles = []
      for (let i = 0; i < frames * rounds; i++) {
        if (i % frames === 0) draw(view)
        const t = (i % frames + 1) / frames
        const camera = name === 'zoom'
          ? {...view, scale:.23 * Math.pow(40, t), rotation:view.rotation - t*.38}
          : {...view, x:view.x + t*730/view.scale, z:view.z + t*380/view.scale}
        const before = performance.now()
        draw(camera)
        times.push(performance.now()-before)
        calls.push(renderer.info.render.calls)
        triangles.push(renderer.info.render.triangles)
      }
      const mean = arr => arr.reduce((a,b)=>a+b,0)/arr.length
      const ms = n => +n.toFixed(2)
      times.sort((a,b)=>a-b)
      const percentile = p => ms(times[Math.ceil(times.length * p) - 1])
      stats[name] = {
        medianMs: percentile(.5),
        p95Ms: percentile(.95),
        meanMs: ms(mean(times)),
        avgCalls: Math.round(mean(calls)),
        avgTriangles: Math.round(mean(triangles)),
      }
    }
    return stats
  }, {game, rounds})
  console.log(result)
  for (const id of ['regional','overview','arts','close']) {
    const photo = await page.evaluate(id => window.photo(id),id)
    await writeFile(join(dir,id+'.png'),Buffer.from(photo.split(',')[1],'base64'))
  }
  if (errors.length) throw Error(errors.join('\n'))
  await writeFile(join(dir,'stats.json'),JSON.stringify(result,null,2)+'\n')
} finally {
  await browser.close()
}
