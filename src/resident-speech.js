import { residentMedia } from './residents.js'

// Kokoro records phonemes on the same clock as the voice track. Anticipate
// the next consonant slightly, particularly where lips close for B, P and M.
// Each target describes opening, half-width, rounding and visible teeth.
const rest = [.65, 17, 0, 0]
const shapes = [
  ['sil', rest],
  ['b p m', [0, 15, 0, 0]],
  ['f v', [2.5, 15, 0, .95]],
  ['w u ʊ oʊ', [5.6, 8, 1, .15]],
  ['ɔ ɔɪ', [8.4, 10, 1, .25]],
  ['ʃ ʒ dʒ tʃ ɹ', [3.4, 11, .8, .6]],
  ['s z θ ð', [2.1, 17, 0, 1]],
  ['t d n l ɾ', [3.5, 16, 0, .86]],
  ['i ɪ j', [4, 19, 0, .88]],
  ['eɪ ɛ', [6.5, 18, 0, .94]],
  ['ɑ ʌ æ aɪ aʊ', [10.5, 16, .12, .85]],
  ['k ɡ ŋ h ə ɐ ɜ', [5.5, 15, .23, .58]],
]
const poses = new Map(shapes.flatMap(([sounds, pose]) => sounds.split(' ').map(s => [s, pose])))
const smooth = n => n <= 0 ? 0 : n >= 1 ? 1 : n*n*(3-2*n)
const pulse = (ms, center, span) => smooth(1-Math.abs(ms-center)/span)

export function mouthAt(phones, ms) {
  const t = ms + 26
  const i = phones.findIndex(([, , end]) => end > t)
  if (i < 0) return rest
  const [sound, start, end] = phones[i]
  const nearStart = t < (start + end) / 2
  const neighbor = phones[nearStart ? i-1 : i+1]
  const shape = poses.get(sound) || rest
  if (!neighbor) return shape
  const amount = smooth(1 - Math.abs(t - (nearStart ? start : end)) /
    Math.min(58, (end - start) / 2, (neighbor[2] - neighbor[1]) / 2)) * .5
  const next = poses.get(neighbor[0]) || rest
  return amount ? shape.map((v, n) => v + amount * (next[n] - v)) : shape
}

function performance(resident, { words, phones = [], end }, signal) {
  const talk = resident.querySelector('q')
  const text = talk.textContent.split(/\s+/)
  const spans = text.length === words.length ? text.map(word => {
    const span = document.createElement('span')
    span.textContent = word
    return span
  }) : []
  if (spans.length) talk.replaceChildren(...spans.flatMap((el, i) => i ? [' ',el] : [el]))
  const length = end ?? phones.at(-1)[2]
  const phase = [...resident.dataset.speaker].reduce((n, c) => n + c.charCodeAt(0), 0) % 13
  const pauses = phones.filter(([sound,start,end]) => sound === 'sil' && start>0 && end-start>120 && end<length)
  const blinks = pauses.map(([,start,end]) => start + (end-start)*.43)
  for (let t=1170+phase*70; t<length-350; t+=2820+phase*35) {
    if (!blinks.some(ms => Math.abs(ms-t)<1250)) blinks.push(t)
  }
  // Give sustained vowels a small brow lift and a nod on the stressed beat.
  const beats = []
  for (const [sound, start, end] of phones) {
    if (end-start >= 125 && (poses.get(sound)?.[0] || 0) >= 5 && start-(beats.at(-1) ?? -1000)>650)
      beats.push(start)
  }
  let rig
  if (phones.length) {
    const img = resident.querySelector('img')
    const url = residentMedia(resident.dataset.speaker).base + '.face.json'
    Promise.all([import('./resident-rig.js'), fetch(url, {signal}).then(r=>r.json()), img.decode()])
      .then(([{ residentRig }, points]) => {
        if (!signal.aborted && points.length === 468*3) rig = residentRig(img, points)
      }).catch(() => { /* A still and synchronized text work without WebGL. */ })
  }
  let current = -1
  function showWord(index) {
    if (current === index) return
    spans[current]?.classList.remove('wordNow')
    spans[index]?.classList.add('wordNow')
    current = index
  }
  function paint(ms) {
    const next = words.findIndex(at => at > ms+18)
    showWord(ms>length-170 ? -1 : (next<0 ? words.length : next)-1)
    if (!rig) return
    const [gap, width, round, teeth] = mouthAt(phones, ms)
    const activity = smooth(ms/380)*smooth((length-ms)/380)
    const lift = beats.reduce((v,t)=>Math.max(v,pulse(ms,t,320)),0)
    const blink = blinks.reduce((v,t)=>Math.max(v,pulse(ms,t,121)),0)
    const turn = activity * Math.sin(ms*.00195 + phase)
    const nod = activity * (Math.sin(ms*.0046+phase)*.94+lift*1.35)
    rig.draw({
      gap, round, teeth, lift, blink,
      spread: (width - 17) * .038, turn: turn*.041, nod: nod*.029, tilt: turn*.022 + nod*.006,
    })
  }
  return {
    paint,
    rest() { showWord(-1); rig?.rest() },
    dispose() { showWord(-1); rig?.dispose() },
  }
}

function label(button, text) {
  button.title = text
  button.setAttribute('aria-label', text)
}

// One active media element owns the sound and clock. Selecting a portrait
// only changes who is speaking. Choosing a request is a separate action.
export function speakAtHearing(dialog, settings) {
  const portraits = [...dialog.querySelectorAll('.resident')]
  if (!portraits.length) return
  const mute = dialog.querySelector('.residentMute')
  const events = new AbortController()
  const listen = (node, event, fn) => node.addEventListener(event, fn, {signal:events.signal})
  const player = item => item.querySelector('.residentPlay')
  const name = item => item.querySelector('.residentName').textContent
  const volume = Math.max(0, Math.min(1, settings.volume/100))
  let active = portraits.find(el => el.querySelector('[aria-pressed=true]')) || portraits[0]
  let pose, frame, load, media
  let playing = false
  let muted = !settings.residentVoice

  function controls() {
    mute.hidden = !volume
    mute.classList.toggle('silent', muted)
    label(mute, muted ? 'Unmute residents' : 'Mute residents')
    for (const item of portraits) {
      const button = player(item)
      const state = item !== active ? 'listen' : playing ? 'pause' : media?.ended ? 'replay' : 'listen'
      button.dataset.state = state
      const verb = { listen:'Listen to', pause:'Pause', replay:'Replay' }[state]
      button.disabled = !volume
      label(button, volume ? verb + ' ' + name(item) : 'Raise the volume in Settings to hear residents')
    }
  }
  function update() {
    cancelAnimationFrame(frame)
    if (!pose || !playing || media.paused || document.hidden) return
    pose.paint(media.currentTime*1000)
    frame = requestAnimationFrame(update)
  }
  function pause() {
    playing = false
    media?.pause()
    cancelAnimationFrame(frame)
    controls()
  }
  function release() {
    load?.abort()
    cancelAnimationFrame(frame)
    pose?.dispose()
    pose = null
    if (media) {
      media.pause()
      media.removeAttribute('src')
      media.load()
      media.remove()
      media = null
    }
  }
  function select(item, audioOnly) {
    release()
    active = item
    const { recording, video } = residentMedia(item.dataset.speaker, item.dataset.take)
    const motion = video && !audioOnly
    load = new AbortController()
    const { signal } = load
    media = document.createElement(motion ? 'video' : 'audio')
    media.volume = volume
    media.setAttribute('aria-hidden','true')
    if (motion) {
      media.playsInline = true
      media.disablePictureInPicture = true
      media.poster = item.querySelector('img').src
      item.querySelector('img').after(media)
    } else {
      media.hidden = true
      dialog.append(media)
    }
    media.addEventListener('playing', update, {signal})
    media.addEventListener('ended', () => {
      pose?.rest()
      pause()
    }, {signal})
    media.addEventListener('error', () => {
      if (motion) {
        // The AAC fallback was extracted from this same performance.
        const time = media.currentTime
        select(item, true)
        if (time) media.currentTime = time
        if (playing) play(item)
      } else {
        pause()
        release()
        label(player(item), 'Recording unavailable. Read the statement below.')
      }
    }, {signal})
    media.src = recording + (motion ? '.mp4' : '.m4a')
    if (!settings.reduce) {
      fetch(recording + '.json', { signal }).then(r => r.json()).then(data => {
        if (signal.aborted || !data.words?.length) return
        pose = performance(item, data, signal)
        update()
      }).catch(() => { /* The full transcript stays readable without timing data. */ })
    }
  }
  function play(item) {
    if (!volume || muted || document.hidden) return
    if (item !== active || !media) select(item, settings.reduce)
    if (media.ended) media.currentTime = 0
    playing = true
    controls()
    const current = media
    media.play().catch(error => {
      if (current !== media || current.error || error.name === 'AbortError') return
      // Direct links can open before the browser allows sound.
      pause()
    })
  }
  function setMuted(value) {
    muted = value
    settings.setResidentVoice(!muted)
    if (muted) pause()
    else play(active)
  }
  for (const item of portraits) {
    const selected = item.querySelector('.petition[aria-pressed=true]')
    if (selected) listen(selected, 'click', () => {
      if (active !== item) play(item)
    })
    listen(player(item),'click', () => {
      if (muted) {
        if (active !== item) release()
        active = item
        setMuted(false)
      } else if (item === active && playing) pause()
      else play(item)
    })
  }
  listen(mute,'click', () => setMuted(!muted))
  listen(document,'visibilitychange', () => {
    if (document.hidden) {
      media?.pause()
      cancelAnimationFrame(frame)
    } else if (playing) play(active)
  })
  controls()
  play(active)
  return () => {
    events.abort()
    release()
  }
}
