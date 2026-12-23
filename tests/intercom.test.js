import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { setImmediate as settle } from 'node:timers/promises'
import { customStop, newGame } from '../src/game.js'
import { announcementParts, createIntercom, exitRecording, intercomScript, platformDelay } from '../src/intercom.js'
import { namedStops } from '../src/service-map.js'
import { makeService, servicePose } from '../src/world.js'

test('every named stop and every district can be announced, including numbered platforms', () => {
  const script = intercomScript()
  const city = newGame()
  for (const stop of namedStops.values()) {
    assert.deepEqual(announcementParts(stop), [stop.id])
    const prefix = stop.id === 'stadium' ? 'Arriving at ' : 'Next stop, '
    assert.equal(script.get(stop.id), prefix + stop.name + '.')
    const custom = customStop(city, stop)
    const [area, number] = announcementParts(custom)
    assert.equal(script.get(area), 'Next stop, ' + stop.district + '.')
    assert.equal(script.get(number), custom.name.split(' ').at(-1) + '.')
  }
  const outer = customStop(city, { x: -22000, z: 17000 })
  assert.deepEqual(announcementParts(outer), ['district-jacksonville', 'number-1'])
  for (const [n, parts] of [[20, [20]], [30, [30]], [97, [90, 7]], [104, [1, 0, 4]]]) {
    const keys = announcementParts({ ...outer, name: 'Jacksonville ' + n })
    assert.deepEqual(keys.map(key => script.get(key)), ['Next stop, Jacksonville.', ...parts.map(p => p + '.')])
  }
})

test('every named station has its own exit or connecting bus announcement', () => {
  const script = intercomScript()
  const keys = [...script.keys()].filter(key => key.startsWith('exit-'))
  assert.equal(keys.length, namedStops.size)
  for (const stop of namedStops.values()) {
    const key = exitRecording(stop)
    assert.equal(key, 'exit-' + stop.id)
    assert.match(script.get(key), /^(Exit|Transfer) here for .+\.$/, stop.name)
  }
  assert.match(script.get('exit-townsend'), /^Transfer here for Route 23/)
  assert.match(script.get('exit-southside'), /^Transfer here for .*Red Line to Jacksonville Beach/)
  assert.match(script.get('exit-beaches'), /Seawalk Pavilion/)
})

test('landmark directions belong to a platform even when a district reuses its station name', () => {
  const script = intercomScript()
  const sanMarco = namedStops.get('sanmarco')
  const square = namedStops.get('square')
  assert.match(script.get(exitRecording(sanMarco)), /Friendship Fountain/)
  assert.match(script.get(exitRecording(square)), /Three Lions Fountain/)
  assert.match(script.get(exitRecording(namedStops.get('eighth'))), /Klutho House/)
  const nearby = customStop(newGame(), { x: square.x + 90, z: square.z })
  assert.deepEqual(announcementParts(nearby), ['sanmarco', 'number-1'])
  assert.equal(exitRecording(nearby), 'exit-square')
  assert.equal(exitRecording({ ...nearby, x: square.x + 140 }), null)
  assert.equal(exitRecording({ ...nearby, district: 'Southbank' }), null)
  assert.equal(exitRecording(customStop(newGame(), { x: -22000, z: 17000 })), null)
})

test('each MP3 title matches the complete scripted line, including punctuation', () => {
  for (const [id, text] of intercomScript()) {
    const clip = readFileSync(new URL('../public/intercom/' + id + '.mp3', import.meta.url))
    assert.equal(clip.toString('ascii', 0, 3), 'ID3', id)
    // ffmpeg writes a null-terminated UTF-8 title in the ID3v2.4 TIT2 frame.
    const frame = clip.indexOf('TIT2')
    assert.ok(frame >= 10, id)
    assert.equal(clip[frame + 10], 3, id)
    const start = frame + 11
    assert.equal(clip.toString('utf8', start, clip.indexOf(0, start)), text, id)
  }
})

// Use numeric tags where the voices overlap and recording keys elsewhere.
const rate = 100
const caller = .5, crowd = [.125, .1875]
function buffer(length, key = null, numberOfChannels = 1) {
  const data = Array.from({ length: numberOfChannels }, (_, ch) =>
    Array(length).fill(Array.isArray(key) ? key[ch] : key))
  return {
    length, duration: length / rate, sampleRate: rate, numberOfChannels,
    getChannelData: channel => data[channel],
    copyToChannel(samples, channel, offset = 0) { data[channel].splice(offset, samples.length, ...samples) },
  }
}
function recording(key) {
  if (key === 'duuuval') return buffer(rate * 2, caller)
  if (key === 'duuuval-fans') return buffer(rate * 3.6, crowd, 2)
  return buffer(rate * (key.startsWith('exit-') ? 3 : key.startsWith('number-') ? 0.5 : 2), key)
}

function setup(t, decode = recording) {
  const starts = [], stops = []
  t.mock.method(globalThis, 'fetch', async url => ({
    ok: true, arrayBuffer: async () => url.match(/^\/intercom\/(.+)\.mp3$/)[1],
  }))
  const context = {
    currentTime: 0, sampleRate: rate,
    createBuffer: (channels, length) => buffer(length, null, channels),
    decodeAudioData: decode,
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {} }),
    createBufferSource: () => ({
      connect(output) { return output },
      start(at, offset) {
        const samples = this.buffer.getChannelData(0)
        const parts = samples.filter((key, i) => i === 0 || key !== samples[i - 1])
        const right = this.buffer.numberOfChannels === 2 ? this.buffer.getChannelData(1) : null
        starts.push({ key: parts[0], parts, samples, right, duration: this.buffer.duration, at, offset })
      },
      stop(at) { stops.push(at) },
    }),
  }
  const city = newGame()
  const pa = createIntercom(context)
  const update = (train, rate = 1, volume = 1) => pa.update(city, train, rate, volume)
  return { context, city, starts, stops, update, pa }
}

test('a custom stop joins district and number recordings into one uninterrupted announcement', async t => {
  const { city, starts, update } = setup(t)
  city.stops.push({ id: 'new31', district: 'LaVilla', name: 'LaVilla 24' })
  const train = { next: 'new31', secondsToStop: 5 }
  update(train)
  await settle()
  assert.equal(update(train), true)
  assert.equal(starts.length, 1)
  assert.deepEqual(starts[0].parts, ['lavilla', 'number-20', 'number-4'])
  assert.equal(starts[0].duration, 3)
})

test('a normal approach plays the station name and its own directions once at every named platform', async t => {
  const { city, context, starts, update } = setup(t)
  city.stops = [...namedStops.values()]
  for (const { id } of city.stops) {
    const train = { next: id, secondsToStop: 12 }
    const count = starts.length
    update(train)
    await settle()
    while (train.secondsToStop > 0) {
      train.secondsToStop -= .5
      context.currentTime += .5
      update(train)
    }
    assert.equal(starts.length, count + 1, id)
    assert.deepEqual(starts.at(-1).parts, [id, null, 'exit-' + id], id)
  }
})

test('a numbered San Marco stop by the Square gives the Square directions after its number', async t => {
  const { city, starts, update } = setup(t)
  const stop = customStop(city, namedStops.get('square'))
  city.stops.push(stop)
  const train = { next: stop.id, secondsToStop: 7 }
  update(train)
  await settle()
  assert.equal(update(train), true)
  assert.deepEqual(starts[0].parts, ['sanmarco', 'number-1', null, 'exit-square'])
})

test('one announcement precedes each arrival, including the return through Jefferson', async t => {
  const { context, city, starts, update } = setup(t)
  const line = makeService(city, ['lavilla', 'jefferson', 'central'])
  const train = { line }
  for (let time = 0; time < line.time * 2; time += 0.5) {
    context.currentTime = time
    Object.assign(train, servicePose(line, time))
    const count = starts.length
    update(train)
    await settle()
    if (starts.length > count) {
      assert.equal(train.stop, null)
      assert.equal(starts.at(-1).key, train.next)
      assert.deepEqual(starts.at(-1).parts, [train.next, null, 'exit-' + train.next])
      assert.ok(train.secondsToStop >= starts.at(-1).duration + 0.25 && train.secondsToStop <= 8)
    }
  }
  assert.deepEqual(starts.map(s => s.key), ['jefferson', 'central', 'jefferson', 'lavilla'])
})

test('a full call starts with the station, then a short silence, then its landmarks', async t => {
  const { update, starts } = setup(t)
  const train = { next: 'central', secondsToStop: 10 }
  update(train)
  await settle()
  assert.equal(update(train), false)
  train.secondsToStop = 6
  assert.equal(update(train), true)
  assert.equal(starts.length, 1)
  assert.deepEqual(starts[0].parts, ['central', null, 'exit-central'])
  assert.ok(starts[0].duration > 5 && starts[0].duration < 5.5)
})

test('the landmark cue follows the recorded directions through pause and the game-day handoff', async t => {
  const { city, context, update, pa } = setup(t)
  city.stops.push(namedStops.get('stadium'))
  city.day = 6
  const train = { next:'stadium', secondsToStop:11 }
  update(train)
  await settle()
  assert.equal(update(train), true)
  assert.ok(pa.exitCue(train).elapsed < 0)
  context.currentTime = 3.14
  assert.ok(Math.abs(pa.exitCue(train).elapsed-1) < .001)
  assert.equal(pa.exitCue({ ...train }), null)
  update(train,0)
  assert.equal(pa.exitCue(train), null)
  context.currentTime += 30
  update(train)
  assert.ok(Math.abs(pa.exitCue(train).elapsed-1) < .001)
  context.currentTime += 2.2
  assert.equal(pa.exitCue(train), null)
})

test('the EverBank arrival names the stadium, amphitheater and hotel on ordinary days too', async t => {
  const { city, starts, update } = setup(t)
  city.stops.push(namedStops.get('stadium'))
  const train = { next: 'stadium', secondsToStop: 6 }
  update(train)
  await settle()
  assert.equal(update(train), true)
  const lines = intercomScript()
  assert.equal(starts[0].parts.filter(Boolean).map(id => lines.get(id)).join(' '),
    'Arriving at EverBank Stadium. Exit here for Daily’s Place and the Four Seasons Hotel.')
})

test('fans answer once over the last syllable of the EverBank chant on each home date', async t => {
  assert.equal(intercomScript().get('duuuval'), 'DUUUVALLL!')
  assert.equal(intercomScript().get('duuuval-fans'), 'DUUUVALLL!')
  const { city, context, starts, update } = setup(t)
  city.stops.push(namedStops.get('stadium'))
  const train = { next: 'stadium' }
  for (const day of [6, 20]) {
    city.day = day
    const prior = starts.length
    Object.assign(train, { stop: null, secondsToStop: 11 })
    update(train)
    await settle()
    assert.equal(update(train), true)
    while (train.secondsToStop > 0) {
      context.currentTime += 0.25
      train.secondsToStop -= 0.25
      if (!train.secondsToStop) train.stop = 'stadium'
      update(train)
    }
    assert.equal(starts.length, prior + 1)
    const { parts, samples, right } = starts.at(-1)
    const both = caller + crowd[0]
    assert.deepEqual(parts.slice(0, 7), ['stadium', null, 'exit-stadium', null, caller, both, crowd[0]])
    const gap = (a, b) => (samples.indexOf(b) - samples.lastIndexOf(a) - 1) / rate
    assert.equal(gap('stadium', 'exit-stadium'), 0.14)
    assert.equal(gap('exit-stadium', caller), 0.14)
    assert.equal(samples.filter(key => key === both).length, .38 * rate)
    assert.equal(right.filter(key => key === caller + crowd[1]).length, .38 * rate)
    assert.equal(samples.length, (2 + 3 + 2 + 3.6) * rate + 14 + 14 - 38)
    const onset = samples.indexOf(both)
    assert.deepEqual(right.slice(0, onset), samples.slice(0, onset))
    const joined = onset + platformDelay * rate
    for (const [ch, channel] of [samples, right].entries()) {
      assert.equal(channel[joined], crowd[ch])
      assert.ok(channel[joined + rate / 2] > crowd[ch])
      assert.ok(channel[joined + rate * 2] > channel[joined + rate / 2])
      assert.equal(channel.at(-1), crowd[ch])
    }
  }
})

test('the two platform sides have distinct arrivals, with headroom and no extra playback', async t => {
  const { city, starts, update } = setup(t, key => {
    if (key !== 'duuuval-fans') return recording(key)
    const source = buffer(rate * 3.6, 0, 2)
    source.getChannelData(0)[rate * 2] = .5
    for (const ch of [0, 1]) source.getChannelData(ch).fill(ch ? -.75 : .75, rate * 3)
    return source
  })
  city.day = 6
  city.stops.push(namedStops.get('stadium'))
  const train = { next: 'stadium', secondsToStop: 11 }
  update(train)
  await settle()
  assert.equal(update(train), true)
  assert.equal(starts.length, 1)
  const { samples, right } = starts[0]
  const impulse = samples.length - rate * 1.6
  assert.equal(samples[impulse], .5)
  assert.equal(right[impulse], 0)
  const first = channel => channel.slice(impulse + 1).findIndex(v => v !== 0)
  assert.ok(first(samples) < first(right) && first(right) < .1 * rate)
  for (const channel of [samples, right]) {
    assert.ok(channel.slice(impulse).every(v => Math.abs(v) < .9))
  }
})

test('the fan gesture follows the overlapping audio samples at normal pitch, including across a pause', async t => {
  const { city, context, starts, pa, update } = setup(t)
  city.day = 6
  city.stops.push(namedStops.get('stadium'))
  const train = { next: 'stadium', secondsToStop: 33 }
  context.currentTime = 4
  update(train, 3)
  await settle()
  assert.equal(pa.fanCue(train), null)
  assert.equal(pa.announcing, null)
  assert.equal(update(train, 3), true)
  assert.equal(pa.announcing, train)
  const { at, samples } = starts[0]
  const onset = samples.indexOf(caller + crowd[0]) / rate
  context.currentTime = at + onset - 1 / rate
  assert.equal(pa.fanCue(train), null)
  assert.ok(Math.abs(pa.fanCue(train, 2).elapsed + 1 / rate) < 1e-9, 'lead time for the camera only')
  context.currentTime = at + onset
  assert.deepEqual(pa.fanCue(train), { elapsed: 0, duration: 3.6 })
  assert.equal(pa.fanCue({ ...train }), null)
  context.currentTime += .5
  train.secondsToStop -= 3 * (onset + .5)
  assert.equal(update(train, 0), false)
  context.currentTime += 20
  assert.equal(pa.announcing, train)
  assert.deepEqual(pa.fanCue(train), { elapsed: .5, duration: 3.6 })
  assert.equal(update(train, 3), true)
  context.currentTime += 1
  assert.ok(Math.abs(pa.fanCue(train).elapsed - 1.5) < 1e-9)
  context.currentTime = at + 20 + samples.length / rate
  assert.equal(pa.fanCue(train), null)
  assert.equal(pa.announcing, null)
  assert.equal(update(train, 3), false)
})

test('only the current audible approach can cue the fans', async t => {
  const { city, context, pa, update } = setup(t)
  city.day = 6
  city.stops.push(namedStops.get('stadium'))
  const train = { next: 'stadium', secondsToStop: 11 }
  update(train)
  await settle()
  assert.equal(update(train), true)
  context.currentTime = 8
  train.secondsToStop = 3
  assert.ok(pa.fanCue(train))
  assert.equal(update(train, 1, 0), false)
  assert.equal(pa.fanCue(train), null)
  assert.equal(update(train), true)
  assert.ok(pa.fanCue(train))
  train.next = 'central'
  assert.equal(pa.fanCue(train), null)
  train.next = 'stadium'
  train.stop = 'stadium'
  assert.equal(pa.fanCue(train), null)
  train.stop = null
  pa.pause()
  assert.ok(pa.fanCue(train))
  pa.dispose()
  assert.equal(pa.fanCue(train), null)
})

test('the longer home-game call loads early but waits for the approach to play', async t => {
  const requested = []
  const { city, starts, update } = setup(t, key => {
    requested.push(key)
    return recording(key)
  })
  city.stops.push(namedStops.get('stadium'))
  const train = { next: 'stadium', secondsToStop: 14 }
  city.day = 5
  update(train)
  await settle()
  assert.deepEqual(requested, [])
  city.day = 6
  update(train)
  await settle()
  assert.deepEqual(requested.sort(), ['duuuval', 'duuuval-fans', 'exit-stadium', 'stadium'])
  assert.equal(update(train), false)
  train.secondsToStop = 11
  assert.equal(update(train), true)
  assert.equal(starts[0].parts.at(-1), crowd[0])
})

test('ordinary dates and neighboring platforms keep the standard directions', async t => {
  const { city, starts, update } = setup(t)
  const stadium = namedStops.get('stadium')
  const nearby = customStop(city, { x: stadium.x + 70, z: stadium.z })
  assert.equal(exitRecording(nearby), 'exit-stadium')
  city.stops.push(stadium, nearby, namedStops.get('arena'))
  for (const [day, id] of [[5, 'stadium'], [7, 'stadium'], [13, 'stadium'], [6, nearby.id], [6, 'arena']]) {
    city.day = day
    const stop = city.stops.find(p => p.id === id)
    const train = { next: id, secondsToStop: 11 }
    update(train)
    await settle()
    update(train)
    train.secondsToStop = 6.5
    assert.equal(update(train), true)
    assert.deepEqual(starts.at(-1).parts, [...announcementParts(stop), null, exitRecording(stop)])
  }
})

test('a shorter game-day approach drops the response, then the chant, then directions', async t => {
  const { city, context, pa, starts, update } = setup(t)
  city.day = 6
  city.stops.push(namedStops.get('stadium'))
  for (const [seconds, parts] of [
    [8, ['stadium', null, 'exit-stadium', null, caller]],
    [6, ['stadium', null, 'exit-stadium']],
    [3, ['stadium']],
  ]) {
    const train = { next: 'stadium', secondsToStop: seconds }
    update(train)
    await settle()
    assert.equal(update(train), true)
    assert.deepEqual(starts.at(-1).parts, parts)
    context.currentTime += starts.at(-1).duration - .1
    assert.equal(pa.fanCue(train), null)
  }
})

test('missing or truncated recordings never cue fans without a complete call and response', async t => {
  let unavailable
  const { city, context, pa, starts, update } = setup(t, key => {
    if (key === unavailable) return Promise.reject(new Error('unavailable'))
    if (unavailable === 'truncated' && key === 'duuuval-fans') return buffer(rate * .2, key, 2)
    return recording(key)
  })
  city.day = 6
  city.stops.push(namedStops.get('stadium'))
  for (const [key, seconds, expected] of [
    ['duuuval-fans', 8, ['stadium', 'exit-stadium', caller]],
    ['truncated', 8, ['stadium', 'exit-stadium', caller]],
    ['duuuval', 6, ['stadium', 'exit-stadium']],
  ]) {
    unavailable = key
    const train = { next: 'stadium', secondsToStop: 11 }
    update(train)
    await settle()
    update(train)
    train.secondsToStop = seconds
    assert.equal(update(train), true)
    assert.deepEqual(starts.at(-1).parts.filter(Boolean), expected)
    context.currentTime += starts.at(-1).duration - .1
    assert.equal(pa.fanCue(train), null)
  }
})

test('a delayed crowd cannot interrupt the announcer or follow the train to another platform', async t => {
  let releaseFans
  const { city, starts, context, update } = setup(t, key =>
    key === 'duuuval-fans' ? new Promise(resolve => { releaseFans = resolve }) : recording(key))
  city.day = 6
  city.stops.push(namedStops.get('stadium'))
  const train = { next: 'stadium', secondsToStop: 11 }
  update(train)
  await settle()
  train.secondsToStop = 8
  assert.equal(update(train), true)
  assert.deepEqual(starts[0].parts.filter(Boolean), ['stadium', 'exit-stadium', caller])
  context.currentTime = 8
  train.stop = 'stadium'
  update(train)
  Object.assign(train, { next: 'central', stop: null, secondsToStop: 11 })
  update(train)
  releaseFans(recording('duuuval-fans'))
  await settle()
  update(train)
  train.secondsToStop = 6
  assert.equal(update(train), true)
  assert.equal(starts.length, 2)
  assert.deepEqual(starts[1].parts, ['central', null, 'exit-central'])
})

test('three real seconds at fast-forward fit just the station name', async t => {
  const { update, starts, pa } = setup(t)
  const train = { next: 'central', secondsToStop: 24 }
  update(train, 8)
  await settle()
  assert.equal(update(train, 8), true)
  assert.deepEqual(starts[0].parts, ['central'])
  assert.equal(pa.exitCue(train), null)
})

test('a missing landmark recording still leaves the station name audible', async t => {
  const { update, starts } = setup(t, key => {
    if (key.startsWith('exit-')) return Promise.reject(new Error('unavailable'))
    return recording(key)
  })
  const train = { next: 'sanmarco', secondsToStop: 10 }
  update(train)
  await settle()
  train.secondsToStop = 5
  assert.equal(update(train), true)
  assert.deepEqual(starts[0].parts, ['sanmarco'])
})

test('a slow exit joins a long approach but cannot replace a short call already in progress', async t => {
  let release
  const { update, starts, context } = setup(t, key => key.startsWith('exit-')
    ? new Promise(resolve => { release = () => resolve(recording(key)) })
    : recording(key))
  const train = { next: 'jefferson', secondsToStop: 10 }
  update(train)
  await settle()
  assert.equal(update(train), false)
  release()
  await settle()
  train.secondsToStop = 6
  assert.equal(update(train), true)
  assert.deepEqual(starts[0].parts, ['jefferson', null, 'exit-jefferson'])
  train.next = 'central'
  train.secondsToStop = 9
  update(train, 3)
  await settle()
  assert.equal(update(train, 3), true)
  release()
  await settle()
  update(train, 3)
  assert.deepEqual(starts.map(s => s.parts), [['jefferson', null, 'exit-jefferson'], ['central']])
  context.currentTime = 0.5
  train.secondsToStop = 7.5
  update(train, 0)
  // Switching from 3× to 1× now leaves room for the exit, but keep the original take.
  assert.equal(update(train), true)
  assert.deepEqual(starts.at(-1).parts, ['central'])
  assert.equal(starts.at(-1).offset, 0.5)
})

test('a paused or muted approach stays quiet and a partial line resumes at its offset', async t => {
  const { context, starts, stops, update } = setup(t)
  const train = { next: 'central', secondsToStop: 5 }
  update(train)
  await settle()
  assert.equal(update(train, 0), false)
  assert.equal(update(train, 1, 0), false)
  assert.equal(starts.length, 0)
  assert.equal(update(train), true)
  context.currentTime = 0.75
  assert.equal(update(train, 0), false)
  assert.equal(stops.length, 1)
  context.currentTime = 8
  assert.equal(update(train), true)
  assert.deepEqual(starts.map(s => s.offset), [0, 0.75])
  assert.equal(update(train, 1, 0), false)
  assert.equal(stops.length, 2)
})

test('fast-forward skips a clip that no longer fits before the platform bell', async t => {
  const { update, starts } = setup(t)
  const train = { next: 'central', secondsToStop: 24 }
  update(train, 8)
  await settle()
  train.secondsToStop = 16
  assert.equal(update(train, 8), false)
  assert.equal(starts.length, 0)
})

test('a late decode cannot speak for another train or override the new destination', async t => {
  const pending = new Map()
  const { update, starts } = setup(t, key => new Promise(resolve => pending.set(key, resolve)))
  const first = { next: 'jefferson', secondsToStop: 5 }
  const second = { next: 'central', secondsToStop: 5 }
  update(first)
  await settle()
  update(second)
  await settle()
  pending.get('jefferson')(recording('jefferson'))
  pending.get('exit-jefferson')(recording('exit-jefferson'))
  await settle()
  assert.equal(update(second), false)
  assert.equal(starts.length, 0)
  pending.get('central')(recording('central'))
  pending.get('exit-central')(recording('exit-central'))
  await settle()
  assert.equal(update(second), true)
  assert.deepEqual(starts.map(s => s.key), ['central'])
})
