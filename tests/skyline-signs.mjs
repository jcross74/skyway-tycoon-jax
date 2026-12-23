// npm run dev, then optionally set SHOTS to a directory for facade close-ups.
import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const expected = {
  FT: 2,
  'CUMMER GALLERY OF ART': 1, 'Cummer Museum': 1, 'Cummer banner': 1,
  'WINSTON FAMILY YMCA': 2, YMCA: 2, 'RIVERSIDE ARTS MARKET': 1, RAM: 4,
  'THE FRESH MARKET': 1, BURGERFI: 1, 'FIRST WATCH': 1, MAYDAY: 1, ZUNZIBAR: 1,
  'Mellow Mushroom': 1, 'Brick Restaurant': 1, 'The Blue Fish': 1, 'The Fox': 1,
  'Southern Grounds': 1, 'The Happy Cake Shop': 1, 'MOJO No. 4': 1,
  Josephine: 1, Shores: 1, Sushiko: 1, Biscottis: 3,
  CSX: 2, VyStar: 4, 'Ameris Bank': 2, 'VyStar Ballpark': 1, WALMART: 1, TARGET: 1,
  // Two crests on One Tower Court and a third at the Gate 1 staircase.
  'EverBank Stadium': 2, 'DAILY’S PLACE': 3, JAGUARS: 3, 'FOUR SEASONS': 2,
  'JACKSONVILLE UNIVERSITY': 1, UNF: 1, UF: 1, EWU: 1, FSCJ: 3,
  'FSCJ SOUTH': 1, 'FSCJ KENT': 1, 'FSCJ DEERWOOD CENTER': 1,
  'FSCJ DENTAL CLINIC': 1, 'FSCJ LIBRARY': 1, 'FSCJ ART GALLERY': 1, 'FSCJ AUDITORIUM': 1,
}

const browser = await chromium.launch({ channel:'chrome', args:['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 780, height: 320 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/scripts/signs.html', r => r.fulfill({ contentType:'text/html', body:'<canvas></canvas>' }))
  await page.goto('http://127.0.0.1:5173/scripts/signs.html')
  const { signs, states, photos, total } = await page.evaluate(async ({capture, expected}) => {
    const { staticCity } = await import('/scripts/staticCity.js')
    const { installLighting, updateLighting } = await import('/src/lighting.js')
    const w = await staticCity()
    installLighting(w, [])
    const signs = {}, photos = {}
    const panels = w.scene.children.filter(m => Object.hasOwn(expected, m.name))
    const fascia = w.scene.children.filter(m => m.name === 'EverBank • canopy fascia')
    const logo = panels.find(m => m.name === 'EverBank Stadium')
    if (fascia.length !== 2 || !fascia.every(m => m.material === logo.material))
      throw Error('The two canopy signs must use the illuminated EverBank logo')
    for (const m of panels) {
      const map = m.material.map
      if (map.name !== m.name) throw Error('Missing artwork for ' + m.name)
      const { width, height } = map.image
      if (Math.abs(width/height - m.geometry.parameters.width/m.geometry.parameters.height) > .01)
        throw Error('Distorted texture for ' + m.name)
      const data = map.image.getContext('2d').getImageData(0,0,width,height).data
      // A dark imprint on limestone, white type on a solid fascia and a
      // transparent crest must all have contrast against their margins.
      let contrast = 0
      for (let i = 0; i < data.length; i += 4) {
        const delta = Math.max(Math.abs(data[i] - data[0]), Math.abs(data[i+1] - data[1]),
          Math.abs(data[i+2] - data[2]), Math.abs(data[i+3] - data[3]))
        if (delta > 64) contrast++
      }
      if (contrast < width * height * .035) throw Error('Blank face for ' + m.name)
      signs[m.name] = (signs[m.name] || 0) + 1
      if (!capture) continue
      let id = m.name === 'VyStar' ? (m.position.y > 100 ? 'Tower' : 'Arena') : m.name
      if (signs[m.name] > 1 && !['VyStar','CSX','Ameris Bank'].includes(m.name)) id += '-' + signs[m.name]
      if (photos[id] || m.name === 'CSX' && m.position.z < 60) continue
      w.rotation = m.rotation.y + (m.name === 'EWU' ? .18 : -.36)
      w.pitch = .53
      w.scale = Math.min(w.w / (m.geometry.parameters.width * 1.48), w.h / (m.geometry.parameters.height * 1.65))
      const reach = m.position.y / Math.tan(w.pitch)
      w.x = m.position.x - Math.sin(w.rotation)*reach
      w.z = m.position.z - Math.cos(w.rotation)*reach
      w.apply()
      w.draw()
      photos[id] = w.renderer.domElement.toDataURL('image/png')
    }
    const lights = w.scene.getObjectByName('Sign lighting')
    const {signPanels, csx} = w.scene.userData
    if (!panels.every(m => signPanels.includes(m))) throw Error('Unlit logo')
    const boards = w.scene.children.filter(m => m.name === 'Jaguars video board')
    const total = signPanels.length + boards.length
    if (!lights.material.depthTest || lights.material.depthWrite || lights.geometry.attributes.position.count !== total*6)
      throw Error('Expected one depth-tested quad per sign and scoreboard')
    w.homeGame = false
    updateLighting(w, 1052)
    if (!lights.visible || lights.material.opacity !== w.night || w.night <= 0 || w.night >= 1)
      throw Error('No twilight fade')
    const version = lights.material.map.version
    const states = [false,true,false].map(home => {
      w.homeGame = home
      updateLighting(w, 1200)
      const {start, count} = lights.geometry.drawRange
      if (!lights.visible || lights.material.opacity !== 1 ||
          start !== (home ? csx.length*6 : 0) || count !== (total - csx.length)*6)
        throw Error('Incorrect facade lighting for home game = ' + home)
      return w.scene.userData.csx.map(({normal,game}) => [normal.visible,game.visible])
    })
    updateLighting(w, 720)
    if (lights.visible || signPanels.some(m => m.material.color.getHex() !== 0xffffff))
      throw Error('Night lighting leaked into day')
    if (lights.material.map.version !== version) throw Error('Lighting reuploaded the atlas')
    return { signs, states, photos, total }
  }, { capture: Boolean(process.env.SHOTS), expected })
  assert.deepEqual(signs, expected)
  for (const [index, pairs] of states.entries()) {
    assert.deepEqual(pairs, Array(2).fill([index !== 1, index === 1]))
  }
  assert.deepEqual(errors, [])
  if (process.env.SHOTS) {
    await mkdir(process.env.SHOTS, {recursive:true})
    for (const [name, url] of Object.entries(photos)) {
      await writeFile(process.env.SHOTS + '/' + name + '.png', Buffer.from(url.split(',')[1], 'base64'))
    }
  }
  console.log(Object.values(signs).reduce((a,b) => a + b), 'logo faces passed.', total, 'sign and board faces tested from dusk to daylight, including both CSX messages.')
} finally {
  await browser.close()
}
