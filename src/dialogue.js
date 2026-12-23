import timings from './briefing-times.json' with { type: 'json' }

// Bring each word up to full ink as the corresponding sound starts.
const fadeMs = 80

export function followDialogue(quote, keys, media, { signal, button }) {
  const parts = keys.map((key) => timings[key])
  const text = quote.textContent.split(/\s+/)
  // Leave the full quote alone if any of the recordings lacks timings.
  if (parts.some((part) => !part) || parts.flat().length !== text.length) return

  // Keep the complete transcript in the accessibility tree and reserve its
  // final line breaks. The instructions and buttons below it must stay put.
  const words = text.map((word) => {
    const span = document.createElement('span')
    span.textContent = word
    return span
  })
  quote.replaceChildren(...words.flatMap((word, i) => (i ? [' ', word] : [word])))
  quote.classList.add('spokenLine')
  let shown = words.length
  let offset = 0
  let starts
  let readAhead = false
  let timer

  function paint(count) {
    if (count === shown) return
    while (shown > count) words[--shown].classList.add('pending')
    while (shown < count) words[shown++].classList.remove('pending')
    quote.classList.toggle('waiting', count === 0)
    if (button) button.hidden = count === words.length
  }

  const sync = () => renderAt(media.currentTime * 1000)
  function renderAt(elapsed) {
    clearTimeout(timer)
    if (!starts || media.muted || !media.volume) return paint(words.length)
    // Re-read the actual playhead on every cue. No accumulated delays after
    // a seek, a slow frame, or switching to the matching audio-only file.
    const now = elapsed + fadeMs
    const next = starts.findIndex((time) => time > now)
    if (next < 0) return paint(offset + starts.length)
    paint(offset + next)
    if (!media.paused && media.playbackRate > 0 && media.readyState >= media.HAVE_FUTURE_DATA) {
      timer = setTimeout(sync, Math.max(16, (starts[next] - now) / media.playbackRate))
    }
  }

  function cue(index = 0) {
    // Reading ahead applies to the whole visit, until the player replays it.
    if (index === 0) readAhead = false
    if (readAhead) return
    offset = parts.slice(0, index).flat().length
    starts = parts[index]
    // The previous recording can still be on its last frame at this point.
    renderAt(0)
  }

  function showAll() {
    starts = null
    sync()
  }

  for (const event of ['playing', 'timeupdate', 'pause', 'seeked', 'ratechange', 'volumechange']) {
    media.addEventListener(event, sync, { signal })
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  button?.addEventListener('click', () => {
    readAhead = true
    showAll()
  }, { signal })
  return { cue, showAll }
}
