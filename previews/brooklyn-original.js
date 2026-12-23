import { lipPaths } from '../src/resident-art.js'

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

function performance(resident, { words, phones }) {
  const part = name => resident.querySelector('[data-' + name + ']')
  const lips = Array.from(part('lips').children)
  const jaw = part('jaw'), head = part('head'), back = part('back')
  const eyes = part('eyes'), brows = part('brows'), features = part('features'), shoulders = part('shoulders')
  const talk = resident.querySelector('q')
  const text = talk.textContent.split(/\s+/)
  const spans = text.length === words.length ? text.map(word => {
    const span = document.createElement('span')
    span.textContent = word
    return span
  }) : []
  if (spans.length) talk.replaceChildren(...spans.flatMap((el, i) => i ? [' ',el] : [el]))
  const length = phones.at(-1)[2]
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
  const expression = resident.dataset.take === 'reply' ? 1 : resident.dataset.take === 'quote' ? .5 : 0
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
    const [gap, width, round, teeth] = mouthAt(phones, ms)
    const activity = smooth(ms/380)*smooth((length-ms)/380)
    const lift = beats.reduce((v,t)=>Math.max(v,pulse(ms,t,320)),0)
    const blink = blinks.reduce((v,t)=>Math.max(v,pulse(ms,t,121)),0)
    const turn = activity * Math.sin(ms*.00195 + phase)
    const nod = activity * (Math.sin(ms*.0046+phase)*.94+lift*1.35)
    const tilt = turn*2.5+nod*.55
    const breath = activity * Math.sin(ms*.002)
    const smile = 3.6 + activity * (expression*2 - 1.45 + .65*lift - round*1.2)
    const shape = lipPaths(gap, width, round, teeth, smile)
    for (let i=0; i<lips.length; i++) lips[i].setAttribute('d', shape[i])
    const rotate = `translate(${turn*1.9} ${nod}) rotate(${tilt} 90 132)`
    head.setAttribute('transform', rotate)
    back.setAttribute('transform', rotate)
    features.setAttribute('transform', `translate(${turn*3} ${nod*.65})`)
    jaw.setAttribute('transform', `translate(0 83) scale(1 ${1+Math.max(0,gap-.7)*.006}) translate(0 -83)`)
    eyes.setAttribute('transform', `translate(${turn*.58} 83) scale(1 ${1-blink*.98+lift*.05}) translate(0 -83)`)
    brows.setAttribute('transform', `translate(0 ${-lift*2.5+blink*1.5}) rotate(${turn*1.5} 90 75)`)
    shoulders.setAttribute('transform', `translate(0 ${breath*1.35})`)
  }
  return { paint, rest: () => { paint(0); showWord(-1) } }
}

function label(button, title) {
  button.title = title
  button.setAttribute('aria-label', title)
}

// Only one player exists, even on a ballot with two independently playable
// portraits. Listening is separate from choosing which request to fund.
export function speakAtHearing(dialog, settings) {
  const portraits = [...dialog.querySelectorAll('.resident')]
  if (!portraits.length) return
  const mute = dialog.querySelector('.residentMute')
  const audio = document.createElement('audio')
  const events = new AbortController()
  const options = { signal: events.signal }
  const listen = (node, event, fn) => node.addEventListener(event, fn, options)
  const player = item => item.querySelector('.residentPlay')
  const name = item => item.querySelector('.residentName').textContent
  let active = portraits.find(el => el.querySelector('[aria-pressed=true]')) || portraits[0]
  let pose, frame, load, playing = false
  let muted = !settings.residentVoice
  audio.volume = Math.max(0, Math.min(1, settings.volume/100))
  audio.hidden = true
  dialog.append(audio)

  function controls() {
    mute.hidden = !audio.volume
    mute.classList.toggle('silent', muted)
    label(mute, muted ? 'Unmute residents' : 'Mute residents')
    for (const item of portraits) {
      const button = player(item)
      const state = item !== active ? 'listen' : playing ? 'pause' : audio.ended ? 'replay' : 'listen'
      button.dataset.state = state
      const verb = { listen:'Listen to', pause:'Pause', replay:'Replay' }[state]
      button.disabled = !audio.volume
      label(button, audio.volume ? verb + ' ' + name(item) : 'Raise the volume in Settings to hear residents')
    }
  }
  function update() {
    cancelAnimationFrame(frame)
    if (!pose || !playing || audio.paused || document.hidden) return
    pose.paint(audio.currentTime*1000)
    frame = requestAnimationFrame(update)
  }
  function stop() {
    playing = false
    audio.pause()
    cancelAnimationFrame(frame)
  }
  function pause() {
    stop()
    controls()
  }
  function end() {
    pose?.rest()
    pause()
  }
  function play(item) {
    if (!audio.volume || muted || document.hidden) return
    const url = '/residents/' + item.dataset.speaker.replace('/', '-') + '-' + item.dataset.take
    if (audio.getAttribute('src') !== url+'.m4a') {
      end()
      pose = null
      load?.abort()
      load = new AbortController()
      const { signal } = load
      active = item
      audio.src = url + '.m4a'
      if (!settings.reduce) {
        fetch(url + '.json', { signal }).then(r => r.json()).then(data => {
          if (signal.aborted || !data.phones?.length || !data.words?.length) return
          pose = performance(item, data)
          update()
        }).catch(() => { /* The full transcript stays readable without timing data. */ })
      }
    }
    if (audio.ended) audio.currentTime = 0
    playing = true
    controls()
    audio.play().catch(error => {
      if (events.signal.aborted || error.name === 'AbortError' || active !== item) return
      // Direct links can open before the browser allows sound.
      pause()
    })
  }
  function setMuted(value) {
    muted = value
    settings.setResidentVoice(!muted)
    if (muted) end()
    else play(active)
  }
  for (const item of portraits) {
    const selected = item.querySelector('.petition[aria-pressed=true]')
    if (selected) listen(selected, 'click', () => {
      if (active !== item) play(item)
    })
    listen(player(item),'click', () => {
      if (muted) {
        active = item
        setMuted(false)
      } else if (item === active && playing) pause()
      else play(item)
    })
  }
  listen(mute,'click', () => setMuted(!muted))
  listen(audio,'playing', update)
  listen(audio,'ended', end)
  listen(audio,'error', () => {
    end()
    label(player(active), 'Recording unavailable. Read the statement below.')
  })
  listen(document,'visibilitychange', () => {
    if (document.hidden) {
      audio.pause()
      cancelAnimationFrame(frame)
    } else if (playing) play(active)
  })
  controls()
  play(active)
  return () => {
    events.abort()
    load?.abort()
    stop()
    audio.removeAttribute('src')
    audio.load()
    audio.remove()
  }
}
