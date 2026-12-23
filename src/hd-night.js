import { Vector3, Vector4 } from 'three'

// Reconstruct the visible surface in camera space. Nearby shop and lamp
// light reaches pedestrians, cars and the sidewalk in the same pass.
// The unlit planning map and distant city don't pay for real point lights.
export const spill = /* glsl */ `
uniform vec4 localLamp[10];
uniform int localCount;
vec3 spillLight(vec3 rgb,vec3 p,vec3 normal){
  vec3 energy=vec3(0.);
  for(int i=0;i<10;i++){
    if(i>=localCount)break;
    vec4 lamp=localLamp[i];
    vec3 l=lamp.xyz-p;
    float d2=dot(l,l);
    bool shop=lamp.w<0.;
    float edge=max(0.,1.-d2*(shop?.022:.0033));
    float incidence=max(0.,dot(normal,l)*inversesqrt(max(.01,d2)));
    float cone=smoothstep(-.2,1.7,(toWorld*l).y);
    float strength=abs(lamp.w)*edge*edge*cone*(.17+.83*incidence);
    energy+=strength*(shop?vec3(.99,.52,.215)*10.:vec3(1.,.79,.55)*35.)/(d2+2.5);
  }
  // Approximate the surface albedo from indirect light while limiting
  // the bloom on lettering that already emits its own light.
  return rgb+night*energy*(min(rgb*vec3(6.8,4.,2.5),vec3(.45))+.045);
}`

export function nightPools(scene) {
  const fixtures = scene.getObjectByName('Sidewalk lamp')
  const sectors = scene.getObjectByName('Jacksonville streetside shops')
  const localLamp = Array.from({ length: 10 }, () => new Vector4())
  const point = new Vector3()
  const uniforms = { localLamp: { value: localLamp }, localCount: { value: 0 } }
  const nearest = Array.from({ length: 10 }, () => ({ point: new Vector3(), distance: 0 }))
  function update(camera, night) {
    uniforms.localCount.value = 0
    if (night < 0.012 || !camera.isPerspectiveCamera || camera.position.y > 23) return
    for (const entry of nearest) entry.distance = Infinity
    function consider(x, y, z, start, end) {
      point.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
      const d = point.lengthSq()
      if (point.z > (start ? 6 : 13) || d > (start ? 34 * 34 : 68 * 68) || d >= nearest[end - 1].distance)
        return
      let i = end - 1
      const slot = nearest[i]
      while (i > start && d < nearest[i - 1].distance) {
        nearest[i] = nearest[i - 1]
        i--
      }
      nearest[i] = slot
      slot.distance = d
      slot.point.copy(point)
    }
    if (fixtures?.visible) {
      const m = fixtures.instanceMatrix.array
      for (let i = 0; i < fixtures.count * 16; i += 16) {
        consider(m[i + 12] - 3 * m[i + 8], 7.92, m[i + 14] - 3 * m[i + 10], 0, 4)
      }
    }
    if (sectors?.visible)
      for (const child of sectors.children) {
        if (!child.visible) continue
        const geo = child.geometry
        for (const source of geo?.userData.windows ?? []) {
          if (geo.index.array[source.offset + 1]) consider(source.x, source.y, source.z, 4, 10)
        }
      }
    for (const [index, entry] of nearest.entries()) {
      if (!Number.isFinite(entry.distance)) continue
      const { x, y, z } = entry.point
      const weight = Math.max(0, 1 - entry.distance / (index < 4 ? 68 * 68 : 34 * 34))
      localLamp[uniforms.localCount.value++].set(x, y, z, (index < 4 ? 1 : -1) * weight * weight)
    }
  }
  return { uniforms, update }
}
