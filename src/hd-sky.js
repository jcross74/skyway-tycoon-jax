import * as T from 'three'
import { lightCity, staticSun, moonDirection } from './hd-daylight.js'

// The HDR cloud strip used by the showcase is Poly Haven's Kloppenheim 06
// Pure Sky, Greg Zaal and Jarod Guest, CC0. The exposure is packed as
// c / (1.25 + c). Decode it in the sky pass rather than allocating an 8K HDR.
export async function jacksonvilleSky(w) {
  const { scene, sun } = w
  const loader = new T.TextureLoader()
  const [clouds, sunset] = await Promise.all([
    loader.loadAsync('/acosta-clouds.webp').catch(() => null),
    loader.loadAsync('/harbour-light.webp').catch(() => null),
  ])
  if (clouds) {
    clouds.wrapS = T.RepeatWrapping
    clouds.generateMipmaps = false
    clouds.minFilter = T.LinearFilter
  }
  if (sunset) sunset.wrapS = T.RepeatWrapping
  const direct = new T.Vector3()
  const moon = moonDirection
  const uniforms = {
    skyline: { value: clouds },
    lightDir: { value: direct },
    amber: { value: 0 },
    night: { value: 0 },
    wind: { value: 0 },
    harbour: { value: sunset ?? clouds },
    hasHarbour: { value: !!sunset },
    hasClouds: { value: !!clouds },
    moon: { value: moon },
    horizon: { value: new T.Color() },
  }
  const dome = new T.Mesh(
    new T.BoxGeometry(1, 1, 1),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
    varying vec3 ray;
    void main(){
      ray=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
      fragmentShader: `
      varying vec3 ray;
      uniform sampler2D skyline,harbour;
      uniform vec3 lightDir,horizon,moon;
      uniform bool hasHarbour,hasClouds;
      uniform float amber,night,wind;
      float hash(vec2 p) {
        vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yxz+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float rock(vec2 p){
        vec2 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
          mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
      }
      void main(){
        vec3 v=normalize(ray);
        float elev=asin(clamp(v.y,-1.,1.));
        float azimuth=atan(v.z,v.x);
        float u=.5+(azimuth+.71-atan(lightDir.z,lightDir.x))/6.2831853;
        float alignment=max(0.,dot(v,lightDir));
        float lift=asin(lightDir.y)-.0813;
        // Compress the low sky towards the disc monotonically. A linear
        // offset at high noon can fold the clouds back under the horizon.
        float raised=max(0.,lift);
        float phi=elev-raised*pow(alignment,3.)*clamp(elev/max(.08,asin(lightDir.y)),0.,1.);
        vec2 uv=vec2(u+wind, .078125+max(-.036,phi)*.63662);
        // Soften compression edges along low, nearly colorless cloud banks.
        vec2 spread=vec2(.00023,.00094);
        vec3 packedLight=.25*(texture2D(skyline,uv+spread).rgb+texture2D(skyline,uv-spread).rgb+
          texture2D(skyline,uv+vec2(spread.x,-spread.y)).rgb+texture2D(skyline,uv-vec2(spread.x,-spread.y)).rgb);
        vec3 sky=hasClouds?1.25*packedLight/max(vec3(.045),1.-packedLight):vec3(.53,.91,1.56);
        float blue=smoothstep(.016,.45,(sky.b-sky.r)/max(.65,sky.b+.22));
        sky*=mix(vec3(.63,.63,.61),vec3(.122,.28,.59),blue);
        vec3 warmth=mix(vec3(1.),vec3(1.37,.77,.46),amber*pow(alignment,2.));
        sky*=warmth;
        if(hasHarbour && amber>.001){
          // The source starts above the horizon. Clamping lower rays to
          // its bottom row would stretch boats and masts into the clouds.
          vec2 loc=vec2(u-.0119,.053+.58*max(elev,0.));
          vec3 sunset=texture2D(harbour,loc).rgb;
          sunset=1.25*sunset/max(vec3(.065),1.-sunset);
          float rim=exp(-max(elev,0.)*3.4);
          sky=mix(sky,sunset*vec3(.96,.63,.46),amber*(.25+.41*rim));
          sky+=vec3(1.,.4,.16)*amber*rim*(.065+.31*alignment);
        }
        float d=distance(v,lightDir);
        float cloud=smoothstep(.11,.7,sky.r);
        vec2 celestial=vec2(azimuth,elev)*vec2(300.,252.);
        float stars=step(.9983,hash(floor(celestial)))*
          (1.-smoothstep(.08,.5,length(fract(celestial)-.5)));
        sky=mix(sky,vec3(.002,.006,.022)*(1.+2.1*cloud)+stars*(1.-cloud)*.42,night);
        vec3 sun=mix(vec3(1.,.89,.72),vec3(1.,.51,.17),amber);
        float falloff=1.-smoothstep(.1,.61,night);
        vec3 glow=sun*(.63*exp(-d*5.)+2.3*exp(-d*36.)+16.*(1.-smoothstep(.009,.011,d)))*falloff;
        if(night>.15) {
          d=distance(v,moon);
          sky+=vec3(.26,.55,1.)*night*(.054*exp(-d*4.)+.43*exp(-d*42.));
          if(d<.024){
            vec2 p=vec2(dot(v-moon,normalize(vec3(-moon.z,0.,moon.x))),v.y-moon.y)*55.;
            float maria=.5*rock(p*3.)+.3*rock(p*7.)+.2*rock(p*22.);
            vec3 disc=vec3(.86,.92,1.)*mix(.59,1.92,smoothstep(.25,.65,maria));
            sky=mix(sky,disc,night*(1.-smoothstep(.018,.020,d)));
          }
        }
        sky=mix(horizon,sky,smoothstep(-.026,.132,elev))+glow;
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  dome.visible = false
  dome.frustumCulled = false
  dome.name = 'St. Johns sky'
  scene.add(dome)
  const day = new T.Color(0xb2d4ec),
    honey = new T.Color(0xffbd87),
    nightSky = new T.Color(0x243f69)
  const direction = new T.Vector3(),
    shadowDirection = new T.Vector3()
  const shadow = sun.shadow
  const defaults = { radius: shadow.radius, near: shadow.camera.near, far: shadow.camera.far }
  let last, lastRadius
  return function illuminate(camera) {
    dome.visible = !!camera?.isPerspectiveCamera
    if (!camera) {
      last = null
      delete scene.userData.hdSunDirection
      shadow.radius = defaults.radius
      Object.assign(shadow.camera, { near: defaults.near, far: defaults.far })
      w.shadowAt = null
      w.apply()
      return
    }
    const twilight = w.night || 0,
      night = twilight ** 2,
      amber = w.gold || 0
    w.hdHorizon = uniforms.horizon.value
      .copy(day)
      .lerp(honey, amber * 0.91)
      .lerp(nightSky, night)
    uniforms.night.value = night
    uniforms.amber.value = amber
    uniforms.wind.value = w.reduce ? 0 : w.clock * 0.000094
    direction.copy(lightCity(w, direct))
    scene.userData.hdSunDirection = direction
    // Cache a tightly bounded static map. The bridge perspective uses the
    // overview camera behind it, which otherwise budgets kilometres of
    // shadow coverage for an 80 m foreground.
    const anchor = w.shadowAt
    const r = w.follow === 'river' ? 520 : anchor.r
    if (
      !last ||
      r !== lastRadius ||
      last !== anchor ||
      shadowDirection.distanceToSquared(direction) > 0.00024
    ) {
      shadowDirection.copy(direction)
      last = anchor
      lastRadius = r
      staticSun(w, direction, r)
    }
  }
}
