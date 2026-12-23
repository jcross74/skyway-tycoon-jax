// With Vite running, record an isolated new city. Review /tmp/first-route/first-route.mp4
// before copying it to public. The interactive captions live in src/first-route.js.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const dir = process.env.SHOTS || '/tmp/first-route'
const file = name => join(dir,name)
const viewport = {width:1280,height:800}
const fps = 20
await mkdir(dir,{recursive:true})
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})

async function record() {
  const page = await browser.newPage({viewport, deviceScaleFactor:1.5})
  await page.addInitScript(() => localStorage.setItem('skyway.settings',JSON.stringify({
    sound:false, intercom:false, voice:false, briefed:true, reduce:false,
  })))
  await page.clock.install()
  await page.goto(new URL('#city',process.env.GAME_URL || 'http://127.0.0.1:4173/').href)
  await page.locator('#boot').waitFor({state:'detached'})
  const frames = {}
  async function capture(id, targets) {
    await page.mouse.move(695,408)
    await page.waitForTimeout(1650)
    const boxes = {}
    for (const [key,selector] of Object.entries(targets)) {
      const box = await page.locator(selector).first().boundingBox()
      if (!box) throw Error(selector + ' is not visible')
      boxes[key] = box
    }
    frames[id] = boxes
    await page.screenshot({path:file(id+'.png')})
  }
  await capture('city',{goal:'#goal', zoom:'#views .zoom',build:'#tools [data-action="build"]'})
  await page.click('#views [data-action=in]')
  await capture('near',{zoom:'#views .zoom'})
  await page.click('#tools [data-action=build]')
  await capture('build',{from:'#from',to:'#to'})
  await page.selectOption('#from','lavilla')
  await capture('from',{from:'#from',to:'#to'})
  await page.selectOption('#to','brooklyn')
  await capture('quote',{estimate:'#panel .estimate',confirm:'#panel [data-action=confirm]',
    start:'#markers [data-stop=lavilla] i', end:'#markers [data-stop=brooklyn] i'})
  await page.click('#panel [data-action=confirm]')
  await page.waitForTimeout(2200)
  await capture('open',{ride:'#panel [data-action="ride:brooklyn"]',play:'.speeds [data-action="speed:1"]'})
  await writeFile(file('boxes.json'),JSON.stringify(frames))
  await page.click('#panel [data-action="ride:brooklyn"]')
  await page.waitForTimeout(2100)
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()+650)))
  // Sample the real running game on a fixed clock, free from capture jitter.
  for (let i=0; i<fps*5; i++) {
    await page.clock.runFor(1000/fps)
    await page.screenshot({path:file('train'+i+'.jpg'),quality:94,scale:'css'})
  }
  await page.close()
}

async function encode() {
  const frames = JSON.parse(await readFile(file('boxes.json')))
  const stills = {}
  for (const id of Object.keys(frames)) stills[id] = (await readFile(file(id+'.png'))).toString('base64')
  const stage = await browser.newPage({viewport})
  await stage.evaluate(async ({frames,stills,viewport}) => {
    const canvas = document.createElement('canvas')
    const {width,height} = viewport
    Object.assign(canvas,viewport)
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const shots = {}
    for (const [id,data] of Object.entries(stills)) {
      const image = new Image()
      image.src = 'data:image/png;base64,'+data
      await image.decode()
      shots[id] = image
    }
    const ease = x => x<=0 ? 0 : x>=1 ? 1 : x*x*(3-2*x)
    const clamp = (n,max) => Math.max(0,Math.min(max,n))
    const union = (a,b) => {
      const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y)
      return {x,y,width:Math.max(a.x+a.width,b.x+b.width)-x,height:Math.max(a.y+a.height,b.y+b.height)-y}
    }
    window.render = time => {
      const part = Math.floor(time/5), t = time%5
      const id = ['city',t<3?'city':'near',t<3.65?'city':'build', t<2?'build':'from','quote','quote','open'][part]
      const box = frames[id]
      const route = union(frames.quote.start,frames.quote.end)
      const focus = [box.goal,box.zoom,frames.city.build,union(frames.build.from,frames.build.to),
        route,union(frames.quote.estimate,frames.quote.confirm),t<2.45?box.play:box.ride][part]
      const mark = [box.goal,box.zoom,box.build,t<2?box.from:box.to,null,t<2.7?box.estimate:box.confirm,t<2.45?box.play:box.ride][part]
      const progress = ease((t-.22)/.88) * (1-ease((t-4.32)/.68))
      const scale = 1 + (Math.min(2.85, width/(focus.width+85),height/(focus.height+110))-1) *
        (part===2 && t>=3.65 ? 0 : part===6 ? Math.min(progress, ease((Math.abs(t-2.45)-.1)/.5)) : progress)
      const left = clamp((focus.x+focus.width/2)*scale-width/2,width*(scale-1))
      const top = clamp((focus.y+focus.height/2)*scale-height/2,height*(scale-1))
      ctx.save()
      ctx.translate(-left,-top)
      ctx.scale(scale,scale)
      ctx.drawImage(shots[id],0,0,width,height)
      // A two-ink outline matches the map pins and remains legible over water.
      if (mark && t>.45) {
        const {x,y,width:w,height:h} = mark
        const pad = 2
        ctx.beginPath()
        ctx.roundRect(Math.max(x-pad,2),Math.max(y-pad,2),w+pad*2,h+pad*2,4)
        ctx.rect(width,0,-width,height)
        ctx.fillStyle = 'rgba(7,31,47,.37)'
        ctx.fill('evenodd')
        ctx.beginPath()
        ctx.roundRect(Math.max(x-pad,2),Math.max(y-pad,2),w+pad*2,h+pad*2,4)
        ctx.strokeStyle = '#10324a'
        ctx.lineWidth = 5
        ctx.stroke()
        ctx.strokeStyle = '#ffbc35'
        ctx.lineWidth = 2.4
        ctx.stroke()
      }
      ctx.restore()
      return canvas.toDataURL('image/jpeg',.95).split(',')[1]
    }
  },{frames,stills,viewport})
  const encoder = spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-i','-',
    '-an','-vf','scale=1024:640:flags=lanczos','-vcodec','libx264','-preset','slow','-crf','23',
    '-maxrate','1450k','-bufsize','2400k','-pix_fmt','yuv420p','-g',String(fps*5),
    '-movflags','+faststart',file('first-route.mp4')],{stdio:['pipe','inherit','inherit']})
  const exit = once(encoder,'exit')
  for (let i=0; i<fps*40; i++) {
    const bytes = i < fps*35 ? Buffer.from(await stage.evaluate(t=>window.render(t),i/fps),'base64')
      : await readFile(file('train'+(i-fps*35)+'.jpg'))
    if (!encoder.stdin.write(bytes)) await once(encoder.stdin,'drain')
  }
  encoder.stdin.end()
  if ((await exit)[0]) throw Error('Video encoding failed')
}

try {
  if (!process.argv.includes('--encode')) await record()
  await encode()
} finally { await browser.close() }
