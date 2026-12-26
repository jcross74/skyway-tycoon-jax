// Run once the film is encoded. Use a clean, temporary Chrome profile.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const browser = await chromium.launch({channel: 'chrome'})
const url = process.env.EAST_BAY_URL || new URL('../Previews/index.html', import.meta.url).href
const framesOnly = process.argv.includes('--stills')
try {
  const errors = []
  for (const [width,height,touch] of [[1440,900,false],[1024,768,true]]) {
    const page = await browser.newPage({ viewport:{width,height}, hasTouch:touch })
    page.setDefaultTimeout(7500)
    page.on('pageerror', err => errors.push(String(err)))
    page.on('response', res => { if (res.status()>=400) errors.push(res.url()) })
    await page.goto(url+'#fleet')
    const tiles = page.locator('#lineup button')
    assert.equal(await tiles.count(),9)
    assert.equal(await page.locator('#strip button').count(),20)
    const grid = await page.locator('#lineup').boundingBox()
    assert(grid && Math.abs(grid.width/grid.height-2888/1628)<.01,JSON.stringify(grid))
    assert(grid.x>=0 && grid.y>=0 && grid.x+grid.width<=width+.1 &&
           grid.y+grid.height<=height,JSON.stringify(grid))
    assert(await page.evaluate(()=>document.body.scrollWidth===window.innerWidth))
    assert.equal(await page.locator('#strip img').evaluateAll(images=>images.filter(i=>i.naturalWidth===0).length),0)
    await page.screenshot({ path:fileURLToPath(new URL('../Saved/gallery-'+width+'.jpg', import.meta.url)) })
    for (const i of [0,1,2,3,4,5,6,7,8]) {
      const tile = tiles.nth(i)
      const box = await tile.boundingBox()
      assert(box.x>=0 && box.x+box.width<=width+.1 && box.y+box.height<=height)
      const title = await tile.innerText()
      if(touch) await tile.tap()
      else await tile.click()
      assert.equal(await page.locator('h1').innerText(),title)
      const size = await page.locator('#scene').evaluate(async img=>{
        await img.decode()
        return [img.naturalWidth,img.naturalHeight]
      })
      assert.deepEqual(size,[3200,1800])
      if (!framesOnly) {
        await page.locator('#jump').click()
        const time = [1,2,6,5,7,8,3,10,9][i]*2.75
        await page.waitForFunction(time=>{
          const v=document.querySelector('video')
          return v.duration===33 && !v.paused && !v.seeking && v.readyState>=2 &&
            v.currentTime>time && v.currentTime<time+2.75
        },time)
      }
      await page.locator('#all').click()
    }
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.locator('h1').innerText(),'Apex coupe')
    await page.keyboard.press('Escape')
    assert(await page.locator('video').isVisible())
    await page.close()
    console.log(width, height, framesOnly?'stills passed':'stills and all 9 film cues passed')
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
