import { icon } from './icons.js'

// The film is a separate playthrough. Seeking or replaying never dispatches a
// command to the player's city. Keep the captions outside the footage so
// they are readable at phone sizes and can be read by assistive technology.
const chapters = [
  ['Your goal', 'Connect six neighborhoods and carry 15,000 riders a day while making a profit.'],
  ['Find your way', 'Drag the map to move. Zoom with + and −, the scroll wheel or a pinch.'],
  ['Open Build', 'Choose Build on the bottom toolbar. The city starts paused and planning is free.'],
  ['Pick two stops', 'Set From to LaVilla and To to Brooklyn. Or drag from a blue station to a green +.'],
  ['Check the path', 'The dotted line is your draft. Drag a + on the track to change its path.'],
  ['Check the price', 'Review riders and profit. Select Build for $3.45M to pay for this route and open Brooklyn.'],
  ['Start service', 'Press Play by the clock. Ride this line starts service and follows a train.'],
  ['Your next move', 'Return to City view. The trophy tracks your first $8M grant at 7,500 daily riders.'],
]
const seconds = 5
export const filmLength = seconds * chapters.length

// Replays from an active draft or established city must leave it intact.
export function canGuide(s,u) {
  return s.status === 'playing' && !s.serial && !u.panel && !u.returnDraft && (!u.title || !u.saved)
}

export function lessonView(first) {
  return `<div class="body lesson">
    <div class="filmTitle"><h2>Your first line</h2><span>LaVilla to Brooklyn</span>
      <button data-action="dismiss" aria-label="Back">${icon('X')}</button>
    </div>
    <video playsinline muted preload="auto" aria-label="A demonstration in a separate city" src="/first-route.mp4"></video>
    <div class="filmBar">
      <button type="button" data-film="toggle" aria-label="Play video">${icon('Play')}${icon('Pause')}</button>
      <input type="range" min="0" max="${filmLength}" step=".1" value="0" aria-label="Video position">
      <output aria-hidden="true"></output>
      <button type="button" data-film="prev" aria-label="Previous step">${icon('ChevronLeft')}</button>
      <button type="button" data-film="next" aria-label="Next step">${icon('ChevronRight')}</button>
    </div>
    <div class="filmFoot">
      <div class="filmCue" aria-live="polite" aria-atomic="true"><h3></h3><p></p></div>
      <button class="primary" data-action="${first ? 'practice' : 'dismiss'}">${first ? 'Try it' : 'Back to guide'} ${icon('ArrowRight',18)}</button>
    </div>
  </div>`
}

export function playLesson(dialog, u) {
  const video = dialog.querySelector('video')
  const toggle = dialog.querySelector('[data-film=toggle]')
  const output = dialog.querySelector('output')
  const slider = dialog.querySelector('input')
  const prev = dialog.querySelector('[data-film=prev]')
  const next = dialog.querySelector('[data-film=next]')
  const events = new AbortController()
  const options = {signal:events.signal}
  let current = -1
  function caption(index) {
    if (index === current) return
    current = index
    const [title, copy] = chapters[index]
    dialog.querySelector('h3').textContent = `${index+1} / ${chapters.length}   ${title}`
    dialog.querySelector('p').textContent = copy
    prev.disabled = index === 0
    next.disabled = index === chapters.length-1
  }
  function refresh() {
    if (events.signal.aborted || video.hidden) return
    const t = video.currentTime
    caption(Math.min(chapters.length-1,Math.floor(t/seconds)))
    slider.value = t
    output.textContent = '0:' + String(Math.floor(t)).padStart(2,'0') + ' / 0:' + filmLength
    toggle.classList.toggle('playing',!video.paused)
    toggle.setAttribute('aria-label', video.ended ? 'Replay video' : video.paused ? 'Play video' : 'Pause video')
  }
  function play() {
    // A browser may require an explicit press on Play.
    video.play().catch(refresh)
  }
  function seek(t) {
    if (video.hidden) return caption(Math.floor(t/seconds))
    video.currentTime = t
    refresh()
  }
  toggle.onclick = video.onclick = () => video.paused ? play() : video.pause()
  slider.oninput = () => seek(slider.valueAsNumber)
  prev.onclick = () => seek((current-1)*seconds)
  next.onclick = () => seek((current+1)*seconds)
  for (const event of ['play','timeupdate','pause','ended']) video.addEventListener(event,refresh,options)
  video.addEventListener('error',() => {
    // The same steps remain usable if the movie cannot be fetched.
    video.hidden = toggle.hidden = slider.hidden = true
    output.textContent = 'Read the steps'
  },options)
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) video.pause()
  },options)
  refresh()
  if (!u.reduce) play()
  return () => {
    events.abort()
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
}

export const routeGuide = () => `<aside id="firstRoute" hidden>
  <div role="status" aria-atomic="true"><strong></strong><p></p></div>
  <button data-action="endPractice" aria-label="End guide" title="End guide">${icon('X',18)}</button>
</aside>`

// Read actual player selections rather than advancing on clicks. A map drag
// can complete two steps at once, and Undo must bring the right cue back.
function stepFor(s,u) {
  if (s.serial) {
    if (u.speed || !s.stops.some(station => station.id === 'brooklyn')) return
    return [5,'.speeds [data-action="speed:1"]','Brooklyn is open! Press Play to run service. Check the trophy for your next goal.']
  }
  if (u.panel !== 'build') return [1,'#tools [data-action=build]','Choose Build to plan the line from LaVilla to Brooklyn.']
  if (u.origin !== 'lavilla') return [2,'#from','In the From list, choose LaVilla as your starting station.']
  if (u.end?.id !== 'brooklyn') return [3,'#to','In the To list, choose Brooklyn to preview the route for free.']
  if (u.quote?.error || u.quote?.price > s.cash)
    return [4,'#panel [data-action=undo]','Use Undo to revise the route. You can also switch to Elevated to keep costs down.']
  return [4,'#panel [data-action=confirm]','Check the forecast, then press the gold Build button to pay for the line and open Brooklyn.']
}

export function guideFirstRoute(s,u) {
  const note = document.getElementById('firstRoute')
  if (!u.practice && note.hidden) return
  document.querySelector('.routeFocus')?.classList.remove('routeFocus')
  note.hidden = true
  if (!u.practice || u.title || u.modal || u.preview || u.layers || (u.panel && u.panel !== 'build')) return
  const step = stepFor(s,u)
  if (!step) {
    u.practice = false
    return
  }
  const [number,selector,copy] = step
  const target = document.querySelector(selector)
  if (!target) return
  if (note.querySelector('p').textContent !== copy) {
    note.dataset.step = number
    note.querySelector('strong').textContent = 'First line   ' + number + ' / 5'
    note.querySelector('p').textContent = copy
  }
  target.classList.add('routeFocus')
  if (target.closest('#panel')) target.scrollIntoView({block:'nearest'})
  note.hidden = false
  const box = target.getBoundingClientRect()
  note.style.setProperty('--control-x',(box.x+box.width/2)+'px')
  note.style.setProperty('--control-y',(box.y+box.height/2)+'px')
}
