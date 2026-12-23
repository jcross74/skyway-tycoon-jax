export async function controlClock(page) {
  await page.addInitScript(() => {
    // Advance simulation time independently of the screenshot capture cost.
    let queue = [],
      now
    window.requestAnimationFrame = (fn) => {
      now ??= performance.now()
      return queue.push(fn)
    }
    window.tick = (ms) => {
      while (ms > 0) {
        const dt = Math.min(50, ms)
        ms -= dt
        now += dt
        const prev = queue
        queue = []
        for (const fn of prev) fn(now)
      }
    }
  })
}
