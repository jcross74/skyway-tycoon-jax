import { RepeatWrapping, TextureLoader } from 'three'

// These meshes are vertex painted, including the glass, signs and handrails.
// Select the warm stone palette below the boarding surface, before the existing
// platform shader mixes in its weathering, panel joints and night lighting.
const position = /* glsl */ `
  vec4 castPoint = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    castPoint = instanceMatrix * castPoint;
  #endif
  vCast = modelMatrix * castPoint;
  vCast.w = float(color.r > .39 && color.g > .24 && color.b > .14 &&
                  color.r > color.g && color.g > color.b && vCast.y < 24.);
`

// Use continuous world coordinates even across successive curved extrusions
// and distinct pier instances. Material_List.csv specifies 3 m formwork
// and 2 m smooth concrete. The derivatives must precede the material mask.
const surfacing = /* glsl */ `
  vec3 castDx = dFdx(vCast.xyz);
  vec3 castDy = dFdy(vCast.xyz);
  float footprint = max(dot(castDx, castDx), dot(castDy, castDy));
  float coverage = vCast.w * (1. - smoothstep(.0009, .0324, footprint));
  float castShine = 0.;
  if (coverage > .001) {
    vec3 face = inverseTransformDirection(normal, viewMatrix);
    vec3 weights = face * face;
    weights *= weights;
    weights /= dot(weights, vec3(1.));
    vec4 xWall = textureGrad(tFormwork, vCast.zy / 3., castDx.zy / 3., castDy.zy / 3.);
    vec4 zWall = textureGrad(tFormwork, vCast.xy / 3., castDx.xy / 3., castDy.xy / 3.);
    vec4 slab = textureGrad(tSmoothCast, vCast.xz * .5, castDx.xz * .5, castDy.xz * .5);
    vec4 grain = weights.x * xWall + weights.y * slab + weights.z * zWall;
    diffuseColor.rgb *= 1. + coverage * (grain.g - .502) * 1.98;
    vec3 relief = weights.x * vec3(0., xWall.b - xWall.g, xWall.r - xWall.g)
                + weights.y * vec3(slab.r - slab.g, 0., slab.b - slab.g)
                + weights.z * vec3(zWall.r - zWall.g, zWall.b - zWall.g, 0.);
    normal = normalize(normal + mat3(viewMatrix) * (1.45 * coverage * relief));
    #if NUM_DIR_LIGHTS > 0
      vec3 eyeDir = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      vec3 halfSum = directionalLights[0].direction + eyeDir;
      float nDotH = saturate(dot(normal, halfSum) * inversesqrt(max(.0001, dot(halfSum, halfSum))));
      float rough = clamp(grain.a, .55, 1.);
      float alpha2 = rough * rough * rough * rough;
      float denom = 1. + (alpha2 - 1.) * nDotH * nDotH;
      float grazing = 1. - saturate(dot(normal, eyeDir));
      castShine = coverage * (.032 + .078 * grazing * grazing) * alpha2 / (denom * denom);
    #endif
  }
`

function finish(source, uniforms) {
  const material = source.clone()
  material.customProgramCacheKey = () => source.customProgramCacheKey() + ':cast'
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    const varying = 'varying vec4 vCast;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace('#include <project_vertex>', position + '\n#include <project_vertex>')
    // Retain the original draw and lighting path. Basing the dielectric
    // highlight on directDiffuse keeps the viaduct's shadow map intact.
    shader.fragmentShader =
      varying +
      'uniform sampler2D tFormwork, tSmoothCast;\n' +
      shader.fragmentShader
        .replace('#include <emissivemap_fragment>', surfacing + '\n#include <emissivemap_fragment>')
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight += reflectedLight.directDiffuse * castShine;\n#include <opaque_fragment>',
        )
  }
  return material
}

// Run after trainFinish so the active patina materials are the starting point.
export async function concreteFinish(world) {
  const loader = new TextureLoader()
  const tiles = await Promise.all(
    ['formwork', 'smooth'].map(async (name) => {
      const texture = await loader.loadAsync('/hd-concrete-' + name + '.webp').catch(() => null)
      if (texture) {
        texture.wrapS = texture.wrapT = RepeatWrapping
        texture.anisotropy = 4
      }
      return texture
    }),
  )
  if (!tiles.every(Boolean)) {
    for (const tile of tiles) tile?.dispose()
    return () => {}
  }
  const uniforms = { tFormwork: { value: tiles[0] }, tSmoothCast: { value: tiles[1] } }
  const cache = new WeakMap()
  const applied = new Map()
  let deck
  function apply(mesh) {
    if (!mesh?.isMesh || !mesh.material.vertexColors) return
    const source = mesh.material
    if (!cache.has(source)) cache.set(source, finish(source, uniforms))
    applied.set(mesh, source)
    mesh.material = cache.get(source)
  }
  return (camera) => {
    const next = camera && world.hdActive ? world.deck : null
    if (deck === next) return
    // The platform layer may already have restored its original material
    // when play switches modes or the player rebuilds a link.
    for (const [mesh, source] of applied) {
      if (mesh.material === cache.get(source)) mesh.material = source
    }
    applied.clear()
    deck = next
    if (!deck) return
    apply(deck.getObjectByName('Skyway guideway'))
    apply(deck.getObjectByName('Skyway piers'))
    for (const station of world.stations.values()) {
      apply(station.children[0])
      apply(station.children[1]) // raised station foundations
    }
  }
}
