import { DoubleSide, MeshLambertMaterial } from 'three'
import { streetsideLight } from './hd-glazing.js'

// The close fleet keeps the Blender bodywork, cabins and wheels. One lookup
// in the existing city panorama replaces the layered physical clearcoat.
// A small local offset spreads the image across each side window even from
// an orthographic camera, where all the view rays are parallel.
const vertex = /* glsl */ `
  vec2 offset = (mat3(instanceMatrix) * position).xz;
  float travel = dot(instanceMatrix[3].xz, vec2(.014, .019));
  surfacePoint = vec3(.095 * offset + .21 * vec2(sin(travel), cos(travel)), position.y);
  finish = vec3(0., 0., state);
  #ifdef AUTOMOTIVE_PAINT
    vColor = color.rgb * mix(vec3(1.), instanceColor, paintMask);
    float lens = max(step(.965,color.r),step(.58,color.r)*(1.-step(.04,color.g)));
    finish.xy = vec2(paintMask, (1.-paintMask) * lens);
  #endif
`

const shade = /* glsl */ `
  vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
  vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
  float edge = 1.-saturate(dot(normal,eye));
  float dusk = evening * evening;
  float sun = saturate(dot(ray,facadeSun.xyz));
  vec3 shine = mix(vec3(1.,.95,.81),vec3(1.,.65,.34),saturate(facadeSun.w));
  shine *= pow(sun,128.) * (1.-dusk);
  ray.xz += surfacePoint.xy;
  #ifdef AUTOMOTIVE_PAINT
    float polished = mix(smoothstep(.09,.65,diffuseColor.b),1.,finish.x) * (1.-finish.y);
    if (polished > .0) {
      ray.y = ray.y*.43 + .11 + .12*(surfacePoint.z-.9);
      vec3 sky = textureLod(carCity,equirectUv(normalize(ray)),1.6).rgb;
      float fresnel = .15 + .66*edge*edge*edge;
      vec3 coat = sky*vec3(.82,.93,1.)*(1.-.94*dusk);
      // Skylight catches the shoulder above the darker rocker panel.
      float up = inverseTransformDirection(normal,viewMatrix).y;
      float belt = smoothstep(.32,1.08,surfacePoint.z);
      outgoingLight *= .79 + .25*belt;
      outgoingLight += diffuseColor.rgb*vec3(.03,.068,.106)*belt*(1.-dusk);
      coat += vec3(.34,.49,.65)*smoothstep(.08,.38,up)*(1.-dusk);
      outgoingLight *= 1. - polished*fresnel*.66;
      outgoingLight += polished * (fresnel*coat + .83*shine);
    }
    float beam = mix(.27,1.5,smoothstep(.25,.85,evening))*mix(.75,1.5,diffuseColor.b);
    float brake = max(0.,finish.z)*(1.-step(.04,diffuseColor.g));
    outgoingLight += diffuseColor.rgb*finish.y*step(0.,finish.z)*(beam+brake);
  #else
    ray.y = .22*ray.y + .115 + .29*(surfacePoint.z-1.27);
    vec3 sky = textureLod(carCity,equirectUv(normalize(ray)),.72).rgb;
    vec3 glass = sky * vec3(.59,.87,1.13) * (1.-.93*dusk);
    outgoingLight = vec3(.006,.017,.028) + (.36+.54*edge)*glass + shine;
    diffuseColor.a = finish.z < 0. ? .96 : .48+.48*edge*edge;
  #endif
`

export function reducedCarFinish(scene) {
  const city = { value: scene.userData.cityReflection }
  const varying = 'varying vec3 surfacePoint, finish;\n'
  function finish(body) {
    // From outside the car, only draw the near side of the glass. The
    // cabin and driver are already in the depth buffer behind it.
    const mat = new MeshLambertMaterial({ vertexColors: body, transparent: !body, depthWrite: body })
    if (body) mat.side = DoubleSide
    if (body) mat.defines = { AUTOMOTIVE_PAINT: '' }
    mat.customProgramCacheKey = () => (body ? 'compactCarPaint' : 'compactCarGlass')
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.carCity = city
      shader.uniforms.facadeSun = streetsideLight(scene)
      shader.uniforms.evening = scene.userData.windowLight
      shader.vertexShader =
        varying +
        'attribute float state;\n' +
        (body ? 'attribute float paintMask;\n' : '') +
        shader.vertexShader.replace('#include <color_vertex>', vertex)
      shader.fragmentShader =
        varying +
        'uniform sampler2D carCity; uniform vec4 facadeSun; uniform float evening;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', shade + '\n#include <opaque_fragment>')
    }
    return mat
  }
  return { body: finish(true), glass: finish(false) }
}
