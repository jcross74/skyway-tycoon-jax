import * as T from 'three'

// Poly Haven, Kloppenheim 06 (Pure Sky) by Greg Zaal & Jarod Guest, CC0.
// Keep the 2K HDR for lighting. The visible sky is the same exposure at
// 8K, sampled directly instead of going through a low-res cube face.
// acosta-clouds.webp stores rows 160..2207 from the 8192 × 4096 HDR,
// packed per channel as c/(1.25+c) for the GPU's bilinear sampler.
const solarAzimuth = 0.71
const solarAltitude = 0.0813

export function skyLight(scene, hdr, low, direction, sun) {
  const bearing = solarAzimuth - Math.atan2(direction.z, direction.x)
  scene.environmentRotation.y = bearing
  scene.background = null
  scene.environmentIntensity = 0.55
  scene.fog = new T.FogExp2(0xaec2d1, 0.000665)
  sun.color.setHex(0xffd19d)
  sun.intensity = 3.65
  const fill = scene.children.find((light) => light.isHemisphereLight)
  if (fill) {
    fill.color.setHex(0xa9cbf1)
    fill.groundColor.setHex(0xc8a378)
    fill.intensity = 0.46
  }

  // Reuse the smaller HDR directly on tablets and if the optional sky
  // file could not be loaded. Neither mode needs a second cube map.
  const clouds = low ? null : hdr.userData.clouds
  if (clouds) {
    clouds.wrapS = T.RepeatWrapping
    clouds.generateMipmaps = false
    clouds.minFilter = T.LinearFilter
  }
  const uniforms = {
    clouds: { value: clouds ?? hdr },
    packedSky: { value: Boolean(clouds) },
    west: { value: direction },
    rotation: { value: bearing },
    lift: { value: Math.asin(direction.y) - solarAltitude },
  }
  // A translation-free box also works for the reflected river camera and
  // the static window probe. Only the background needs the sky shader.
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform sampler2D clouds;
      uniform bool packedSky;
      uniform vec3 west;
      uniform float rotation, lift;
      void main(){
        vec3 v = normalize(ray);
        float sunFacing = max(0.,dot(v,west));
        float altitude = asin(clamp(v.y,-1.,1.));
        // The sun in the source is very low. Raise only the western bank
        // of cloud until the bright break lines up with the cast shadows.
        float elevation = altitude - lift * pow(sunFacing, 5.) * smoothstep(-.13, .23, altitude);
        float u = fract(.5 + (atan(v.z, v.x) + rotation) / 6.2831853);
        float t = max(-.032, elevation) / 3.14159265;
        float y = packedSky ? .078125 + 2.*t : .5+t;
        vec3 light = texture2D(clouds,vec2(u,y)).rgb;
        if(packedSky) light = 1.25*light / max(vec3(.045), 1.-light);
        // Blue skylight through clear air, warmer light along the horizon.
        float blue = smoothstep(.035,.34,light.b-light.r) * smoothstep(.035,.40,v.y);
        light *= mix(vec3(.49,.48,.48),vec3(.267,.389,.546),blue);
        float haze = 1.-smoothstep(-.05,.062,altitude);
        vec3 horizon = mix(vec3(.61,.57,.57),vec3(1.15,.72,.39),pow(sunFacing,4.));
        light = mix(light,horizon,haze*.78);
        light *= mix(.35,1.,smoothstep(-.18,0.,v.y));
        gl_FragColor = vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sky = new T.Mesh(new T.BoxGeometry(), material)
  sky.name = 'St. Johns afternoon sky'
  sky.frustumCulled = false
  sky.renderOrder = 3
  scene.add(sky)

  // The showcase cleanup handles material maps directly. This sampler
  // lives in uniforms instead. The HDR owns the optional high-res copy.
  material.addEventListener('dispose', () => hdr.dispose())
}
