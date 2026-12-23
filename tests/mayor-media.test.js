import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import performances from '../scripts/voice/performances.json' with { type: 'json' }
import timings from '../src/briefing-times.json' with { type: 'json' }
import { briefings } from '../src/mayor.js'

test('every scripted word has a cue in speaking order', () => {
  assert.deepEqual(Object.keys(timings).sort(), Object.keys(briefings).sort())
  for (const [id, starts] of Object.entries(timings)) {
    assert.equal(starts.length, briefings[id].split(/\s+/).length, id)
    for (const [i, ms] of starts.entries()) {
      assert.ok(Number.isInteger(ms) && ms > (starts[i - 1] ?? -1), id + ' word ' + (i + 1))
    }
  }
})

test('each approved take has a matching quote, source file and opening frame', () => {
  for (const [id, { file, text }] of Object.entries(performances)) {
    assert.ok(Object.hasOwn(briefings, id), id + ' is missing from the game')
    assert.equal(text, briefings[id], id + ' needs a new performance')
    assert.ok(statSync(new URL('../previews/voice/' + file, import.meta.url)).isFile(), file)
    const poster = readFileSync(new URL(`../public/mayor/${id}.webp`, import.meta.url))
    assert.equal(poster.toString('ascii', 0, 4), 'RIFF', id)
    assert.equal(poster.toString('ascii', 8, 12), 'WEBP', id)
    assert.equal(poster.readUInt32LE(4) + 8, poster.length, id + ' has an incomplete opening frame')
  }
})

// The encoder embeds the original text alongside the performance. Catch
// missing variants and copy edits that would leave an old line playing.
test('each mayor quote ships with matching narrated and audio-only media', () => {
  for (const [id, transcript] of Object.entries(briefings)) {
    for (const ext of ['mp4', 'm4a']) {
      const name = id + '.' + ext
      const clip = readFileSync(new URL('../public/mayor/' + name, import.meta.url))
      const header = clip.subarray(0, clip.indexOf('mdat'))
      // Read the movie timescale and duration in either version of mvhd.
      const movie = header.indexOf('mvhd')
      assert.ok(movie > 0, name + ' has no movie header')
      const long = header[movie + 4] === 1
      const scale = header.readUInt32BE(movie + (long ? 24 : 16))
      const duration = long ? Number(header.readBigUInt64BE(movie + 28)) : header.readUInt32BE(movie + 20)
      assert.ok(timings[id].at(-1) * scale < duration * 1000, name + ' ends before its last word')
      // Read the entire UTF-8 comment, including any text beyond a shortened quote.
      const comment = header.indexOf('©cmt', 'latin1')
      assert.ok(comment >= 4, name + ' has no embedded transcript')
      const end = comment - 4 + header.readUInt32BE(comment - 4)
      assert.equal(header.toString('utf8', comment + 20, end), transcript, name + ' needs a new recording')
      assert.ok(header.includes('soun'), name + ' is missing its soundtrack')
      assert.equal(header.includes('vide'), ext === 'mp4', name + ' has unexpected video tracks')
    }
  }
})
