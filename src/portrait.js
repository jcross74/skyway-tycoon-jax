import performances from '../scripts/voice/performances.json' with { type: 'json' }
import { followDialogue } from './dialogue.js'

// Each performance carries its own soundtrack. Let the media clock run both,
// including when a briefing is paused or the game tab goes into the background.
export function animatePortrait(dialog, { reduce, volume, voice, setVoice, startBriefing }) {
  const portrait = dialog.querySelector('.mayorPortrait')
  if (!portrait) return
  const quote = dialog.querySelector('.brief p[data-voice]')
  const clips = quote.dataset.voice.split(' ')
  const still = portrait.querySelector('.print img')
  const control = portrait.querySelector('.portraitControl')
  const prompt = control.querySelector('span')
  const speaker = portrait.querySelector('.portraitVoice')
  const events = new AbortController()
  const options = { signal: events.signal }
  const media = document.createElement(reduce ? 'audio' : 'video')
  media.volume = Math.max(0, Math.min(1, volume / 100))
  media.muted = !voice || !volume
  media.playsInline = true
  media.disablePictureInPicture = true
  media.setAttribute('aria-hidden', 'true')
  portrait.querySelector('.print').append(media)
  const camera = startBriefing?.(dialog, clips, media)
  const dialogue = reduce
    ? null
    : followDialogue(quote, clips, media, { ...options, button: portrait.querySelector('.portraitText') })
  let audioOnly = reduce
  let resumeAt = 0
  let index = 0
  let state = 'playing'

  // Both parts of a victory speech can have their own opening pose.
  function selectClip(next) {
    index = next
    audioOnly = reduce
    camera?.select(index)
    dialogue?.cue(index)
    const key = clips[index]
    const opening = Object.hasOwn(performances, key) ? `/mayor/${key}.webp` : '/mayor-briefing.webp'
    still.src = reduce ? '/mayor.webp' : opening
  }

  function label(button, text) {
    button.title = text
    button.setAttribute('aria-label', text)
  }
  function controls() {
    speaker.hidden = !volume
    speaker.classList.toggle('muted', media.muted)
    label(speaker, media.muted ? 'Unmute the mayor' : 'Mute the mayor')
    control.hidden = audioOnly && media.muted
    prompt.textContent = state === 'blocked' ? (media.muted ? 'Play' : 'Play with sound') : ''
    if (state === 'playing') {
      control.className = 'portraitControl pause'
      label(control, 'Pause briefing')
    } else if (state === 'finished') {
      control.className = 'portraitControl replay'
      label(control, 'Replay briefing')
    } else {
      control.className = 'portraitControl play'
      label(control, prompt.textContent || 'Resume briefing')
    }
  }
  function update() {
    if (state === 'failed') return
    controls()
    if (state !== 'playing' || document.hidden || control.hidden) {
      media.pause()
      return
    }
    const src = '/mayor/' + clips[index] + (audioOnly ? '.m4a' : '.mp4')
    if (media.getAttribute('src') !== src) {
      media.classList.remove('visible')
      media.src = src
      if (resumeAt) media.currentTime = resumeAt
      resumeAt = 0
    }
    if (!media.paused) return
    media.play().catch((error) => {
      if (
        events.signal.aborted ||
        error.name === 'AbortError' ||
        media.error ||
        media.getAttribute('src') !== src
      )
        return
      // A direct visit may need a user gesture. Keep the opening pose
      // so the player can hear the whole line with the first click.
      state = 'blocked'
      dialogue?.showAll()
      controls()
    })
  }

  media.addEventListener(
    'playing',
    () => {
      if (!audioOnly) media.classList.add('visible')
    },
    options,
  )
  media.addEventListener(
    'ended',
    () => {
      if (index + 1 < clips.length) {
        selectClip(index + 1)
        update()
      } else {
        // Keep the final frame visible until replay or dismissal.
        state = 'finished'
        dialogue?.showAll()
        controls()
      }
    },
    options,
  )
  media.addEventListener(
    'error',
    () => {
      media.classList.remove('visible')
      if (!audioOnly) {
        // The audio-only file shares the exact timeline of the video.
        resumeAt = media.currentTime
        audioOnly = true
        update()
      } else {
        state = 'failed'
        dialogue?.showAll()
        control.hidden = speaker.hidden = true
      }
    },
    options,
  )
  control.addEventListener(
    'click',
    () => {
      if (state === 'finished') selectClip(0)
      if (state === 'blocked') dialogue?.cue(index)
      state = state === 'playing' ? 'paused' : 'playing'
      update()
    },
    options,
  )
  speaker.addEventListener(
    'click',
    () => {
      media.muted = !media.muted
      setVoice(!media.muted)
      if (state === 'blocked') {
        dialogue?.cue(index)
        state = 'playing'
      }
      update()
    },
    options,
  )
  document.addEventListener('visibilitychange', update, options)
  selectClip(0)
  update()
  return () => {
    camera?.stop()
    events.abort()
    media.pause()
    media.removeAttribute('src')
    media.load()
  }
}
