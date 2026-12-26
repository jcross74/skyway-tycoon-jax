import { CanvasTexture, MeshLambertMaterial, SRGBColorSpace } from 'three'
import { glazing, streetsideLight } from './hd-glazing.js'

// Only use the generic names outside the reserved Bay Street frontage.
export const shops = [
  ['St. Johns Coffee', 0x193c34, 0x215749, 0],
  ['DUVAL BOOKS', 0x1a3343, 0x913e2d, 1],
  ['CITRUS  BAKERY', 0x8e3827, 0xb6492b, 2],
  ['Palmetto Florist', 0x15423f, 0x314f3e, 3],
  ['RIVER  &  RAIL', 0x192b31, 0x154050, 4],
  ['904   RECORDS', 0x893929, 0x9b3725, 5],
  ['Southbank Studio', 0x433633, 0x805f43, 6],
  ['BLUE HERON', 0x1a4153, 0x296087, 7],
  ['MAGNOLIA', 0x443234, 0x6e2434, 3],
  ['Riverside Press', 0x1d3537, 0x245553, 1],
  ['LOW  TIDE', 0x26535a, 0x267770, 0],
]
export const cinco = shops.length, lofts = cinco + 1, civic = lofts + 1
const addresses = [
  ['CINCO DE MAYO', 0x833c23, 0x993724, 0],
  ['CHURCHWELL  LOFTS', 0x252e2a, 0x283a37, 8],
  ['501 EAST BAY STREET', 0x473e36],
]
export const tenants = [...shops, ...addresses]

// A shared atlas. Top half is signwriting, bottom half the views into
// individual shops. Leave margins for mipmaps and view-dependent parallax.
function shopAtlas(compact) {
  const paper = document.createElement('canvas')
  paper.width = paper.height = compact ? 1024 : 2048
  const c = paper.getContext('2d')
  if (compact) c.scale(.5, .5)
  function rect(x, y, w, h, tint) {
    c.fillStyle = tint
    c.fillRect(x, y, w, h)
  }
  function disk(x, y, radius, tint) {
    c.fillStyle = tint
    c.beginPath()
    c.arc(x, y, radius, 0, 2 * Math.PI)
    c.fill()
  }
  const signs = [...tenants, ['THE PLAZA', 0xeee0bc], ['THE PLAZA   ·   400 EAST BAY STREET', 0x492b22]]
  signs.forEach(([text, base], i) => {
    c.save()
    c.translate((i % 2) * 1024, (i >> 1) * 128)
    rect(0, 0, 1024, 128, '#' + base.toString(16))
    if (i === 14) {
      // The marina's monument sign has a different aspect than the awning.
      c.scale(2, 1)
      c.textAlign = 'center'
      c.fillStyle = '#293030'
      c.font = 'bold 15px Georgia, serif'
      c.fillText('400 EAST BAY STREET', 256, 28)
      c.font = 'bold 44px Georgia, serif'
      c.fillText(text, 256, 76)
      c.font = 'bold 17px Georgia, serif'
      c.fillText('CONDOMINIUM AT BERKMAN PLAZA & MARINA', 256, 105)
      rect(48, 21, 94, 2, '#b98c50')
      rect(370, 21, 94, 2, '#b98c50')
      c.restore()
      return
    }
    const script = text !== text.toUpperCase()
    c.font = script
      ? 'italic bold 85px Georgia, serif'
      : i % 3
        ? 'bold 72px Georgia, serif'
        : '800 76px "Outfit Variable", Arial, sans-serif'
    c.letterSpacing = script ? '2px' : '12px'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const w = Math.min(762, c.measureText(text).width)
    c.fillStyle = '#100f10'
    c.fillText(text, 515, 70, w)
    c.fillStyle = '#ffebbf'
    c.fillText(text, 512, 66, w)
    for (const s of [-1, 1]) {
      c.save()
      c.translate(512 + s * (w / 2 + 45), 64)
      c.scale(s, 1)
      const end = 435 - w / 2
      rect(18, -1.5, end, 3, '#d9b169')
      rect(26, 6, end - 8, 1, '#d9b169')
      c.rotate(Math.PI / 4)
      rect(-8, -8, 16, 16, '#e9bb70')
      c.restore()
    }
    c.restore()
  })
  for (let i = 0; i < 8; i++) {
    let seed = 7919 + i
    const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    c.save()
    c.translate((i % 4) * 512, 1024 + (i >> 2) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    rect(0, 0, 512, 512, '#291e17')
    rect(40, 76, 432, 360, i % 2 ? '#705138' : '#694325')
    // Slatted ceiling and a rear wall lined with shelves.
    for (let y = 0; y <= 98; y += 11) rect(0, y, 512, 4, '#121417')
    const stock = ['#b06135', '#e8c180', '#87684a', '#b48043', '#536154', '#cf9e6c', '#703822']
    for (let shelf = 0; shelf < 4; shelf++) {
      const y = 174 + 55 * shelf
      rect(43, y - 49, 426, 49, '#241812')
      for (let x = 45; x < 458; x += 7 + random() * 6) {
        const height = 16 + random() * 27
        const color = stock[Math.floor(random() * stock.length)]
        rect(x, y - height, 4 + random() * 5, height, color)
        if (i === 1 || i === 6) rect(x, y - height + 7, 5, 2, '#edbe85')
        else rect(x + 1, y - height - 5, 3, 6, color)
      }
      rect(44, y, 424, 4, '#bf8b56')
    }
    for (let x = 41; x < 480; x += 84) rect(x, 118, 8, 227, '#422816')
    if (i % 2 === 0) {
      rect(156, 127, 200, 110, '#b68952')
      rect(160, 131, 192, 102, '#292c24')
      for (let y = 146; y < 225; y += 12) {
        rect(175, y, 42 + random() * 65, 2, '#f0d7ae')
        rect(317, y, 17, 2, '#f0d7ae')
      }
    }
    rect(0, 323, 512, 189, '#4d2f24')
    for (let x = 0; x < 512; x += 13) rect(x, 323, 4, 189, '#291b12')
    rect(0, 312, 512, 13, '#e6b679')
    for (const x of [82, 411]) {
      rect(x - 19, 274, 38, 38, '#a05e38')
      for (let leaf = 0; leaf < 19; leaf++) {
        c.save()
        c.translate(x, 277)
        c.rotate((random() - 0.5) * 2.5)
        c.fillStyle = leaf % 3 ? '#426038' : '#7a873a'
        c.beginPath()
        c.ellipse(0, -28, 7, 14 + 32 * random(), 0, 0, 2 * Math.PI)
        c.fill()
        c.restore()
      }
    }
    // Pools of tungsten light behind the reflective front pane.
    for (const x of [117, 256, 395]) {
      const y = 96 + random() * 52
      const bloom = c.createRadialGradient(x, y, 6, x, y, 99)
      bloom.addColorStop(0, '#ffcc80cc')
      bloom.addColorStop(1, '#ffab3b00')
      rect(x - 99, y - 99, 198, 198, bloom)
      rect(x - 1.5, 0, 3, y, '#171413')
      disk(x, y, 13, '#fff2bf')
      disk(x, y - 10, 20, '#59341a')
      rect(x - 21, y - 7, 42, 5, '#ffcf78')
    }
    c.restore()
  }
  const atlas = new CanvasTexture(paper)
  atlas.colorSpace = SRGBColorSpace
  atlas.anisotropy = compact ? 1 : 4
  return atlas
}

export const sign = 1,
  pane = 2,
  canvas = 3,
  valance = 4,
  brick = 5,
  stone = 6,
  lamp = 7,
  metal = 8

// One opaque draw per district, including the glass. Only the windows
// sample the city reflection. Their interiors shift behind the frames.
export function shopMaterial(scene, compact = false) {
  const atlas = shopAtlas(compact)
  const material = new MeshLambertMaterial({ vertexColors: true })
  if (compact) material.defines = { COMPACT_SHOPS: '' }
  material.customProgramCacheKey = () => compact ? 'Compact shop windows' : 'HD shop windows'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.shopAtlas = { value: atlas }
    shader.uniforms.shopNight = scene.userData.windowLight
    shader.uniforms.shopSky = { value: scene.userData.cityReflection }
    shader.uniforms.facadeSun = streetsideLight(scene)
    shader.vertexShader =
      'attribute vec4 shop; varying vec4 vShop;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShop=shop;')
    shader.fragmentShader =
      'uniform sampler2D shopAtlas,shopSky; uniform float shopNight; varying vec4 vShop;\n' +
      shader.fragmentShader
        .replace('void main() {', glazing + '\nvoid main() {')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + surfaces)
  }
  return material
}
const surfaces = /* glsl */ `

  vec2 shopUV=vShop.xy;
  float kind=floor(vShop.z+.5), idx=floor(vShop.w+.5);
  if(kind==1.) {
    vec2 t=vec2(mod(idx,2.),15.-floor(idx*.5))+mix(vec2(.013,.025),vec2(.987,.975),shopUV);
    vec3 ink=texture2D(shopAtlas,t/vec2(2.,16.)).rgb;
    diffuseColor.rgb=ink;
    totalEmissiveRadiance+=ink*(.2+shopNight*.83);
  } else if(kind==2.) {
    vec3 eye=isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
    vec3 view=inverseTransformDirection(eye,viewMatrix);
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    float grazing=1.-saturate(dot(n,view));
    #ifdef COMPACT_SHOPS
      // The overhead lens looks down through the display. Put the
      // merchandise on a shallow shelf just behind the window.
      vec3 room=roomHit(n,view,(shopUV-.5)*.84,vec2(.105,.095));
    #else
      vec3 room=roomHit(n,view,(shopUV-.5)*.72,vec2(.31,.45));
    #endif
    // Reproject the rear shelves onto the reveals. The shelf depth stays
    // inside the atlas tile even looking along a street at a shallow angle.
    vec2 back=room.xy*(.69+.27*room.z);
    vec2 p=vec2(mod(idx,4.),1.-floor(mod(idx,8.)*.25))+.5+back;
    vec3 interior=texture2D(shopAtlas,p*.25).rgb;
    if(idx==8.) interior=vec3(.084,.064,.047)*(.48+.23*sin(p.x*195.));
    vec2 uv=vec2(fract(2.*shopUV.x),shopUV.y)-.5;
    float level=fract(.73*idx+.46*floor(2.*shopUV.x));
    vec3 reflected=glassImage(shopSky,n,view,uv,level,2.,.89,shopNight*shopNight);
    float frame=smoothstep(0.,.036,.5-max(abs(uv.x),abs(uv.y)));
    float shelter=1.-smoothstep(.48,1.,shopUV.y)*.42;
    #ifdef COMPACT_SHOPS
      // Darken the recess below the awning and catch the lip of the
      // brass frame. Keep the display visible through the darker glass.
      float reveal=smoothstep(0.,.083,min(shopUV.x,1.-shopUV.x));
      shelter*=.63+.37*reveal;
      reflected*=vec3(.69,.86,.94)*(.5+.50*shopUV.y);
      interior*=(1.23-.54*shopNight)*(.42+.58*reveal);
    #endif
    diffuseColor.rgb=vec3(.012,.026,.035);
    totalEmissiveRadiance+=reflected*(.63+.37*frame)*shelter;
    totalEmissiveRadiance+=interior*(.63+shopNight*1.18)*(1.-.76*grazing)*(.32+.68*room.z)*(.51+.49*frame);
  } else if(kind==3. || kind==4.) {
    float w=min(fwidth(shopUV.x),.4);
    float stripe=smoothstep(.187-w*.5,.187+w*.5,abs(fract(shopUV.x)-.5));
    if(idx>.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.79,.58),1.-stripe);
    if(kind==4.) {
      diffuseColor.rgb*=.64+.19*shopUV.y;
      if(shopUV.y<.1) diffuseColor.rgb=vec3(.78,.62,.35);
    } else diffuseColor.rgb*=.78+.22*sin(3.14*shopUV.y);
  } else if(kind==5. || kind==6.) {
    vec2 tile=shopUV*(kind==5. ? vec2(2.95,7.8) : vec2(.83,1.88));
    vec2 footprint=fwidth(tile);
    tile.x+=.5*mod(floor(tile.y),2.);
    vec2 block=floor(tile);
    float grain=fract(dot(fract(block*.133),fract(block.yx*.475)));
    vec2 edge=smoothstep(vec2(.435)-footprint*.32,vec2(.495)+footprint*.32,abs(fract(tile)-.5));
    float mortar=max(edge.x,edge.y)*(1.-smoothstep(.18,.95,footprint.y));
    diffuseColor.rgb*=.83+.21*grain;
    diffuseColor.rgb=mix(diffuseColor.rgb,kind==5.?vec3(.35,.29,.245):diffuseColor.rgb*.54,mortar*.77);
  } else if(kind==7.) {
    totalEmissiveRadiance+=vec3(1.,.65,.27)*(.63+1.5*shopNight);
  } else if(kind==8.) {
    vec3 eye=isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    float glint=pow(saturate(dot(ray,facadeSun.xyz)),12.)*(1.-shopNight);
    totalEmissiveRadiance+=diffuseColor.rgb*glint*.82;
  }
`
