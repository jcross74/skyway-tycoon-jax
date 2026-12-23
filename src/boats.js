import { CatmullRomCurve3, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const hulls = new Map()
const material = new MeshLambertMaterial({ vertexColors: true })

export async function loadBoats() {
  const { scene } = await new GLTFLoader().loadAsync('/boats.glb')
  for (const key of ['sail', 'ferry', 'taxi']) {
    const { geometry } = scene.getObjectByName(key)
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.computeBoundingSphere()
    hulls.set(key, g)
  }
}

// Closed waterways between the bridges, kept separate from the Skyway simulation.
export function addBoats(w) {
  const makeChannel = (points) =>
    new CatmullRomCurve3(
      points.map(([x, z]) => new Vector3(x, 0, z)),
      true,
    )
  const riverside = makeChannel([
    [-1650, 2040],
    [-1020, 1460],
    [-850, 1720],
    [-1430, 2710],
    [-2210, 3060],
    [-2210, 2610],
  ])
  const brooklyn = makeChannel([
    [-1050, 815],
    [-850, 545],
    [-643, 443],
    [-565, 682],
    [-754, 943],
    [-1015, 900],
  ])
  const downtown = makeChannel([
    [-205, 258],
    [-43, 169],
    [26, 253],
    [-46, 397],
    [-170, 404],
  ])
  const east = makeChannel([
    [303, 340],
    [488, 306],
    [973, 442],
    [1366, 656],
    [1567, 855],
    [1322, 806],
    [834, 622],
    [499, 482],
  ])
  const stadium = makeChannel([
    [1750, 883],
    [2191, 833],
    [2933, 1133],
    [2876, 1315],
    [2240, 1240],
    [1834, 1060],
  ])
  const boats = (w.boats = [])
  const sizes = { sail: [21, 6], ferry: [32, 11], taxi: [24, 8] }
  function launch(kind, channel, start, speed) {
    const boat = new Group()
    boat.name = kind
    const hull = new Mesh(hulls.get(kind), material)
    hull.receiveShadow = true
    boat.add(hull)
    w.scene?.add(boat)
    const [length, width] = sizes[kind]
    boats.push({ boat, kind, length, width, channel, start, rate: speed / channel.getLength(), speed })
  }
  launch('ferry', east, 0.16, 6)
  launch('sail', east, 0.66, 4)
  launch('taxi', downtown, 0.18, 5.5)
  launch('ferry', brooklyn, 0.04, 5.2)
  launch('sail', brooklyn, 0.54, 3.6)
  launch('taxi', stadium, 0.15, 6.8)
  launch('sail', riverside, 0.06, 4.8)
  launch('ferry', riverside, 0.56, 4.8)

  if (w.renderer) w.loadHDBoats = async () => {
    try {
      const { riverFleet } = await import('./hd-boats.js')
      w.updateHDBoats = await riverFleet(w)
    } catch (error) {
      console.warn('Keeping the standard river fleet.', error)
    }
  }

  const direction = new Vector3()
  w.moveBoats = (seconds) => {
    for (const vessel of boats) {
      const { boat, channel, start, rate } = vessel
      const t = (vessel.t = (start + seconds * rate) % 1)
      channel.getPointAt(t, boat.position)
      channel.getTangentAt(t, direction)
      boat.rotation.y = Math.atan2(-direction.z, direction.x)
      const phase = seconds * 1.52 + 7 * start
      boat.position.y = 0.14 + Math.sin(phase) * 0.13
      boat.children[0].rotation.x = 0.012 * Math.sin(0.8 * phase)
      boat.children[0].rotation.z = 0.009 * Math.cos(phase)
    }
  }
  w.moveBoats(0)
}
