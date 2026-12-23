import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
const [name = 'start', width = 1440, height = 900, ...actions] = process.argv.slice(2)
const page = await browser.newPage({ viewport: { width: +width, height: +height } })
page.on('pageerror', console.error)
page.on('console', (msg) => console.log(msg.type(), msg.text().slice(0, 300)))
await page.goto('http://127.0.0.1:5173/' + (name.startsWith('compat') ? '?compat' : '') + '#ride')
await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 }).catch(console.error)
console.log('Ready in', await page.evaluate(() => performance.now()))
for (const act of actions) {
  if (act.startsWith('@')) await page.mouse.click(...act.slice(1).split(',').map(Number))
  else if (act.startsWith('!')) await page.keyboard.press(act.slice(1))
  else await page.locator(act).first().click({ timeout: 4500 })
}
await page.waitForTimeout(700)
await page.screenshot({ path: '/private/tmp/' + name + '.png', timeout: 20000 })
await browser.close()
