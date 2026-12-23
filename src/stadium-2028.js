import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
} from 'three'
import { everBank } from './locations.js'
import { seatRing } from './stadium-seats.js'

// HOK, March 2026. The sideline skirt rolls up over each goal line.
// The playing field sits beneath the lighter centre membrane.
// https://www.hok.com/news/2026-03/construction-advances-on-hok-designed-jacksonville-jaguars-stadium-of-the-future/
// https://static.clubs.nfl.com/image/upload/jaguars/gkzlidtkbadnehl8rwgj
const count = 144
const smooth = (t) => t * t * (3 - 2 * t)
const clamp = (t) => Math.min(1, Math.max(0, t))
const pi = Math.PI
function section(i) {
  const a = (2 * pi * i) / count,
    c = Math.cos(a),
    s = Math.sin(a)
  const k = (Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7) ** (-1 / 2.7)
  const u = c * k,
    v = s * k
  // Tighter southwest return leaves space for the station and Gate 1.
  const taper = smooth(clamp(v / 0.48)) * smooth(clamp(-u * 2))
  const width = 137 - 21 * taper
  const low = 16.4 + 42 * Math.abs(v) ** 2.8
  return { u, v, width, low }
}

function profile(i, t) {
  const { u, v, width, low } = section(i)
  // Rounded shoulder flowing into the near-horizontal crown. A thin rolled
  // hem at the lower edge keeps the skin visible from the entry plaza.
  const a = t * (pi / 2 + 0.47) - 0.47
  const bulge = 1 - Math.cos(a)
  const rise = (Math.sin(a) + Math.sin(0.47)) / (1 + Math.sin(0.47))
  return [u * (width - bulge * (width - 99)), low + (68 - low) * rise, v * (151 - 21 * bulge)]
}

function panelGeometry(point, rows, at) {
  const positions = [],
    indices = [],
    uv = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < count; i++) {
      const p = at(i, j / rows)
      positions.push(...point(...p))
      uv.push(i / count, j / rows)
      if (j === rows) continue
      const a = j * count + i,
        b = j * count + ((i + 1) % count)
      indices.push(a, a + count, b, b, a + count, b + count)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// One reflection lookup per pixel. The panorama is already loaded for
// downtown glazing. A separate centre material admits views of the bowl.
function surface(data, roof) {
  return new ShaderMaterial({
    side: DoubleSide,
    transparent: roof,
    depthWrite: !roof,
    forceSinglePass: true,
    uniforms: { sky: { value: data.cityReflection }, night: data.windowLight },
    defines: roof ? { CROWN: 1 } : {},
    vertexShader: `
      varying vec3 wn, eye, wp;
      varying vec2 st;
      void main(){
        wn=normal;
        wp=position;
        eye=isOrthographic ? vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]) : cameraPosition-position;
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D sky;
      uniform float night;
      varying vec3 wn,eye,wp;
      varying vec2 st;
      float seam(float p,float radius){
        float w=max(.00001,fwidth(p));
        return (1.-smoothstep(radius-w*.5,radius+w*.5,abs(fract(p+.5)-.5)))*clamp(1.-w*.9,0.,1.);
      }
      void main(){
        vec3 E=normalize(eye);
        vec3 N=normalize(wn);
        vec3 R=reflect(-E,N);
        vec2 uv=vec2(atan(R.z,R.x)/6.2831853+.5,.5+asin(clamp(R.y,-1.,1.))/3.14159265);
        vec3 pano=texture2D(sky,uv).rgb;
        float edge=pow(1.-abs(dot(N,E)),3.);
        float h=R.y+.025;
        float band=exp(-abs(h)*4.1);
        vec3 silver=mix(vec3(.025,.048,.084),vec3(.62,.78,.9),smoothstep(-.47,.08,h));
        silver=mix(silver,vec3(.066,.21,.44),smoothstep(.03,.78,h));
        vec3 col=mix(silver,pano*.9,.39)+.11*band+.08*edge;
        col=mix(col,vec3(.025,.053,.117)+vec3(.025,.095,.16)*band+.14*pano,night);
        float opacity=1.;
        #ifdef CROWN
          vec2 q=mat2(.96377,-.26673,.26673,.96377)*(wp.xz-vec2(2184.528,117.554));
          float grid=max(seam(q.x/5.,.011),seam(q.y/5.,.011));
          float cable=max(seam(q.x/20.,.006),seam(q.y/25.,.005));
          float hoop=seam(st.y*3.,.004);
          col=mix(col,vec3(.27,.50,.70),.32)+night*vec3(.05,.15,.22);
          col=mix(col,vec3(.8,.91,.97),.45*grid+.52*cable+.24*hoop);
          opacity=clamp(.48+edge*.42+.24*grid+.32*cable+night*.08,.35,.95);
        #else
          vec2 q=mat2(.96377,-.26673,.26673,.96377)*(wp.xz-vec2(2184.528,117.554));
          float angle=atan(q.y/151.,q.x/137.)*22.918312;
          float weld=seam(angle,.014);
          col*=1.-.19*weld-.08*seam(st.y*7.,.009);
          col+=.007*sin(angle*6.2831853);
          float rim=max(seam(st.y,.009),seam(st.y-.777,.004));
          col+=rim*mix(vec3(.46,.52,.55),vec3(.06,.9,1.),night);
          col+=night*vec3(.01,.23,.43)*exp(-st.y*15.);
        #endif
        gl_FragColor=vec4(col,opacity);
        #include <colorspace_fragment>
      }`,
  })
}

// The three public levels remain visible below the raised ends. Use a
// single emissive band mesh so the lights turn off with the renovation.
function endZoneGalleries({ point, wall, beam, scene }) {
  const line = (height, depth) =>
    seatRing(51 + Math.min(height, 18) * 0.18 + depth).map(([x, z]) => point(x, height, z))
  const lights = []
  for (const bottom of [0, 8, 15]) {
    const top = bottom === 0 ? 7.2 : bottom + 6.8
    const base = line(bottom, 0.52),
      head = line(top, 0.52)
    wall(base, head, 0x285671)
    const lo = line(top, 0.78),
      hi = line(top + 0.83, 0.78)
    wall(lo, hi, 0xe5ebea)
    const c = line(top - 0.37, 0.84),
      d = line(top - 0.04, 0.84)
    for (let i = 0; i < base.length; i++) {
      const j = (i + 1) % base.length
      if (Math.abs(base[i][2] - 117) < 68) continue
      lights.push(...c[i], ...d[i], ...d[j], ...c[i], ...d[j], ...c[j])
      for (let k = 0; k < 3; k++) {
        const mid = (ring) => ring[i].map((v, axis) => v + ((ring[j][axis] - v) * k) / 3)
        beam(mid(base), mid(head), 0.34, 0.35, 0x9eaeb3)
      }
    }
  }
  const data = scene.userData
  if (!data.windowLight) return
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(lights, 3))
  const trim = new Mesh(
    geometry,
    new MeshBasicMaterial({ color: 0xffdb94, transparent: true, depthWrite: false, side: DoubleSide }),
  )
  trim.name = 'EverBank • concourse lighting'
  trim.onBeforeRender = () => {
    trim.material.opacity = data.windowLight.value
  }
  scene.add(trim)
}

export function futureRoof(kit) {
  const { point, beam, block, scene, both } = kit
  endZoneGalleries(kit)
  const white = 0xe5ebeb,
    slate = 0x52707e,
    ink = 0x132d39
  // Give the surveyed frame and the shader skin the same outline. The
  // continuous edge also provides the footprint baker with a closed ring.
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count
    for (const t of [0, 0.23, 1]) beam(profile(i, t), profile(next, t), 0.4, 0.46, t === 0 ? white : slate)
    if (i % 4) continue
    const socket = (i, y) => {
      const { u, v, width } = section(i)
      return [u * (width - 8), y, v * 136]
    }
    const anchor = profile(i, 0)
    const left = socket(i - 2, 9.14),
      right = socket(i + 2, 9.14)
    // Leave the end-zone signage and both display faces uninterrupted.
    if (Math.abs(anchor[0]) > 57) {
      beam(left, anchor, 0.79, 0.86, white)
      beam(right, anchor, 0.79, 0.86, white)
      beam(left, [left[0], 0, left[2]], 1.1, 1.15, slate)
      beam(left, profile(i + 4, 0), 0.26, 0.25, white)
    }
    beam(anchor, profile(i, 1), 0.41, 0.43, slate)
  }
  const original = scene.userData.signPanels?.find((p) => p.name === 'EverBank Stadium')
  for (const end of both) {
    // Set the new club inside the bowl. The old press boxes and light
    // towers project through the rolled edge on the southwest return.
    block(6, 104, 25, 49, slate, { x: end * 106, bevel: 2 })
    for (const y of [27, 33, 39, 45]) block(6.4, 105, y, y + 4.2, 0x285671, { x: end * 106, bevel: 2 })
    block(112, 5.4, 50.9, 57.2, ink, { z: end * 112 })
    block(88, 2.1, 49.8, 58.25, ink, { z: end * 143 })
    for (const x of [-41, -21, 0, 21, 41]) {
      beam([x, 52, end * 112], [x, 52, end * 143], 0.98, 0.88, slate)
      beam([x, 46, end * 115], [x, 52, end * 143], 0.39, 0.49, white)
    }
    if (original) {
      const sign = original.clone()
      // Share the club logo's lit material. A permanent halo in the
      // city's light atlas would float in midair in open-air mode.
      sign.name = 'EverBank • canopy fascia'
      sign.scale.setScalar(1.16)
      sign.position.set(...point(0, 53.95, end * 144.18))
      sign.rotation.set(0, (end === 1 ? 0 : pi) - everBank.angle, 0)
      scene.add(sign)
    }
    for (const x of [-55, 55]) {
      beam([x, 26, end * 112], [x, 59, end * 112], 1.85, 1.8, white)
      beam([x, 57, end * 112], [x, 59, end * 148], 0.62, 0.73, white)
    }
  }
  const data = scene.userData
  if (!data.cityReflection) return
  const skin = new Mesh(panelGeometry(point, 24, profile), surface(data, false))
  skin.name = 'EverBank • reflective canopy'
  const roof = new Mesh(
    panelGeometry(point, 12, (i, t) => {
      const [x, y, z] = profile(i, 1)
      return [x * (1 - t), y + 10 * t * (2 - t), z * (1 - t)]
    }),
    surface(data, true),
  )
  roof.name = 'EverBank • translucent field cover'
  scene.add(skin, roof)
}
