import * as T from 'three'

// Bake two slopes from the same height field. Integer spatial frequencies
// give both axes a seamless wrap without per-pixel trigonometry. The spare
// channels carry coarse and fine noise for the banks and masonry.
export function riverTile(compact = false) {
  const bits = compact ? 8 : 9
  const size = 1 << bits
  const mask = size - 1
  const data = new Uint8Array(size * size * 4)
  const wave = Float32Array.from({ length: size }, (_, i) => Math.cos((2 * Math.PI * i) / size))
  const waves = Array.from({ length: compact ? 18 : 34 }, (_, i) => {
    const period = 6 + i * 1.78
    const x = Math.round(period * Math.cos(i * 17.33))
    const z = Math.round(1.4 * period * Math.sin(i * 8.13))
    return [x, z, Math.floor(i * 197.52), x / period, z / period]
  })
  let seed = 417
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < size * size; i++) {
    const x = i & mask,
      z = i >> bits
    let a = 0,
      b = 0
    for (let j = 0; j < waves.length; j++) {
      const w = waves[j],
        k = wave[(x * w[0] + z * w[1] + w[2]) & mask]
      a += k * w[3]
      b += k * w[4]
    }
    data[i * 4] = T.MathUtils.clamp(127.5 + a * 14, 0, 255)
    data[i * 4 + 1] = T.MathUtils.clamp(127.5 + b * 12, 0, 255)
    data[i * 4 + 2] = rng() * 255
    data[i * 4 + 3] = rng() * 255
  }
  const tile = new T.DataTexture(data, size, size)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.anisotropy = compact ? 1 : 4
  tile.needsUpdate = true
  return tile
}

// Reduced close-ups reuse the city's panorama. There is no mirror camera
// or extra scene pass. Keep the same bank texture as the streets.
export function estuaryFinish(w, compactGrain) {
  const { surface } = w
  const base = surface.material
  const high = base.clone()
  const direction = new T.Vector3()
  const focal = new T.Vector2()
  const horizon = new T.Color(0xb0d2e9)
  const tile = riverTile(!!compactGrain)
  high.customProgramCacheKey = () => compactGrain ? 'compactBanks' : 'stJohns'
  high.onBeforeCompile = (shader) => {
    if (compactGrain) shader.uniforms.cityGrain = { value: compactGrain }
    Object.assign(shader.uniforms, w.waterUniforms, {
      waveMap: { value: tile },
      riverSun: { value: direction },
      riverFocal: { value: focal },
      riverHorizon: { value: horizon },
      city: { value: w.scene.userData.cityReflection },
    })
    shader.vertexShader =
      'varying vec2 bank;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n bank=(modelMatrix*vec4(position,1.)).xz;',
      )
    shader.fragmentShader =
      `
      ${compactGrain ? '#define COMPACT_RIVER\nuniform sampler2D cityGrain;' : ''}
      varying vec2 bank;
      uniform sampler2D skyline, waveMap, city;
      uniform vec3 riverSun,riverHorizon;
      uniform vec2 viewport,riverFocal;
      uniform float tide, twilight, amber, mirrorMix;

      // Unpolarised Fresnel reflectance at an air/water interface. With
      // n=4/3 the normal-incidence reflection is 1/49 of incident light.
      float riverFresnel(float c) {
        float g=sqrt(.77777778+c*c);
        float s=(g-c)/(g+c), p=(g-1.77777778*c)/(g+1.77777778*c);
        return .5*(s*s+p*p);
      }

      // Project both the flat ray and the tilted one into the mirror lens.
      // Subtraction cancels any asymmetric camera offset. The effective
      // reflection distance is damped for nearby hulls and bridge pilings.
      vec3 riverMirror(vec3 eye,vec3 ray,float footprint) {
        vec3 level=mat3(viewMatrix)*(-eye);
        vec3 tilt=mat3(viewMatrix)*vec3(ray.x,-ray.y,ray.z);
        vec2 delta=riverFocal*(tilt.xy/max(.35,-tilt.z)-level.xy/max(.35,-level.z));
        delta*=mix(.215,.078,smoothstep(.23,2.,footprint));
        vec2 uv=gl_FragCoord.xy/viewport;
        uv.y=1.-uv.y;
        // Leave the frame edges in place; clamping a moving offset to
        // a border texel otherwise drags a mast into a solid stripe.
        vec2 room=min(uv,1.-uv);
        uv+=delta*room/(room+abs(delta)+.00001);
        vec2 tap=vec2(.26,.58+.64*smoothstep(.06,1.2,footprint))/vec2(textureSize(skyline,0));
        return .5*(texture2D(skyline,uv-tap).rgb+texture2D(skyline,uv+tap).rgb);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float wet=smoothstep(.11,.245,diffuseColor.b-diffuseColor.r);
      vec2 dxBank=dFdx(bank),dyBank=dFdy(bank);
      if(wet>0.){
        vec3 eye=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):
          normalize(cameraPosition-vec3(bank.x,0.,bank.y));
        float footprint=sqrt(max(dot(dxBank,dxBank),dot(dyBank,dyBank)));
        vec2 wind=textureGrad(waveMap,bank/65.+vec2(-.014,.018)*tide,dxBank/65.,dyBank/65.).xy-.5;
        vec2 chop=textureGrad(waveMap,bank.yx/22.+vec2(.027,.013)*tide,dxBank.yx/22.,dyBank.yx/22.).yx-.5;
      #ifdef COMPACT_RIVER
        vec2 swell = wind;
        vec2 wave = .88*wind+.62*chop;
      #else
        vec2 swell=textureGrad(waveMap,bank/248.-vec2(.005,.003)*tide,dxBank/248.,dyBank/248.).rg-.5;
        // Fine, slower capillaries only resolve in the near foreground.
        vec2 wave=.78*wind+.49*chop+.28*swell;
        if(footprint<.24) {
          vec2 ripples=textureGrad(waveMap,bank/6.8+vec2(-.046,.009)*tide,dxBank/6.8,dyBank/6.8).rg-.5;
          wave+=ripples*.27*(1.-smoothstep(.035,.24,footprint));
        }
      #endif
        vec3 n=normalize(vec3(wave.x*.221,1.,wave.y*.273));
        vec3 ray=reflect(-eye,n);
        float cosine=saturate(dot(n,eye));
        float fresnel=riverFresnel(cosine);
        vec3 reflected;
      #ifndef COMPACT_RIVER
        if(mirrorMix>0.) {
          reflected=riverMirror(eye,ray,footprint);
        }else
      #endif
        {
          // The map and train camera reuse the city panorama. Blend into
          // the live horizon near the waterline and cool the sky at night.
          vec3 skyTex=textureLod(city,equirectUv(ray),2.25).rgb;
          skyTex*=mix(vec3(1.),vec3(.041,.072,.112),twilight);
          reflected=mix(riverHorizon,skyTex,.76+.24*smoothstep(.015,.42,ray.y));
        }
        float light=clamp(outgoingLight.g/max(.001,diffuseColor.g),.06,1.15);
        float depth=smoothstep(.45,.93,diffuseColor.g);
        vec3 water=mix(vec3(.013,.063,.073),vec3(.040,.151,.139),depth);
        water*=light*(1.+.36*wave.x+.34*swell.y);
        // Scattered skylight gives the river its colour away from grazing
        // angles. Keep direct reflections independent of bridge shadows.
        water+=riverHorizon*vec3(.019,.038,.051)*(.26+.74*light);
        vec3 color=mix(water,reflected*vec3(.94,.978,.994),fresnel);

        // A GGX lobe catches sunlight on individual crests. Widen its
        // footprint and conserve the highlight as the slopes go subpixel.
        vec3 h=eye+riverSun;
        float nh=dot(n,h);
        float nh2=saturate(nh*nh/max(.0001,dot(h,h)));
        float a2=.00068+.0027*smoothstep(.065,1.3,footprint);
        float peak=a2/(1.-nh2*(1.-a2));
        float sunlit=saturate(reflectedLight.directDiffuse.g/max(.001,diffuseColor.g)*
                              4.5/max(.14,riverSun.y));
        vec3 gleam=mix(vec3(1.,.93,.75),vec3(1.,.58,.24),amber);
        gleam=mix(gleam,vec3(.32,.54,1.),twilight);
        float shimmer=peak*peak*(.0041/a2)+.12*pow(saturate(dot(ray,riverSun)),58.);
        color+=gleam*shimmer*sunlit*(1.-.72*twilight);
        outgoingLight=mix(outgoingLight,color,wet);
      }else{
      #ifdef COMPACT_RIVER
        vec4 grain=texture2D(cityGrain,bank*.11);
        float green=smoothstep(.03,.18,diffuseColor.g-diffuseColor.r);
        float m=.28*(grain.r-.5)+.57*(grain.g-.5);
        outgoingLight*=mix(vec3(.88,.90,.94),vec3(.63,.58,.39),green)*(1.+m);
      #else
        vec4 grain=texture2D(waveMap,bank*.134);
        vec4 turf=texture2D(waveMap,bank*.027);
        float green=smoothstep(.013,.15,diffuseColor.g-diffuseColor.r);
        float m=.62*(grain.z-.5)+.28*(turf.r-.5)+.25*(turf.g-.5);
        outgoingLight*=mix(vec3(.77,.79,.83),vec3(.54,.49,.33),green)*(1.+m);
      #endif
      }
      #include <opaque_fragment>`,
      )
  }
  return function update(camera) {
    surface.material = camera ? high : base
    if (!camera) return
    const sun = w.scene.userData.hdSunDirection
    if (sun) direction.copy(sun)
    else direction.subVectors(w.sun.position, w.sun.target.position).normalize()
    if (compactGrain) horizon.copy(w.sky.color).multiplyScalar(Math.max(.08, w.sky.intensity * .75))
    else if (w.hdHorizon) horizon.copy(w.hdHorizon)
    if (camera.isPerspectiveCamera) {
      const lens = camera.projectionMatrix.elements
      focal.set(0.5 * lens[0], -0.5 * lens[5])
    }
  }
}
