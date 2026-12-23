import * as T from 'three'
import { animateCommuter } from './commuter-motion.js'
import { jerseyMaterial, jerseyModels } from './hd-jerseys.js'
import { fanOutfits } from './riders.js'

// Preserve each traveler's identity between the stairs, queue, train and street.
// The eleven regular station outfits each map to a different character.
const roster = [
  'rosita',
  'kevin',
  'smith',
  'anna',
  'chen',
  'katherine',
  'max',
  'bob',
  'nina',
  'david',
  'anna',
  'serena',
  'max',
  'katherine',
  'bob',
  'chen',
  'smith',
  'smith',
  ...jerseyModels,
]
export { roster as commuterRoster }
const models = new Map()
const identity = new T.Matrix4()

// See scripts/pack-commuters.py. Decode positions once, keeping the other
// attributes in their packed form all the way through the vertex shader.
export function readCommuter(buffer) {
  const header = new Uint32Array(buffer, 0, 3)
  if (header[0] !== 0x3150584a) throw Error('Invalid passenger mesh')
  const { name, joints, sole } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 12, header[1])))
  let offset = 12 + header[1]
  const count = header[2]
  const take = (Type, n) => {
    const array = new Type(buffer, offset, count * n)
    offset += array.byteLength
    return array
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute(
    'position',
    new T.BufferAttribute(
      Float32Array.from(take(Int16Array, 3), (x) => x / 10000),
      3,
    ),
  )
  geometry.setAttribute('normal', new T.BufferAttribute(take(Int8Array, 3), 3, true))
  offset += offset % 2
  geometry.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, 2), 2, true))
  const skin = new T.InterleavedBuffer(take(Uint8Array, 8), 8)
  geometry.setAttribute('skinIndex', new T.InterleavedBufferAttribute(skin, 4, 0))
  geometry.setAttribute('skinWeight', new T.InterleavedBufferAttribute(skin, 4, 4, true))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(buffer, offset), 1))
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.93, 0), 1.37)
  return { geometry, name, joints, sole }
}

async function mesh(url) {
  const res = await fetch(url)
  if (!res.ok) throw Error(res.statusText)
  return readCommuter(await res.arrayBuffer())
}

async function load(name) {
  const url = '/commuters/' + name
  const [model, map] = await Promise.all([
    mesh(url + '.lod.bin'),
    new T.TextureLoader().loadAsync(url + '.webp'),
  ])
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  const street = new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: 0.4 })
  street.emissiveMap = map
  street.emissive.setRGB(0.13, 0.12, 0.11)
  const cabin = street.clone()
  cabin.emissive.setRGB(0.42, 0.37, 0.32)
  return { ...model, street, cabin, compact: model.geometry }
}

export function commuterMesh(model, cabin = false, onReady) {
  const actor = new T.SkinnedMesh(model.geometry, cabin ? model.cabin : model.street)
  actor.name = 'Commuter · ' + model.name
  actor.boundingSphere = model.geometry.boundingSphere
  actor.receiveShadow = true
  // Detached bones hold the solved skin transforms in actor space. This lets
  // the depth pass reuse the exact same pose under its own scene root.
  const bones = Object.keys(model.joints).map((name) => {
    const bone = new T.Bone()
    bone.name = name
    return bone
  })
  actor.bindMode = T.DetachedBindMode
  actor.bind(new T.Skeleton(bones), identity)
  actor.userData.pose = animateCommuter(model, bones)
  // The crowd mesh has the same joints, atlas and bind space. Changing
  // triangle count never swaps the person or restarts a step.
  actor.userData.detail = (full) => {
    if (full) model.upgrade?.(onReady)
    actor.geometry = full || !model.compact ? model.geometry : model.compact
  }
  return actor
}

// The small mesh and texture can stand on their own. Load the full mesh
// once, only for a close-up. An existing actor can adopt it on the next
// frame without replacing its skeleton, animation state or materials.
function request(name, compact, onReady) {
  let entry = models.get(name)
  if (!entry) {
    entry = { waiting: new Set() }
    models.set(name, entry)
    const notify = () => {
      for (const fn of entry.waiting) fn()
      entry.waiting.clear()
    }
    entry.upgrade = (redraw) => {
      if (redraw && !entry.finished) entry.waiting.add(redraw)
      entry.fine ??= Promise.all([entry.ready, mesh('/commuters/' + name + '.bin')])
        .then(([, fine]) => {
          if (entry.model) entry.model.geometry = fine.geometry
        })
        .catch((err) => console.warn('Keeping the compact mesh for ' + name, err))
        .finally(() => {
          entry.finished = true
          notify()
        })
      return entry.fine
    }
    entry.ready = load(name)
      .then((model) => {
        entry.model = model
        model.upgrade = entry.upgrade
      })
      .catch((err) => console.warn('Could not load passenger ' + name, err))
      .finally(() => {
        if (!entry.fine) notify()
      })
  }
  if (!compact) entry.upgrade(onReady)
  else if (onReady && !entry.model && !entry.finished) entry.waiting.add(onReady)
  return entry
}

export function preloadCommuters(compact = false) {
  if (typeof window === 'undefined') return Promise.resolve()
  return Promise.all(
    [...new Set(roster)].map((name) => {
      const entry = request(name, compact)
      return compact ? entry.ready : entry.fine
    }),
  )
}

export function commuter(outfit, onReady, cabin = false, compact = false) {
  const name = roster[outfit]
  if (!name || typeof window === 'undefined') return null
  const entry = request(name, compact, onReady)
  if (!entry.model) return null
  const actor = commuterMesh(entry.model, cabin, onReady)
  if (compact) actor.userData.detail(false)
  if (fanOutfits.includes(outfit)) {
    actor.material = jerseyMaterial(actor.material, outfit, cabin, entry.model.joints)
    actor.name = 'Jaguars fan · ' + entry.model.name
  }
  return actor
}
