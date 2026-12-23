import * as T from 'three'

// A small shared field of smooth value noise. In the water the long axis
// follows the river, in the sky the pattern is measured in angular space.
const field = `
  float speck(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .11369, .13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }
  float wash(vec2 p) {
    vec2 a = floor(p), u = fract(p);
    u = u*u*(3.-2.*u);
    return mix(mix(speck(a), speck(a+vec2(1.,0.)), u.x),
               mix(speck(a+vec2(0.,1.)), speck(a+1.), u.x), u.y);
  }
`

// Stacked masses of cumulus catch the light along their west edges.
// Use a few bands of paint between the gold rims and the blue undersides.
function skyDome(uniforms) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 ray;
      varying vec2 disc;
      void main() {
        ray = position;
        vec4 sun = projectionMatrix * viewMatrix * vec4(.117,.235,-1.,0.);
        disc = .5 + .5 * sun.xy / sun.w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(ray, 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      varying vec2 disc;
      uniform vec2 viewport;
      uniform float twilight, amber;
      ${field}
      float billows(vec2 p) {
        return .53*wash(p) + .26*wash(2.1*p+4.) + .13*wash(4.4*p)
            + .06*wash(9.4*p) + .02*wash(20.*p);
      }
      void main() {
        vec3 r = normalize(ray);
        vec2 p = vec2(atan(r.x, -r.z), r.y);
        float sun = length(gl_FragCoord.xy - disc*viewport) / viewport.y;
        vec3 horizon = mix(vec3(1.,.90,.68),vec3(1.,.70,.38),amber);
        vec3 sky = mix(horizon,vec3(.029,.40,.63),smoothstep(-.065,.28,p.y));
        sky += vec3(1.,.62,.20)*exp(-sun*8.)*.62;
        sky = mix(sky,vec3(1.,.91,.63),1.-smoothstep(.056,.057,sun));
        vec2 q = p * vec2(4.25,7.4);
        float shade = billows(q);
        float mass = shade - 1.55*max(p.y-.073,0.);
        float rim = shade - billows(q + vec2(-.071,.091));
        float bank = smoothstep(.439,.48,mass)*smoothstep(-.04,.09,p.y);
        float light = clamp(.19 + 2.7*rim + .92*shade + p.y - .31,0.,1.);
        light = mix(light, floor(light*6.)/6.,.48);
        vec3 clouds = mix(vec3(.46,.58,.70),vec3(1.,.87,.64),light);
        clouds += vec3(.27,.22,.16)*smoothstep(.43,.75,light);
        sky = mix(sky, clouds, bank);
        float stars = step(.997, speck(floor(p*320.))) * (1.-smoothstep(.01,.32,length(fract(p*320.)-.5)));
        sky = mix(sky,vec3(.016,.044,.095)*(1.14-p.y) + bank*clouds*.065
          + stars*(1.-bank)*.65,twilight);
        gl_FragColor = vec4(sky,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (speck(gl_FragCoord.xy)-.5)*.026;
      }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(4200, 40, 20), material)
  mesh.name = 'Northbank sky'
  mesh.visible = false
  return mesh
}

// Only the tinted water in the existing terrain cartography receives the
// ripple shader. Keeping the land and water on one mesh preserves the exact
// shoreline, submerged bridge shadows and the survey's existing water mask.
function estuary(surface, uniforms) {
  surface.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'varying vec2 bank;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n bank = (modelMatrix*vec4(position,1.)).xz;',
      )
    shader.fragmentShader =
      `
      varying vec2 bank;
      uniform sampler2D skyline;
      uniform vec2 viewport;
      uniform float tide, twilight, amber, mirrorMix, spread;
      ${field}
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float wet = smoothstep(.13,.29,diffuseColor.b-diffuseColor.r);
      if(wet > .0) {
        vec2 swash = bank * vec2(.011,.025);
        float current = wash(swash*.29 + .07*tide);
        // At metro scale the fine ripples are subpixel. Fade them into
        // broad bands before the camera pulls back to the full county.
        vec2 p = swash * vec2(18.,22.) / spread;
        p += vec2(.3,.8)*wash(p*.63);
        float wave = wash(p + vec2(tide*.28,tide*.71)) +
                     .42*wash(2.3*p-vec2(tide*.54,tide*.92));
        float crest = smoothstep(1.08,1.44,wave);
        float depth = smoothstep(.39,.78,diffuseColor.g);
        vec3 lagoon = mix(vec3(.009,.27,.43),vec3(.024,.50,.54),current);
        lagoon = mix(lagoon,vec3(.22,.83,.70),depth);
        lagoon *= .79 + .25*wave + .13*floor(wave*3.)/3.;
        // Preserve the directional shadow on the river under each span.
        lagoon *= clamp(outgoingLight.g/max(.01,diffuseColor.g),.06,1.16);
        vec3 sparkle = mix(vec3(.82,1.,1.),vec3(1.,.84,.48),amber);
        if(mirrorMix > .0) {
          vec2 uv = gl_FragCoord.xy / viewport;
          vec2 ripple = vec2(.006,.033)*(wave-.72);
          vec3 reflected = texture2D(skyline,vec2(uv.x,1.-uv.y)+ripple).rgb;
          lagoon = mix(lagoon,reflected,mirrorMix);
          crest += .44*smoothstep(.63,1.19,wave)*exp(-abs(uv.x-.24)*12.);
        }
        lagoon += sparkle * crest * mix(.39,.045,twilight);
        outgoingLight = mix(outgoingLight,lagoon,wet);
      }
      #include <opaque_fragment>
    `,
      )
  }
}

// Separate the cool shade under the viaduct from sunlit sand and limestone.
// Orthographic fog is measured from the map focus, never from the world origin.
const salt = new T.Color(0xc5e6de),
  apricot = new T.Color(0xffdea7),
  dusk = new T.Color(0x234760)
export function riverLight(world, surface) {
  const { scene, renderer } = world
  const uniforms = {
    tide: { value: 0 },
    twilight: { value: 0 },
    amber: { value: 0 },
    skyline: { value: null },
    mirrorMix: { value: 0 },
    viewport: { value: new T.Vector2() },
    spread: { value: 1 },
  }
  const fog = (scene.fog = new T.Fog(salt))
  world.waterUniforms = uniforms
  const sky = skyDome(uniforms)
  scene.add(sky)
  estuary(surface, uniforms)

  // Allocate the reflection texture only on the first river trip. Restrict
  // this pass to the low camera, where the skyline is actually visible.
  let reflection
  const mirror = new T.PerspectiveCamera()
  function reflect(camera) {
    reflection ??= new T.WebGLRenderTarget(1, 1)
    const size = world.hdActive ? Math.min(.6, 920 / world.w, 590 / world.h) : Math.min(0.36, 560 / world.w, 360 / world.h)
    reflection.setSize(Math.ceil(world.w * size), Math.ceil(world.h * size))
    mirror.copy(camera)
    mirror.position.y *= -1
    mirror.rotation.x *= -1
    mirror.rotation.z *= -1
    if (mirror.view) mirror.view.offsetY *= -1
    mirror.updateProjectionMatrix()
    sky.position.copy(mirror.position)
    surface.visible = false
    renderer.setRenderTarget(reflection)
    uniforms.viewport.value.set(reflection.width, reflection.height)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    surface.visible = true
    uniforms.skyline.value = reflection.texture
  }
  return (camera) => {
    const night = (world.night || 0) ** 2
    const gold = world.gold || 0
    const crossing = world.follow === 'river'
    fog.color
      .copy(salt)
      .lerp(apricot, gold * 0.67)
      .lerp(dusk, night)
    uniforms.tide.value = world.reduce ? 0 : world.clock
    uniforms.twilight.value = night
    uniforms.amber.value = gold
    uniforms.spread.value = Math.max(1, 4 / world.scale)
    uniforms.mirrorMix.value = 0
    if (world.hdActive) fog.color.copy(world.hdHorizon)
    sky.visible = crossing && !world.hdActive
    if (camera.isPerspectiveCamera) {
      fog.near = crossing ? 85 : 15
      fog.far = crossing ? (world.hdActive ? 3350 : 2110) : camera.far * .97
      if (!world.low && (crossing || world.follow === 'boat')) {
        reflect(camera)
        uniforms.mirrorMix.value = 0.48
      }
      renderer.getDrawingBufferSize(uniforms.viewport.value)
      sky.position.copy(camera.position)
    } else {
      const { ct, st } = world.fanShot || world
      const depth = Math.max(85, (camera.top * ct) / (camera.zoom * st))
      const range = camera.position.y / st
      fog.near = range - depth * 0.18
      fog.far = range + depth * 3.9
    }
  }
}
