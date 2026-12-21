import * as THREE from 'three';

// Longitudinal derivative controls transverse area. The cross and height
// anisotropy has unit determinant, so the gel retains approximate volume.
export function deformGelAxis(x, y, z, along, height, cross, bend, ground, target) {
  const rawTail = (1 - z) * .5;
  const tail = THREE.MathUtils.clamp(rawTail, 0, 1);
  const tailShape = tail ** 3 + 3 * Math.max(0, rawTail - 1);
  const stretch = Math.max(0, along - 1);
  const compression = Math.max(0, 1 - along);
  const tailDerivative = 1.875 * tail * tail;
  const derivative = Math.max(.54, 1 + stretch * (.10 + tailDerivative) - compression * .72);
  const transverse = 1 / Math.sqrt(derivative);
  const flatten = THREE.MathUtils.clamp((cross - height) * .8 + (1 - height) * .35, -.30, .45);
  const vertical = Math.exp(-flatten * (.42 + .28 * (1 - tail)));
  const lateral = 1 / Math.sqrt(ground);
  return target.set(
    (x * transverse / vertical + bend * tailShape) * lateral,
    (y * transverse * vertical - stretch * .05 * tail * tail) * ground,
    (z + stretch * (-1.25 * tailShape + .10 * z + .06) - compression * .72 * z) * lateral,
  );
}

// A cached float texture supplies the destination expression's actual sculpt
// and normals. Indexed vertex IDs match the common spherical topology. The
// conditional avoids any vertex fetch in ordinary settled/rolling frames.
export const faceMorphVertexShader = `
  uniform sampler2D faceMorphGeometry;
  uniform int faceMorphRows;
  uniform float faceGeometryMix;
  vec3 faceMorphPosition(vec3 p) {
    if (faceGeometryMix <= .00001) return p;
    ivec2 at=ivec2(gl_VertexID % 256, gl_VertexID / 256);
    return mix(p,texelFetch(faceMorphGeometry,at,0).xyz,faceGeometryMix);
  }
  vec3 faceMorphNormal(vec3 n) {
    if (faceGeometryMix <= .00001) return n;
    ivec2 at=ivec2(gl_VertexID % 256, gl_VertexID / 256+faceMorphRows);
    return normalize(mix(n,texelFetch(faceMorphGeometry,at,0).xyz,faceGeometryMix));
  }
`;

export const faceBlendFragmentShader = `
  uniform sampler2D faceNextMap;
  uniform sampler2D faceNextSurface;
  uniform float faceSkinMix;
  uniform float faceDissolve;
  uniform vec3 liquidTint;
  vec4 faceColorSample(sampler2D original, vec2 at) {
    vec4 from=texture2D(original,at);
    if(faceSkinMix > .00001)from=mix(from,texture2D(faceNextMap,at),faceSkinMix);
    if(faceDissolve > .00001)from.rgb=mix(from.rgb,liquidTint,faceDissolve);
    return from;
  }
  vec4 faceSurfaceSample(sampler2D original, vec2 at) {
    vec4 from=texture2D(original,at);
    if(faceSkinMix > .00001)from=mix(from,texture2D(faceNextSurface,at),faceSkinMix);
    if(faceDissolve > .00001)from=mix(from,vec4(1.,.051,1.,1.),faceDissolve);
    return from;
  }
`;

export const gelVertexShader = `
  uniform mat3 gelToAxis;
  uniform mat3 gelFromAxis;
  uniform vec4 gelShape;
  uniform float gelGround;
  uniform vec2 aimShiver;
  float swayWeight(float y) {return clamp((y+.82)/1.64,0.0,1.0);}
  vec3 shiverGel(vec3 p) {
    if(dot(aimShiver,aimShiver)<.0000000001)return p;
    float t=swayWeight(p.y);
    p.xz+=aimShiver*t*t;
    return p;
  }
  bool gelIsAtRest() {
    return abs(gelShape.x - 1.0) + abs(gelShape.y - 1.0) + abs(gelShape.z - 1.0) + abs(gelShape.w) < 0.00005;
  }
  vec3 deformGelInAxis(vec3 p, float stretch, float compression, float flatten, float lateral) {
    float rawTail = (1.0 - p.z) * 0.5;
    float tail = clamp(rawTail, 0.0, 1.0);
    float tailShape = tail * tail * tail + 3.0 * max(0.0, rawTail - 1.0);
    float tailDerivative = 1.875 * tail * tail;
    float derivative = max(0.54, 1.0 + stretch * (0.10 + tailDerivative) - compression * 0.72);
    float transverse = inversesqrt(derivative);
    float vertical = exp(-flatten * (0.42 + 0.28 * (1.0 - tail)));
    return vec3(
      (p.x * transverse / vertical + gelShape.w * tailShape) * lateral,
      (p.y * transverse * vertical - stretch * 0.05 * tail * tail) * gelGround,
      (p.z + stretch * (-1.25 * tailShape + 0.10 * p.z + 0.06) - compression * 0.72 * p.z) * lateral
    );
  }
  vec3 deformGelPoint(vec3 original) {
    vec3 p = gelToAxis * original;
    float lateral = inversesqrt(gelGround);
    if (gelIsAtRest()) return gelFromAxis * shiverGel(vec3(p.x * lateral, p.y * gelGround, p.z * lateral));
    float stretch = max(0.0, gelShape.x - 1.0);
    float compression = max(0.0, 1.0 - gelShape.x);
    float flatten = clamp((gelShape.z - gelShape.y) * 0.8 + (1.0 - gelShape.y) * 0.35, -0.30, 0.45);
    return gelFromAxis * deformGelInAxis(p,stretch,compression,flatten,lateral);
  }
  vec3 deformGelNormal(vec3 p, vec3 n) {
    if (gelIsAtRest()) {
      vec3 original = gelToAxis * n;
      float lateral = sqrt(gelGround);
      vec3 adjusted=vec3(original.x*lateral,original.y/gelGround,original.z*lateral);
      if(dot(aimShiver,aimShiver)>.0000000001) {
        float y=(gelToAxis*p).y*gelGround;
        if(y>-.82&&y<.82)adjusted.y-=dot(aimShiver,adjusted.xz)*2.0*swayWeight(y)/1.64;
      }
      return normalize(gelFromAxis * adjusted);
    }
    vec3 tangent = normalize(cross(abs(n.y) < 0.9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.), n));
    vec3 bitangent = cross(n, tangent);
    float epsilon = 0.004;
    // Keep the same four finite differences and the same sculpt. Only rotate
    // the base point and tangent directions once, then evaluate in aligned
    // space; a rigid rotation commutes with the final normal cross product.
    vec3 axisPoint=gelToAxis*p;
    vec3 axisTangent=(gelToAxis*tangent)*epsilon;
    vec3 axisBitangent=(gelToAxis*bitangent)*epsilon;
    float stretch=max(0.0,gelShape.x-1.0);
    float compression=max(0.0,1.0-gelShape.x);
    float flatten=clamp((gelShape.z-gelShape.y)*0.8+(1.0-gelShape.y)*0.35,-0.30,0.45);
    float lateral=inversesqrt(gelGround);
    vec3 a=deformGelInAxis(axisPoint+axisTangent,stretch,compression,flatten,lateral)-deformGelInAxis(axisPoint-axisTangent,stretch,compression,flatten,lateral);
    vec3 b=deformGelInAxis(axisPoint+axisBitangent,stretch,compression,flatten,lateral)-deformGelInAxis(axisPoint-axisBitangent,stretch,compression,flatten,lateral);
    return normalize(gelFromAxis*cross(a,b));
  }
`;

const yAxis = new THREE.Vector3(0, 1, 0);
const alignment = new THREE.Quaternion();
const rotation = new THREE.Matrix4();

export function newGelUniforms() {
  return {
    gelToAxis: { value: new THREE.Matrix3() },
    gelFromAxis: { value: new THREE.Matrix3() },
    gelShape: { value: new THREE.Vector4(1, 1, 1, 0) },
    gelGround: { value: 1 },
    aimShiver: { value: new THREE.Vector2() },
  };
}

export function updateGelUniforms(uniforms, orientation, motion, samples, destination=null, mix=0) {
  alignment.setFromAxisAngle(yAxis, -motion.yaw).multiply(orientation);
  uniforms.gelToAxis.value.setFromMatrix4(rotation.makeRotationFromQuaternion(alignment));
  uniforms.gelFromAxis.value.copy(uniforms.gelToAxis.value).transpose();
  uniforms.gelShape.value.set(motion.along, motion.height, motion.cross, motion.bend);
  // Grounding needs only the shaped vertical component, not a fully rotated
  // and deformed Vector3 for each sample. Hoist the motion terms shared by all
  // vertices, and bypass nonlinear terms entirely in the exact rest case.
  const m=uniforms.gelToAxis.value.elements;
  const stretch=Math.max(0,motion.along-1),compression=Math.max(0,1-motion.along);
  const flatten=THREE.MathUtils.clamp((motion.cross-motion.height)*.8+(1-motion.height)*.35,-.30,.45);
  const verticalRest=stretch===0&&compression===0&&flatten===0;
  let support = 0;
  for (let i = 0; i < samples.length; i += 3) {
    let x=samples[i],y=samples[i+1],z=samples[i+2];
    if(destination&&mix>0) {x+=(destination[i]-x)*mix;y+=(destination[i+1]-y)*mix;z+=(destination[i+2]-z)*mix;}
    const axisY=m[1]*x+m[4]*y+m[7]*z;
    if(verticalRest) {support=Math.max(support,-axisY);continue;}
    const axisZ=m[2]*x+m[5]*y+m[8]*z;
    const tail=THREE.MathUtils.clamp((1-axisZ)*.5,0,1);
    const derivative=Math.max(.54,1+stretch*(.10+1.875*tail*tail)-compression*.72);
    const transverse=1/Math.sqrt(derivative);
    const vertical=Math.exp(-flatten*(.42+.28*(1-tail)));
    support=Math.max(support,-(axisY*transverse*vertical-stretch*.05*tail*tail));
  }
  // A small volume-preserving contact correction limits vertical bobbing as
  // the sculpted features roll while leaving the nonlinear response independent.
  const ground = THREE.MathUtils.clamp(.89 / support, .77, 1.12);
  uniforms.gelGround.value = ground;
  return support * ground;
}

export function gelPhysicalMaterial(base, uniforms) {
  const material = base.clone();
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = faceMorphVertexShader + gelVertexShader + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = deformGelNormal(faceMorphPosition(position), faceMorphNormal(objectNormal));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = deformGelPoint(faceMorphPosition(position));');
    const chunks=THREE.ShaderChunk;
    shader.fragmentShader=faceBlendFragmentShader+shader.fragmentShader
      .replace('#include <map_fragment>',chunks.map_fragment.replace('texture2D( map, vMapUv )','faceColorSample( map, vMapUv )'))
      .replace('#include <emissivemap_fragment>',chunks.emissivemap_fragment.replace('texture2D( emissiveMap, vEmissiveMapUv )','faceColorSample( emissiveMap, vEmissiveMapUv )'))
      .replace('#include <roughnessmap_fragment>',chunks.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )','faceSurfaceSample( roughnessMap, vRoughnessMapUv )'))
      .replace('#include <lights_physical_fragment>',chunks.lights_physical_fragment.replace('texture2D( clearcoatMap, vClearcoatMapUv )','faceSurfaceSample( clearcoatMap, vClearcoatMapUv )').replace('texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv )','faceSurfaceSample( clearcoatRoughnessMap, vClearcoatRoughnessMapUv )'))
      .replace('#include <transmission_fragment>',chunks.transmission_fragment.replace('texture2D( transmissionMap, vTransmissionMapUv )','faceSurfaceSample( transmissionMap, vTransmissionMapUv )'));
  };
  material.customProgramCacheKey = () => 'blobquake-round-gel-living-aim-loss-4';
  return material;
}
