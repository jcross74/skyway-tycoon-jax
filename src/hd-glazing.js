import { Vector4 } from 'three'

// All façades share the disc drawn by the sky. A negative warmth selects
// the original planning-map materials, including while HD is loading.
export function streetsideLight(scene) {
  return (scene.userData.facadeSun ??= { value: new Vector4(-0.8, 0.17, 0.57, -1) })
}

export function updateGlass(world, active) {
  const { scene, sun } = world
  const v = streetsideLight(scene).value
  const d = scene.userData.hdSunDirection
  if (d) v.set(d.x, d.y, d.z, 0)
  else if (sun) {
    const a = sun.position,
      b = sun.target.position
    v.set(a.x - b.x, a.y - b.y, a.z - b.z, 0).normalize()
  }
  v.w = active ? (world.gold ?? 0) : -1
}

// Glass is opaque in the depth buffer. Intersect the view ray behind each
// pane with four reveals and a rear wall, all in normalized bay coordinates.
// The third component is distance into the room, 1 at the back wall.
export const glazing = /* glsl */ `
  uniform vec4 facadeSun;
  vec3 roomHit(vec3 n,vec3 view,vec2 uv,vec2 depth) {
    vec2 dir=-vec2(dot(view.xz,vec2(n.z,-n.x)),view.y)*depth/max(.09,dot(view,n));
    vec2 reach=(.5-sign(dir)*uv)/max(vec2(.0001),abs(dir));
    float t=clamp(min(reach.x,reach.y),0.,1.);
    return vec3(uv+t*dir,t);
  }

  // A sealed glass unit bows slightly at its edges. The skyline and the
  // highlight follow the same pane normal. Project the skyline onto a
  // distant vertical cylinder to allow lateral motion on long flat walls.
  vec3 glassImage(sampler2D imageMap,vec3 n,vec3 view,vec2 uv,float level,float h,float detail,float night) {
    vec2 bow=uv*(1.-3.65*uv.yx*uv.yx);
    vec3 ray=reflect(-view,n);
    vec2 tangent=vec2(ray.z,-ray.x);
    ray.xz+=tangent*(.019*(level-.5)+.023*bow.x);
    ray.y+=.012*bow.y+.009*(level-.5);
    vec3 glintRay=normalize(ray);
    vec3 hit=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    ray.xz+=hit.xz*(.27/max(480.,length(hit.xz)));
    ray.y=ray.y*(isOrthographic?.12:.66)+min(h*.0034,.49)+.063;
    #ifdef COMPACT_SHOPS
      // Sample across the horizon, not a single strip of river. Tie
      // parallax to the wall so the skyline stays put during a pan.
      ray.xz+=tangent*(.29*sin(dot(hit.xz,vec2(n.z,-n.x))*.069)+.027*bow.x);
      ray.y=.046+.21*uv.y+.018*(level-.5);
    #endif
    vec3 panorama=textureLod(imageMap,equirectUv(normalize(ray)),2.3-2.15*detail).rgb;
    float side=1.-saturate(dot(n,view));
    float solar=saturate(dot(glintRay,facadeSun.xyz));
    float amber=facadeSun.w;
    float corona=pow(solar,36.);
    float solarDisc=pow(corona,19.);
    vec3 sun=mix(vec3(1.,.91,.76),vec3(1.,.53,.23),amber);
    vec3 hue=mix(vec3(.61,.84,1.),vec3(1.,.72,.51),amber*solar*solar);
    vec3 spec=panorama*hue*(.37+.24*side+.39*side*side*side);
    spec+=sun*(.12*corona+2.65*solarDisc)*detail;
    return spec*mix(vec3(1.),vec3(.028,.059,.105),night);
  }
`
