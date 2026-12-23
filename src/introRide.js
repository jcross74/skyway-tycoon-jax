// The recording runs independently of the playable city. It should survive
// title menu redraws without restarting or consuming a single service minute.
let active

function mount(video) {
  const events = new AbortController()
  const options = { signal: events.signal }
  let finished = false
  let paused
  let menuOpen = false

  function finish(reason) {
    if (finished) return
    finished = true
    video.classList.remove('playing')
    events.abort()
    video.dispatchEvent(new CustomEvent('introend', { bubbles: true, detail: { reason } }))
  }
  function update() {
    const hold = menuOpen || document.hidden
    if (finished || paused === hold) return
    paused = hold
    if (hold) video.pause()
    else
      video.play().catch((error) => {
        // A menu or tab change can cancel a pending play() before it begins.
        if (!paused && error.name !== 'AbortError') finish('blocked')
      })
  }

  video.muted = true
  video.playsInline = true
  video.addEventListener('playing', () => video.classList.add('playing'), options)
  video.addEventListener('ended', () => finish('ended'), options)
  video.addEventListener('error', () => finish('error'), options)
  document.addEventListener('visibilitychange', update, options)
  video.src = '/intro-ride.mp4'

  return {
    video,
    hold(open) {
      menuOpen = open
      update()
    },
    stop() {
      finished = true
      events.abort()
      video.classList.remove('playing')
      video.pause()
      video.removeAttribute('src')
      video.load()
    },
  }
}

export function syncIntroRide(enabled, menuOpen) {
  const video = enabled && document.querySelector('#titleScreen video.introRide')
  if (active && active.video !== video) {
    active.stop()
    active = null
  }
  if (!video) return
  active ??= mount(video)
  active.hold(menuOpen)
}
