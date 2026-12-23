import * as T from 'three'

// The coordinates are in half-lengths aft of the bow and half-beams across.
// Sample along the route behind the stern so foam stays where it formed.
const vertexShader = `
  varying vec2 wakePosition;
  void main() {
    wakePosition=uv;
    // The mirror camera under the river should reflect the vessel,
    // never another copy of the foam at its waterline.
    gl_Position=cameraPosition.y<0.?vec4(2.,2.,2.,1.):
      projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader = `
  varying vec2 wakePosition;
  uniform float travel,rate,dusk;
  float rand(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float textureNoise(vec2 p) {
    vec2 cell=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(rand(cell),rand(cell+vec2(1,0)),f.x),
               mix(rand(cell+vec2(0,1)),rand(cell+vec2(1,1)),f.x),f.y);
  }
  void main(){
    float x=wakePosition.x, y=abs(wakePosition.y);
    vec2 p=vec2((x-travel)*12.,wakePosition.y*6.5);
    // Stop subpixel bubbles crawling along the hull as it turns away.
    vec2 footprint=fwidth(p);
    float px=max(footprint.x,footprint.y);
    float a=textureNoise(p*.85);
    float b=mix(textureNoise(p*3.1+4.38*a),.5,smoothstep(.12,.39,px));
    float c=mix(textureNoise(p*8.8+.81*b),.5,smoothstep(.037,.14,px));
    float rough=.42*(a-.5)+.23*(b-.5)+.087*(c-.5);
    float foam=.31*a+.49*b+.2*c;
    float behind=max(0.,x-1.87);
    float bow=sin(min(1.,max(0.,x)*1.49)*1.58);
    float width=bow*.93+.18*x;
    float crest=abs(y-width-rough);
    float spread=.1+max(0.,x)*.116;
    float front=smoothstep(-.01,.26,x);
    float fade=front*(1.-smoothstep(1.07,5.25,x));
    float fringe=(1.-smoothstep(.03,spread,crest))*fade;
    float spray=smoothstep(.22,.72,foam)*fringe;
    // Divergent, receding wavelets outside the bow spray. Ease them
    // into the clean river before the edge of the wake mesh.
    float outboard=y-width-.48*rough;
    float ripple=.5+.5*cos(outboard*24.-x*5.1+rough*3.);
    float windrow=ripple*ripple*(1.-smoothstep(.04,.5+.122*x,abs(outboard)))*
                  smoothstep(-.15,.13,outboard)*fade*(1.-smoothstep(.3,.85,px));
    float aft=1.-smoothstep(.18,.93+behind*.49,y+.31*rough);
    float wash=aft*smoothstep(1.63,1.94,x)*(1.-smoothstep(2.14,5.45,x));
    float suds=smoothstep(.14,.84,foam)*wash;
    float shadow=(1.-smoothstep(.8,1.42,y-.24*rough))*front*(1.-smoothstep(1.55,2.14,x));
    float white=rate*(.94*spray+.33*windrow+.75*suds);
    float opacity=clamp(white+.23*wash*rate+.54*shadow,0.,.92);
    vec3 rgb=mix(vec3(.004,.033,.04),vec3(.69,.96,.95),smoothstep(.025,.63,white));
    rgb*=mix(vec3(1.),vec3(.081,.135,.21),dusk);
    gl_FragColor=vec4(rgb,opacity);
    #include <colorspace_fragment>
  }`

export function launchWake(world, vessel, scale) {
  const { channel, kind, speed } = vessel
  const length = scale * vessel.length
  const width = scale * vessel.width
  const distance = channel.getLength()
  const count = 34,
    coords = [],
    indices = []
  const position = new T.Float32BufferAttribute(new Float32Array((count + 1) * 6), 3)
  position.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i <= count; i++) {
    const x = -0.04 + (5.54 * i) / count
    const spread = 1.58 + 0.38 * x
    coords.push(x, -spread, x, spread)
    const a = 2 * i
    if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  geometry.setIndex(indices)
  const travel = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: {
      travel,
      rate: { value: kind === 'sail' ? 0.48 : 1.08 },
      dusk: world.scene.userData.windowLight,
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    // The inner edge of the trail can fold at the east channel's U-turn.
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.name = 'St. Johns wake · ' + kind
  mesh.renderOrder = 2
  world.scene.add(mesh)
  const point = new T.Vector3(),
    tangent = new T.Vector3()
  let previous
  return (visible, time) => {
    mesh.visible = !!visible
    if (!visible || previous === vessel.t) return
    previous = vessel.t
    travel.value = (time * speed) / length
    for (let i = 0; i <= count; i++) {
      const offset = (1 - coords[4 * i]) * length
      const t = (1 + vessel.t + Math.min(0, offset + 0.8 * length) / distance) % 1
      channel.getPointAt(t, point)
      channel.getTangentAt(t, tangent)
      point.addScaledVector(tangent, Math.max(offset, -0.8 * length))
      const s = coords[4 * i + 1] * width
      position.setXYZ(2 * i, point.x - s * tangent.z, 0.072, point.z + s * tangent.x)
      position.setXYZ(2 * i + 1, point.x + s * tangent.z, 0.072, point.z - s * tangent.x)
    }
    position.needsUpdate = true
  }
}
