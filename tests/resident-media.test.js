import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hearings, closureReply } from '../src/council.js'
import { residents, residentMedia } from '../src/residents.js'
import { mouthAt } from '../src/resident-speech.js'

const cast = Object.entries(hearings).flatMap(([id, hearing]) =>
  Object.entries(hearing.requests).map(([key, request]) => [id + '/' + key, request]))

test('each side of every hearing has a named speaker and a distinct animated portrait', () => {
  assert.deepEqual(Object.keys(residents).sort(), cast.map(([id]) => id).sort())
  const names = new Set(), portraits = new Set()
  for (const [id] of cast) {
    const person = residents[id]
    assert.ok(person.name && person.role, id)
    names.add(person.name)
    const { base } = residentMedia(id, 'quote')
    const asset = ext => readFileSync(new URL('../public' + base + ext, import.meta.url))
    const art = asset('.webp')
    assert.equal(art.toString('ascii',0,4), 'RIFF', id)
    assert.equal(art.readUInt32LE(4) + 8, art.length, id)
    assert.equal(art.toString('ascii',8,16), 'WEBPVP8 ', id)
    assert.equal(art.readUInt16LE(26) & 0x3fff, 720, id)
    assert.equal(art.readUInt16LE(28) & 0x3fff, 960, id)
    const coords = JSON.parse(asset('.face.json'))
    assert.equal(coords.length, 468*3, id)
    assert.ok(coords.every(Number.isInteger), id)
    assert.ok(coords[33*3] < coords[263*3], id + ' eye order')
    assert.ok(coords[1*3+1] < coords[14*3+1], id + ' nose above lower lip')
    portraits.add(art.toString('base64'))
  }
  assert.equal(names.size, cast.length)
  assert.equal(portraits.size, cast.length)
})

// ffmpeg writes the artist and original line into each fast-start M4A.
// A stale recording should fail even when an edit kept the same word count.
function metadata(header, field) {
  const offset = header.indexOf(field, 'latin1')
  assert.ok(offset >= 4, 'Missing ' + field)
  const end = offset - 4 + header.readUInt32BE(offset - 4)
  return header.toString('utf8', offset + 20, end)
}

test('every testimony and decision matches the recorded speaker, words and animation clock', () => {
  for (const [id, request] of cast) {
    const lines = { quote: request.quote, reply: request.reply, missed: request.missed, closed: closureReply }
    if (request.fareMiss) lines.fare = request.fareMiss
    if (request.capacityMiss) lines.capacity = request.capacityMiss
    for (const [take, line] of Object.entries(lines)) {
      const stem = id.replace('/', '-') + '-' + take
      const asset = ext => readFileSync(new URL('../public/residents/' + stem + ext, import.meta.url))
      const clip = asset('.m4a')
      const header = clip.subarray(0, clip.indexOf('mdat'))
      const movie = header.indexOf('mvhd')
      assert.ok(movie > 0 && header.includes('soun'), stem)
      assert.equal(metadata(header, '©ART'), residents[id].name, stem)
      assert.equal(metadata(header, '©cmt'), line, stem)
      const duration = 1000 * header.readUInt32BE(movie + 20) / header.readUInt32BE(movie + 16)
      const { words, phones } = JSON.parse(asset('.json'))
      assert.equal(words.length, line.split(/\s+/).length, stem)
      words.forEach((ms, i) => assert.ok(Number.isInteger(ms) && ms > (words[i-1] ?? -1) && ms < duration, stem))
      let previous = 0
      for (const [phone, start, end] of phones) {
        assert.equal(start, previous, stem)
        assert.ok(phone && Number.isInteger(end) && start < end, stem)
        previous = end
      }
      assert.ok(Math.abs(previous - duration) <= 1, stem)
    }
  }
})

test('lips close on bilabials, round on W and return to rest after the last sound', () => {
  const pose = sound => mouthAt([[sound, 0, 150]], 49)
  for (const sound of ['p', 'b', 'm']) assert.equal(pose(sound)[0], 0)
  assert.ok(pose('w')[2] > pose('i')[2])
  assert.ok(pose('ɑ')[0] > pose('i')[0])
  assert.deepEqual(mouthAt([['ɑ', 0, 150]], 200), pose('sil'))
})

test('only the approved Brooklyn testimony uses film, with an identical audio fallback and timed text', () => {
  const performances = cast.filter(([id]) => residentMedia(id, 'quote').video)
  assert.deepEqual(performances.map(([id]) => id), ['brooklyn/shifts', 'brooklyn/yard'])
  for (const [id, {quote}] of performances) {
    assert.equal(residentMedia(id, 'reply').video, false)
    const { recording } = residentMedia(id, 'quote')
    const asset = ext => readFileSync(new URL('../public' + recording + ext, import.meta.url))
    const { words, end } = JSON.parse(asset('.json'))
    assert.equal(words.length, quote.split(/\s+/).length)
    assert.ok(words.every((ms,i) => ms > (words[i-1] ?? -1) && ms < end))
    for (const ext of ['.mp4', '.m4a']) {
      const clip = asset(ext)
      const header = clip.subarray(0,clip.indexOf('mdat'))
      assert.ok(header.includes('soun'))
      assert.equal(header.includes('vide'), ext === '.mp4')
      assert.equal(metadata(header,'©ART'),residents[id].name)
      assert.equal(metadata(header,'©cmt'),quote)
      const movie = header.indexOf('mvhd')
      const duration = 1000*header.readUInt32BE(movie+20)/header.readUInt32BE(movie+16)
      assert.ok(end < duration && duration-end < 1000)
    }
  }
})
