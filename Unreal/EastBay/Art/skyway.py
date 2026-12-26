"""Two full-detail Jacksonville #102 coaches, facing outwards over the beam."""
import json
from pathlib import Path
import struct
import subprocess

root = Path(__file__).resolve().parents[3]
atlas = Path(__file__).resolve().parent / 'Export' / 'T_Skyway.png'
scale = 2 / 3
center = 15 * .57  # trainCars() in src/guideways.js


def bake(colors):
    # The GLB carries linear vertex colors. Its waterfront and numbered cab
    # are painted at runtime by Three.js. Reuse those exact canvas drawings
    # above the color swatches to keep the number of material slots small.
    source = root / 'src' / 'showcase-train.js'
    if atlas.exists() and atlas.stat().st_mtime >= max(
            p.stat().st_mtime for p in (source, Path(__file__), root / 'public/showcase-train.glb')):
        return
    atlas.parent.mkdir(parents=True, exist_ok=True)
    script = """
const { chromium } = require('playwright')
const fs = require('node:fs')
async function bake() {
  const browser = await chromium.launch({channel: 'chrome'})
  try {
    const page = await browser.newPage()
    const src = fs.readFileSync('src/showcase-train.js', 'utf8')
    const drawing = src.slice(src.indexOf('function canvas('), src.indexOf('export function cabDecals'))
    await page.addScriptTag({content: 'const T = {CanvasTexture: class {constructor(c){this.image=c}}};' +
                                      drawing.replaceAll('export function', 'function')})
    const data = await page.evaluate(colors => {
      const c = document.createElement('canvas')
      c.width = 2048
      c.height = 1024
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#09131d'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(waterfront().image, 0, 0)
      ctx.drawImage(cabTexture(102).image, 0, 640)
      colors.forEach((hex, i) => {
        ctx.fillStyle = hex
        ctx.fillRect(640 + 96*(i%14), 512 + 96*Math.floor(i/14), 96, 96)
      })
      return c.toDataURL().split(',')[1]
    }, JSON.parse(process.argv[2]))
    fs.writeFileSync(process.argv[1], Buffer.from(data, 'base64'))
  } finally { await browser.close() }
}
bake().catch(e => { console.error(e); process.exitCode = 1 })
"""
    subprocess.run(['node', '-e', script, str(atlas), json.dumps(colors)], cwd=root, check=True)


def coach():
    # This uncompressed asset uses tightly packed accessors in a single
    # GLB buffer. All nodes are already in coach coordinates.
    raw = (root / 'public/showcase-train.glb').read_bytes()
    end = 20 + struct.unpack_from('<I', raw, 12)[0]
    gltf = json.loads(raw[20:end])

    def read(index):
        a = gltf['accessors'][index]
        v = gltf['bufferViews'][a['bufferView']]
        fmt = '<' + {'VEC3': '3', 'VEC4': '4', 'SCALAR': ''}[a['type']]
        fmt += {5126: 'f', 5123: 'H', 5125: 'I'}[a['componentType']]
        start = end + 8 + v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return list(struct.iter_unpack(fmt, raw[start:start + a['count']*struct.calcsize(fmt)]))

    def srgb(v):
        v /= 65535
        return round(255 * (v*12.92 if v < .0031308 else 1.055*v**(1/2.4)-.055))

    colors = {}
    faces = []
    for mesh in gltf['meshes']:
        name = mesh['name']
        prim = mesh['primitives'][0]
        attr = prim['attributes']
        points, normals, paint = (read(attr[k]) for k in ('POSITION', 'NORMAL', 'COLOR_0'))
        indices = iter(i for i, in read(prim['indices']))
        for i, j, k in zip(indices, indices, indices):
            pts = [points[i], points[j], points[k]]
            smooth = normals[i] != normals[j] or normals[j] != normals[k]
            rgb = '#%02x%02x%02x' % tuple(map(srgb, paint[i][:3]))
            part = name
            if name.startswith('Panel'):
                part = 'Wrap' if rgb == '#ffffff' else 'Trim'
            elif name.startswith('Pane'):
                part = 'Windows'
            uv = None
            if part == 'Wrap':
                uv = []
                for x, y, z in pts:
                    if name.startswith('Panel-1') and y > 3.66:
                        # Unmirror the "STAND CLEAR" text on the opposite side.
                        x = 2 * ((4.79 if x > 0 else -4.79) + int(name[7:])*.5) - x
                    uv.append((.5 + x*125/2048, .5 + y*112/1024))
            elif part not in ('Windows', 'Shield', 'Lamps'):
                slot = colors.setdefault(rgb, len(colors))
                # A small triangle inside a uniform swatch gives the FBX
                # importer a valid tangent basis even on untextured parts.
                uv = [((688 + 96*(slot%14) + u)/2048, 1 - (560 + 96*(slot//14) + v)/1024)
                      for u, v in [(-3, 3), (3, 3), (-3, -3)]]
            elif part == 'Lamps' and rgb == '#f7b325':
                part = 'Amber'
            faces.append((part, pts, smooth, uv))
    bake(list(colors))
    return faces


def build(b):
    b.group('SM_Skyway')
    mats = {name: b.mat('Skyway_' + name, 0xFFFFFF, rough=rough, metal=metal, texture=atlas.name)
            for name, rough, metal in [('Satin', .36, .65), ('Cabin', .68, .05),
                                       ('Trim', .51, .12), ('Wrap', .225, .39)]}
    mats['Enamel'] = mats['Wrap']
    mats['Lamps'] = b.mat('Skyway_Lamps', 0xFFF5D4, glow=1.15)
    mats['Amber'] = b.mat('Skyway_Amber', 0xF7B325, glow=.8)
    mats['Windows'] = b.mat('Skyway_Windows', 0x294361, rough=.105, metal=.42, glass=True)
    mats['Shield'] = b.mat('Skyway_Shield', 0x284563, rough=.081, metal=.22, glass=True)
    faces = coach()
    for side in (1, -1):
        def point(x, y, z):
            return (side*(x+center)*scale, -side*z*scale, y*scale)
        for part, pts, smooth, uv in faces:
            b.face(mats[part], [point(*p) for p in pts], smooth, uv)
        # The cab number follows the windshield rake. Crop JTA to its red
        # rectangle so both opaque decals can share the livery material.
        for x, y, width, h, tilt, left, right, top, bottom in [
            (7.562, 3.7, 1.7, .346, .463, 0, 512, 640, 759),
            (8.319, 1.635, .344, .319, 0, 84, 428, 783, 894),
        ]:
            corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            pts = [point(x-d*h*.5*tilt, y+d*h*.5, -s*width*.5) for s, d in corners]
            uv = [((left if s < 0 else right)/2048, 1-(bottom if d < 0 else top)/1024)
                  for s, d in corners]
            b.face(mats['Wrap'], pts, False, uv)
