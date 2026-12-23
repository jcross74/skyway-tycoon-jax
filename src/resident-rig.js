// The illustrations supply the surface color. The skull, eyelids and lower
// jaw use the measured depth and proportions of each resident's own face.
import {
  BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, OrthographicCamera, Scene, SRGBColorSpace,
  Texture, Vector3, WebGLRenderer,
} from 'three'
import triangles from './resident-triangles.json' with { type: 'json' }

const oval = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,
  152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
const eyes = [
  [[33,246,161,160,159,158,157,173,133], [33,7,163,144,145,153,154,155,133]],
  [[362,398,384,385,386,387,388,466,263], [362,382,381,380,374,373,390,249,263]],
]
const upper = [78,191,80,81,82,13,312,311,310,415,308]
const lower = [78,95,88,178,87,14,317,402,318,324,308]
const upperLip = new Set([...upper,183,42,41,38,12,268,271,272,407,184,74,73,72,11,302,303,304,408,
  185,40,39,37,0,267,269,270,409])
const lowerLip = new Set([...lower,96,89,179,86,15,316,403,319,325,77,90,180,85,16,315,404,320,307,
  146,91,181,84,17,314,405,321,375])
const brows = new Set([46,53,52,65,55,70,63,105,66,107,276,283,282,295,285,300,293,334,296,336])

function strip(indices, top, base) {
  for (let i=1; i<top.length; i++) {
    indices.push(top[i-1], base[i-1], top[i], top[i], base[i-1], base[i])
  }
}
function geometry(size, indices) {
  const g = new BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(size * 3), 3))
  return g
}

// A recessed mouth between the lip seams. The upper teeth stay with the
// skull while the lower lip and tongue descend with the jaw.
function oralSurface() {
  const n = upper.length, indices = []
  const rows = Array.from({length:6}, (_, y) => upper.map((_, x) => y*n+x))
  for (let y=1; y<rows.length; y++) strip(indices, rows[y-1], rows[y])
  const g = geometry(n*rows.length, indices)
  const colors = []
  for (const color of [0x71342c,0xf3d5b6,0x491e19,0x39181b,0x993f39,0x592125]) {
    for (let i=0; i<n; i++) {
      const edge = Math.abs(i-5)/5
      colors.push(...new Color(color).multiplyScalar(1-.95*edge**3).toArray())
    }
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const p = g.attributes.position
  const tmp = new Vector3()
  const mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors:true, side:DoubleSide }))
  function pose(face, width, teeth) {
    for (let i=0; i<n; i++) {
      const a = face[upper[i]], b = face[lower[i]]
      const h = a.distanceTo(b)
      const tooth = Math.min(.68, width*.078/Math.max(1,h)) * teeth
      const depth = [0, tooth, tooth+.05, .73, .89, 1]
      for (let j=0; j<rows.length; j++) {
        tmp.lerpVectors(a,b,depth[j])
        tmp.z -= Math.sin(depth[j]*Math.PI)*width*.024
        p.setXYZ(rows[j][i], tmp.x, tmp.y, tmp.z)
      }
    }
    p.needsUpdate = true
  }
  return { mesh, pose }
}

// A hearing only has one speaker at a time. Reuse a single small context
// between lines and release the per-portrait textures and meshes on close.
let renderer
const camera = new OrthographicCamera(0,720,960,0,1,2000)
camera.position.z = 1000
function surface() {
  if (renderer) return renderer
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha:true, antialias:true })
  if (!context) return null
  renderer = new WebGLRenderer({ canvas, context, alpha:true })
  renderer.setSize(288,384,false)
  renderer.setClearColor(0x000000,0)
  canvas.setAttribute('aria-hidden','true')
  return renderer
}

export function residentRig(image, landmarks) {
  const view = surface()
  if (!view) return
  const scene = new Scene()
  const base = Array.from({length:468}, (_,i)=>new Vector3(
    landmarks[i*3]/10, 960-landmarks[i*3+1]/10, landmarks[i*3+2]/10))
  const center = base[234].clone().lerp(base[454],.5)
  const hinge = center.clone().lerp(base[152],.14)
  const across = base[263].clone().sub(base[33]).normalize()
  const down = base[152].clone().sub(base[10]).normalize()
  const forward = new Vector3().crossVectors(down,across).normalize()
  const mouth = base[13].clone().lerp(base[14],.5)
  const width = base[61].distanceTo(base[291])
  const indices = triangles.slice()
  for (const [top,bottom] of eyes) strip(indices,top,bottom)
  // Feather the movement into the surrounding hair and collar. The printed
  // skyline beneath the canvas remains fixed.
  const rim = oval.map(i => base.push(base[i].clone().lerp(center,-.36))-1)
  strip(indices, [...oval,oval[0]], [...rim,rim[0]])
  const g = geometry(base.length,indices)
  g.setAttribute('uv',new Float32BufferAttribute(base.flatMap(v=>[v.x/720,v.y/960]),2))
  const texture = new Texture(image)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  const skin = new Mesh(g,new MeshBasicMaterial({map:texture,side:DoubleSide}))
  const cavity = oralSurface()
  scene.add(skin,cavity.mesh)
  const pos = g.attributes.position
  const points = base.map(v=>v.clone())
  const relative = base.map(v=>v.clone().sub(mouth))
  const weights = relative.map((v,i)=>{
    const y = v.dot(down)/width, x = v.dot(across)/width
    const centerWeight = Math.max(0,1-(x/.57)**2)
    return {
      jaw: upperLip.has(i) ? 0 : lowerLip.has(i) ? centerWeight :
        Math.min(1, Math.max(0,(y+.035)*3.8)) * Math.max(.35,1-x*x*.53),
      purse: Math.exp(-6*(x*x*.45+y*y)),
      x, centerWeight,
    }
  })
  const rotate = new Euler()
  const target = new Vector3()
  function draw({gap, round, teeth, spread, blink, lift, turn, nod, tilt}) {
    const opening = Math.max(0,gap-.65)/10
    rotate.set(nod,turn,tilt)
    for(let i=0; i<468; i++) {
      const p = points[i].copy(base[i])
      const {jaw, purse, x, centerWeight} = weights[i]
      if (jaw) p.sub(hinge).applyAxisAngle(across, .154*opening*jaw).add(hinge)
      if (brows.has(i)) p.addScaledVector(down,width*(blink*.012-lift*.024))
      if (purse>.01) {
        p.addScaledVector(across, x*width*purse*spread)
        p.addScaledVector(forward, width*purse*.06*round)
        if(upperLip.has(i)) p.addScaledVector(down,-width*centerWeight*(.039*opening+.024*teeth))
      }
    }
    if (blink>0) for (const [top,bottom] of eyes) {
      for(let i=1;i<top.length-1;i++){
        const a=points[top[i]], b=points[bottom[i]]
        target.lerpVectors(a,b,.76)
        a.lerp(target,blink)
        b.lerp(target,blink)
      }
    }
    for (let i=0;i<468;i++) points[i].sub(center).applyEuler(rotate).add(center)
    for (let i=0;i<points.length;i++) points[i].toArray(pos.array,3*i)
    pos.needsUpdate = true
    cavity.pose(points,width,teeth)
    view.render(scene,camera)
    if (!view.domElement.isConnected) image.after(view.domElement)
  }
  function dispose() {
    view.domElement.remove()
    texture.dispose()
    for(const m of scene.children) {
      m.geometry.dispose()
      m.material.dispose()
    }
  }
  return { draw, dispose, rest: () => view.domElement.remove() }
}
