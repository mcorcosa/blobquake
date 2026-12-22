import * as THREE from 'three';
import { evolution } from './roster.js';
import { gelPhysicalMaterial, gelVertexShader, faceMorphVertexShader, faceBlendFragmentShader, newGelUniforms } from './gel-deform.js';
import { newFaceClock, advanceFaceClock } from './living-idle.js';

const sculptedBodies = new Map();
const gelSamples = new Map();
const sculptScratch = new THREE.Vector3();
const lookUp = new THREE.Vector3(0, 1, 0);
const down = new THREE.Vector3();
const inverse = new THREE.Quaternion();
const bodyMaterials = new Map();
const sheenMaterials = new Map();
const skinMaps = new Map();
const faceCanvases = new Map();
const morphMaps = new Map();

// Plump rounded gel with a softly compressed contact surface.
export function sculptBlobPoint(value, x, y, z, result, expression = null) {
  const tier = Math.log2(value) - 1;
  const lower = Math.exp(-(((y + .51) / .43) ** 2));
  const spread = .99 + .075 * lower;
  const width = tier === 1 ? .985 : tier === 2 || tier === 3 ? 1.025 : 1;
  const height = y < -.72 ? -.84 + .1344 * ((y + 1) / .28) ** 2 : y * .98;
  const faceY = .60 * y - .80 * z;
  const faceZ = .80 * y + .60 * z;
  const frontMask = THREE.MathUtils.smoothstep(faceZ, .38, .68);
  const narrowMouth = ['smirk', 'frown', 'worry', 'grit', 'smile', 'flat', 'tiny-o'].includes(expression?.mouth);
  const mouthHeight = expression?.mouth === 'flat' ? .085 : narrowMouth ? .16 : .25;
  const mouthCenter = expression?.mouth === 'scream' || expression?.mouth === 'tiny-o' ? -.34 : -.30;
  const mouthWidth = expression?.mouth === 'tiny-o' ? .17 : .52;
  const mouthDistance = Math.hypot(x / mouthWidth, (faceY - mouthCenter) / mouthHeight);
  const mouthSocket = -.095 * Math.exp(-(mouthDistance ** 2) * 1.7);
  const lips = .046 * Math.exp(-(((mouthDistance - 1) / .25) ** 2));
  const openness = expression?.eyes[x < 0 ? 0 : 1] ?? .9;
  const eyeDistance = Math.hypot((Math.abs(x) - .40) / .29, (faceY - .225) / Math.max(.105, .225 * openness));
  const socket = -.040 * Math.exp(-(eyeDistance ** 2) * .7);
  const eyeDome = openness > .25 ? .084 * Math.max(0, 1 - eyeDistance ** 2) ** 1.25 : 0;
  const eyelid = .043 * Math.exp(-(((eyeDistance - 1.06) / .27) ** 2));
  const relief = 1 + frontMask * (mouthSocket + lips + socket + eyeDome + eyelid);
  return result.set(x * spread * width, height, z * spread / width).multiplyScalar(relief);
}

function bodyGeometry(value, reaction = 'idle') {
  const key = `${value}:${reaction}`;
  if (!sculptedBodies.has(key)) {
    const geometry = new THREE.SphereGeometry(1, 64, 40);
    const expression = expressionFor(evolution(value).personality, reaction);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      sculptBlobPoint(value, positions.getX(i), positions.getY(i), positions.getZ(i), sculptScratch, expression);
      positions.setXYZ(i, sculptScratch.x, sculptScratch.y, sculptScratch.z);
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    sculptedBodies.set(key, geometry);
  }
  return sculptedBodies.get(key);
}

export function expressionFor(personality, reaction = 'idle') {
  const base = {
    excitable: { eyes: [1, .13], brows: [-.14, -.28], arch: [9, 7], mouth: 'laugh', pupil: .18, teeth: 2 },
    sarcastic: { eyes: [.58, .77], brows: [.02, -.38], arch: [0, 18], mouth: 'smirk', pupil: .23, teeth: 1, lid: true },
    nervous: { eyes: [.96, 1.06], brows: [-.42, .35], arch: [9, 9], mouth: 'grit', pupil: .12, teeth: 2 },
    chaotic: { eyes: [1.12, .15], brows: [.42, -.42], arch: [0, 0], mouth: 'laugh', pupil: .18, teeth: 2 },
    bashful: { eyes: [.98, .93], brows: [-.22, .13], arch: [12, 12], mouth: 'smile', pupil: .37, lookY: .26, teeth: 1, lashes: true },
    boisterous: { eyes: [.13, .14], brows: [-.15, .10], arch: [13, 13], mouth: 'wide-laugh', pupil: 0, teeth: 2 },
    grumpy: { eyes: [.86, .86], brows: [.48, -.48], arch: [0, 0], mouth: 'frown', pupil: 0, teeth: 2 },
    scheming: { eyes: [.70, .83], brows: [.02, -.48], arch: [0, 21], mouth: 'smirk', pupil: -.22, teeth: 1, lid: true },
    dreamy: { eyes: [1.10, 1.02], brows: [-.20, .12], arch: [13, 13], mouth: 'tiny-o', pupil: .08, lookY: -.52, teeth: 0 },
    deadpan: { eyes: [.66, .64], brows: [-.04, -.04], arch: [0, 0], mouth: 'flat', pupil: 0, teeth: 1, lid: true },
    theatrical: { eyes: [1.16, 1.13], brows: [.18, -.35], arch: [18, 19], mouth: 'wide-laugh', pupil: 0, pupilSides: [.22, -.22], teeth: 2 },
  }[personality];
  const angry = personality === 'grumpy';
  const sarcastic = ['sarcastic', 'scheming', 'deadpan'].includes(personality);
  const accent = base.brows[0] * .18;
  switch (reaction) {
    case 'blink':
      return { ...base, eyes:personality==='boisterous'?[.42,.13]:[.13,.13], lid:false };
    case 'aim':
      return { ...base, eyes: [.9 + accent, .92 - accent], brows: [-.28 + accent, .27], lid: sarcastic, lookY: 0,
        pupilSides: null, mouth: angry ? 'grit' : 'worry', pupil: base.pupil * .4 - .18 };
    case 'roll':
      return { ...base, eyes: sarcastic ? [.70, 1.1] : [1.12 + accent, 1.03 - accent], lid: false, lookY: 0,
        pupilSides: null, brows: [-.18 + accent, .24], mouth: angry ? 'scream' : 'laugh', pupil: .12 + base.pupil * .25 };
    case 'surprise':
      return { ...base, eyes: [1.12 + accent, 1.12 - accent], brows: [-.08 + accent, .08], lid: false, lookY: 0, pupilSides: null, mouth: 'gasp', pupil: 0 };
    case 'merge':
      return { ...base, eyes: [1.02 + accent, personality === 'dreamy' ? .86 : .15], brows: [.28 + accent, -.36], lid: false, lookY: 0,
        pupilSides: null, mouth: sarcastic ? 'smirk' : 'laugh', pupil: .14 + base.pupil * .25 };
    case 'terror':
      return { ...base, eyes: [1.17 + accent, 1.17 - accent], brows: [-.34 + accent, .34], lid: false, lookY: 0, pupilSides: null, mouth: 'scream', pupil: -.05 };
    default:
      return base;
  }
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, color, width, x1, y1, x2, y2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function colorMix(a, b, amount) {
  return '#' + new THREE.Color(a).lerp(new THREE.Color(b), amount).getHexString();
}

function eye(ctx, x, y, openness, pupil, tiny, skin, { lid: halfLid, lookY = 0, lashes } = {}) {
  if (openness < .25) {
    ctx.strokeStyle = '#17203b';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 34, y + 9);
    ctx.quadraticCurveTo(x, y - 25, x + 34, y + 7);
    ctx.stroke();
    return;
  }
  const height = 43 * openness;
  const lid = ctx.createLinearGradient(0, y - height - 7, 0, y + height + 7);
  lid.addColorStop(0, colorMix(skin, '#ffffff', .24));
  lid.addColorStop(.48, skin);
  lid.addColorStop(1, colorMix(skin, '#17243a', .36));
  ellipse(ctx, x + 1, y + 3, 49, height + 7, lid);
  const socket = ctx.createLinearGradient(0, y - height, 0, y + height);
  socket.addColorStop(0, colorMix(skin, '#17243a', .78));
  socket.addColorStop(1, colorMix(skin, '#17243a', .40));
  ellipse(ctx, x + 1, y + 2, 46, height + 3, socket);
  const light = ctx.createRadialGradient(x - 13, y - 13, 5, x, y + 5, 58);
  light.addColorStop(0, '#fff9e9');
  light.addColorStop(.68, '#f3e5c4');
  light.addColorStop(1, colorMix('#bfa98a', skin, .20));
  ctx.beginPath();
  if (halfLid) {
    ctx.moveTo(x - 44, y - height * .37);
    ctx.lineTo(x + 44, y - height * .37);
    ctx.bezierCurveTo(x + 42, y + height * 1.15, x - 42, y + height * 1.15, x - 44, y - height * .37);
    ctx.closePath();
  } else ctx.ellipse(x, y, 44, height, 0, 0, Math.PI * 2);
  ctx.fillStyle = light;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const pupilX = x + pupil * 43;
  const pupilY = y + lookY * height + (halfLid ? -5 : tiny ? 2 : 5);
  const pupilRadius = tiny ? 12 : 19;
  ellipse(ctx, pupilX, pupilY, pupilRadius, Math.min(height - 2, pupilRadius + 1), '#0a1427');
  ellipse(ctx, pupilX - 6, pupilY - 6, 4, 4, '#fff9e6');
  ctx.restore();
  if (halfLid) line(ctx, colorMix(skin, '#11172b', .87), 8, x - 43, y - height * .37, x + 43, y - height * .37);
  if (lashes && !halfLid) {
    line(ctx, '#44213e', 5, x + 34, y - height * .62, x + 47, y - height * .82);
    line(ctx, '#44213e', 4, x + 40, y - height * .30, x + 50, y - height * .37);
  }
}

function mouthPath(ctx, shape) {
  ctx.beginPath();
  if (shape === 'laugh' || shape === 'wide-laugh') {
    const side = shape === 'wide-laugh' ? 35 : 48;
    ctx.moveTo(side, 137);
    ctx.quadraticCurveTo(124, 164, 256 - side, 132);
    ctx.bezierCurveTo(253 - side, 207, 183, 238, 128, 239);
    ctx.bezierCurveTo(75, 235, side + 1, 201, side, 137);
  } else if (shape === 'smirk') {
    ctx.moveTo(57, 178);
    ctx.quadraticCurveTo(150, 185, 202, 136);
    ctx.bezierCurveTo(211, 205, 132, 239, 75, 208);
    ctx.quadraticCurveTo(61, 199, 57, 178);
  } else if (shape === 'frown') {
    ctx.moveTo(47, 215);
    ctx.bezierCurveTo(64, 151, 185, 147, 209, 214);
    ctx.quadraticCurveTo(130, 195, 47, 215);
  } else if (shape === 'worry' || shape === 'grit') {
    ctx.moveTo(76, 182);
    ctx.quadraticCurveTo(128, 159, 180, 181);
    ctx.quadraticCurveTo(188, 208, 128, 203);
    ctx.quadraticCurveTo(68, 208, 76, 182);
  } else if (shape === 'smile') {
    ctx.moveTo(58, 181);
    ctx.quadraticCurveTo(135, 205, 199, 170);
    ctx.quadraticCurveTo(165, 217, 101, 209);
    ctx.quadraticCurveTo(72, 203, 58, 181);
  } else if (shape === 'flat') {
    ctx.moveTo(58, 189);
    ctx.lineTo(198, 180);
    ctx.lineTo(197, 194);
    ctx.quadraticCurveTo(127, 198, 58, 195);
  } else if (shape === 'tiny-o') {
    ctx.ellipse(128, 192, 13, 19, 0, 0, Math.PI * 2);
  } else {
    const height = shape === 'scream' ? 45 : 35;
    ctx.ellipse(128, shape === 'scream' ? 193 : 184, shape === 'scream' ? 53 : 39, height, 0, 0, Math.PI * 2);
  }
  ctx.closePath();
}

function drawMouth(ctx, spec, skin) {
  mouthPath(ctx, spec.mouth);
  const lip = ctx.createLinearGradient(0, 130, 0, 243);
  lip.addColorStop(0, colorMix(skin, '#fff3da', .30));
  lip.addColorStop(.40, skin);
  lip.addColorStop(1, colorMix(skin, '#201934', .40));
  ctx.strokeStyle = lip;
  ctx.lineWidth = 13;
  ctx.stroke();
  const cavity = ctx.createLinearGradient(0, 130, 0, 240);
  cavity.addColorStop(0, colorMix('#10091d', skin, .025));
  cavity.addColorStop(.57, colorMix('#301026', skin, .045));
  cavity.addColorStop(1, '#661e39');
  ctx.fillStyle = cavity;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const tongue = ctx.createLinearGradient(0, 198, 0, 243);
  tongue.addColorStop(0, '#ff7381');
  tongue.addColorStop(1, '#b91f50');
  ellipse(ctx, 128, 236, 65, 36, tongue);
  const smallTooth = ['smile', 'flat', 'smirk'].includes(spec.mouth);
  const teethY = smallTooth ? (spec.mouth === 'flat' ? 175 : 179) : spec.mouth === 'frown' ? 176 : spec.mouth === 'worry' || spec.mouth === 'grit' ? 168 : 140;
  const teethX = spec.teeth === 1 ? [smallTooth ? 153 : 134] : [92, 136];
  if (spec.teeth > 0 && !['gasp', 'tiny-o'].includes(spec.mouth)) {
    ctx.fillStyle = '#fff4db';
    for (const x of teethX) {
      ctx.beginPath();
      ctx.roundRect(x, teethY, smallTooth ? 23 : 31, smallTooth ? 23 : spec.mouth === 'grit' ? 30 : 35, 6);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawFace(value, reaction = 'idle') {
  const key = value + ':' + reaction;
  if (faceCanvases.has(key)) return faceCanvases.get(key);
  const blob = evolution(value);
  const spec = expressionFor(blob.personality, reaction);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  // Every face is read back into its rolling-body skin. Keep this small source
  // canvas CPU-backed so reading pixels never waits for the ongoing WebGL pass.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tiny = reaction === 'terror' || reaction === 'surprise';
  eye(ctx, 67, 83, spec.eyes[0], spec.pupilSides?.[0] ?? spec.pupil, tiny, blob.color, spec);
  eye(ctx, 189, 83, spec.eyes[1], spec.pupilSides?.[1] ?? spec.pupil, tiny, blob.color, spec);
  for (const [i, x] of [67, 189].entries()) {
    const slope = spec.brows[i] * 43;
    for (const [width, tint, offset] of [[17, colorMix(blob.color, '#0a1427', .78), 0], [9, '#161225', -2]]) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 34, 26 - slope + offset);
      ctx.quadraticCurveTo(x, 26 - (spec.arch?.[i] ?? 0) + offset, x + 34, 26 + slope + offset);
      ctx.stroke();
    }
  }
  drawMouth(ctx, spec, blob.color);
  faceCanvases.set(key, canvas);
  return canvas;
}

// Project facial pigments onto the same spherical skin UVs used by the gel.
// The packed material map controls transmission (red) and roughness (green):
// the eyes and mouth are pigmented recesses within the continuous glossy body.
const skinWidth = 512, skinHeight = 256;
const faceProjection = new Int32Array(skinWidth * skinHeight).fill(-1);
for (let row = 0; row < skinHeight; row++) {
  const theta = (row + .5) / skinHeight * Math.PI;
  const y = Math.cos(theta), radius = Math.sin(theta);
  for (let column = 0; column < skinWidth; column++) {
    const phi = (column + .5) / skinWidth * Math.PI * 2;
    const x = -Math.cos(phi) * radius, z = Math.sin(phi) * radius;
    if (.80 * y + .60 * z <= 0) continue;
    const u = (x / .82 + 1) * .5;
    const v = (1 - (.60 * y - .80 * z) / .64) * .5;
    if (u >= 0 && u < 1 && v >= 0 && v < 1) {
      faceProjection[row * skinWidth + column] = (Math.floor(v * 256) * 256 + Math.floor(u * 256)) * 4;
    }
  }
}

function skinTextures(value, reaction) {
  const key = value + ':' + reaction;
  if (!skinMaps.has(key)) {
    const blob = evolution(value);
    const base = '#' + new THREE.Color(blob.color).multiplyScalar(.88).getHexString();
    const rgb = [1, 3, 5].map(i => parseInt(base.slice(i, i + 2), 16));
    const pixels = drawFace(value, reaction).getContext('2d').getImageData(0, 0, 256, 256).data;
    const stride=reaction==='blink'?2:1,width=skinWidth/stride,height=skinHeight/stride;
    const colors = new Uint8ClampedArray(width * height * 4);
    const materials = new Uint8ClampedArray(colors.length);
    // Data textures accept the exact packed bytes directly, with no intermediate
    // canvases, uploads or readbacks. Reverse rows to retain CanvasTexture UVs.
    for (let row=0; row<height; row++) {
      for (let column=0; column<width; column++) {
        const source = faceProjection[(row*stride+stride-1)*skinWidth+column*stride+stride-1];
        const dest = ((height-1-row)*width+column)*4;
        const amount = source < 0 ? 0 : pixels[source + 3] / 255;
        for (let channel = 0; channel < 3; channel++) {
          colors[dest + channel] = amount ? rgb[channel] * (1 - amount) + pixels[source + channel] * amount : rgb[channel];
        }
        colors[dest + 3] = 255;
        materials[dest] = 255 - 227 * amount;
        materials[dest + 1] = 13 + 125 * amount;
        materials[dest + 2] = materials[dest + 3] = 255;
      }
    }
    const texture = bytes => {
      const result=new THREE.DataTexture(new Uint8Array(bytes.buffer),width,height,THREE.RGBAFormat);
      result.magFilter=THREE.LinearFilter;
      result.minFilter=THREE.LinearMipmapLinearFilter;
      result.generateMipmaps=true;
      result.needsUpdate=true;
      return result;
    };
    const map = texture(colors);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const surfaceMap = texture(materials);
    skinMaps.set(key, { map, surfaceMap });
  }
  return skinMaps.get(key);
}

function bodyMaterial(value, reaction = 'idle') {
  if (!bodyMaterials.has(value)) {
    const { color, finish } = evolution(value);
    const { map, surfaceMap } = skinTextures(value, reaction);
    bodyMaterials.set(value, new THREE.MeshPhysicalMaterial({
      color: '#ffffff', map, roughness: 1, roughnessMap: surfaceMap,
      transmissionMap: surfaceMap, metalness: 0, clearcoat: 1, clearcoatMap: surfaceMap,
      clearcoatRoughness: .75, clearcoatRoughnessMap: surfaceMap,
      transmission: finish === 'smoked' ? .68 : .82, thickness: finish === 'smoked' ? 1.0 : .84, ior: 1.41,
      attenuationColor: color, attenuationDistance: finish === 'smoked' ? .34 : .60,
      emissive: finish==='opal'?'#c9b9ee':finish==='smoked'?'#c9b4e8':'#ffffff', emissiveMap: map, emissiveIntensity: .33, envMapIntensity: 1.12,
      specularIntensity: .80,
    }));
  }
  return bodyMaterials.get(value);
}

// Driven by the current rendered radius, so the light grows with the gel
// during the merge animation as well as across the eleven physical tiers.
export function blobLighting(radius, pressure = 0) {
  const size=THREE.MathUtils.clamp((radius-.36)/.78,0,1);
  return {
    bodyEmission:.33+.38*size+.14*pressure,
    gelGlow:.16+.54*size+.36*pressure,
    floorOpacity:Math.min(.94,.30+.55*size+.16*pressure),
    floorDiameter:radius*(3.25+1.05*size)*(1+.08*pressure),
  };
}

function sheenMaterial(value, reaction = 'idle') {
  if (!sheenMaterials.has(value)) {
    const { color, light, finish } = evolution(value);
    const coreTint = new THREE.Color(color);
    if (finish !== 'smoked') coreTint.multiplyScalar(Math.min(1.65, 1.10 / Math.max(coreTint.r, coreTint.g, coreTint.b)));
    sheenMaterials.set(value, new THREE.ShaderMaterial({
      uniforms: {
        tint: { value: new THREE.Color(light) },
        coreTint: { value: coreTint },
        skinSurface: { value: skinTextures(value, reaction).surfaceMap },
        finishKind: { value: { opal: 1, smoked: 2, cosmic: 3 }[finish] ?? 0 },
        gelGlow: { value: .16 },
        ghostAlpha: { value: 1 },
        wildGel: { value: 0 },
        wildTime: { value: 0 },
        evolutionPressure: { value: 0 },
        evolutionTime: { value: 0 },
        evolutionSeed: { value: 0 },
      },
      vertexShader: faceMorphVertexShader + gelVertexShader + `
        varying vec3 surfaceNormal;
        varying vec3 eyeDirection;
        varying vec2 skinUV;
        varying vec3 localGel;
        void main() {
          vec3 shaped=faceMorphPosition(position);
          vec4 positionView = modelViewMatrix * vec4(deformGelPoint(shaped), 1.0);
          surfaceNormal = normalize(normalMatrix * deformGelNormal(shaped, faceMorphNormal(normal)));
          eyeDirection = -positionView.xyz;
          skinUV = uv;
          localGel = shaped;
          gl_Position = projectionMatrix * positionView;
        }`,
      fragmentShader: faceBlendFragmentShader + `
        uniform float ghostAlpha;
        uniform vec3 tint;
        uniform vec3 coreTint;
        uniform sampler2D skinSurface;
        uniform float finishKind;
        uniform float gelGlow;
        uniform float wildGel;
        uniform float wildTime;
        uniform float evolutionPressure;
        uniform float evolutionTime;
        uniform float evolutionSeed;
        varying vec3 surfaceNormal;
        varying vec3 eyeDirection;
        varying vec2 skinUV;
        varying vec3 localGel;
        float square(float x) { return x * x; }
        void main() {
          vec3 n = normalize(surfaceNormal);
          vec3 eye = normalize(eyeDirection);
          float facing = clamp(dot(n, eye), 0.0, 1.0);
          float rim = smoothstep(.28, .77, 1.0 - facing) * smoothstep(.02, .16, facing);
          float edge = exp(-square((facing - .21) * 7.2)) * smoothstep(.025, .14, facing);
          float lower = smoothstep(.12, .80, -n.y);
          // A rich saturated interior with a luminous, refracted-looking rim
          // and warm underside. The real physical transmissive skin remains beneath.
          float upper = smoothstep(-.25, .80, n.y);
          vec3 jewel = coreTint * (.83 + .18 * upper + .32 * rim + .39 * lower);
          vec3 brilliant = mix(coreTint * 1.30, tint, .16 + .22 * lower);
          jewel = mix(jewel, brilliant, clamp(rim * .75 + lower * .54, 0.0, 1.0));
          vec3 hotEdge = mix(coreTint * 1.52, tint, .23 + .20 * lower);
          jewel = mix(jewel, hotEdge, edge * (.76 + lower * .21));
          if (finishKind == 1.0) {
            // Pearly lavender, cool mint and warm iridescence at the edge.
            vec3 pearl = mix(vec3(.83, .67, 1.0), vec3(.76, 1.0, .94), smoothstep(-.7, .8, n.x + n.y * .45));
            pearl = mix(pearl, vec3(1.0, .91, .61), edge * lower * .60);
            jewel = mix(jewel, pearl, .58);
          } else if (finishKind == 2.0) {
            // Keep the smoked center dark and the amethyst rim legible.
            jewel = mix(coreTint * (.65 + upper * .55), tint, clamp(rim * .28 + edge * .30 + lower * .10, 0.0, .68));
          } else if (finishKind == 3.0) {
            // Body-local flowing energy rolls with the translucent shell.
            vec3 globe = normalize(localGel);
            // A single wavy loop twists around the face and continues around the back.
            // Its thickness and glow fluctuate along the loop, with a short stray filament.
            float u = globe.x;
            float v = dot(globe.yz, vec2(.60, -.80));
            float w = dot(globe.yz, vec2(.80, .60));
            float flow = -.82 + 1.08 * u * u + .21 * u + .12 * sin(u * 4.8 + w * 2.7) + .20 * (1.0 - w);
            float curve = v - flow;
            float width = .075 + .12 * smoothstep(-.75, .7, sin(u * 6.0 - w * 4.0));
            float ribbon = exp(-square(curve / width));
            float mist = exp(-square(curve / (width * 2.4)));
            float filament = exp(-square((curve - .15 - .07 * sin(u * 8.0)) / .036)) * smoothstep(.1, .6, sin(u * 5.0 + w * 2.0));
            float curl = exp(-square((v - .58 - .25 * sin(u * 5.0 - w * 2.0)) / .085)) * smoothstep(.05, .6, -u) * smoothstep(.0, .6, w);
            float energy = clamp(mist * .29 + ribbon * .77 + filament * .24 + curl * .65, 0.0, 1.0);
            jewel = mix(jewel, vec3(.66, 1.0, .018), energy);
            jewel = mix(jewel, vec3(.94, 1.0, .42), ribbon * smoothstep(.35, .9, sin(u * 15.0 + w * 6.0)) * .39);
          }
          if (finishKind == 2.0) {
            jewel += tint * gelGlow * (rim * .30 + edge * .22 + lower * .09);
          } else if (finishKind == 1.0) {
            jewel += tint * gelGlow * (.055 + rim * .10 + lower * .09);
          } else {
            jewel += coreTint * gelGlow * (.18 + rim * .22 + lower * .21);
          }
          if (evolutionPressure > .00001 && wildGel < .5) {
            // An absorbed Ultimate leaves softly flowing, body-local gel
            // currents in the existing pigment, without Wild's rainbow.
            vec3 p = normalize(localGel);
            float flow = p.y + .32*p.x*p.z + .17*sin(p.x*3.3+p.z*2.6+evolutionTime*.44);
            float phase = 9.2*flow + p.x*1.7 - evolutionTime*.72 + evolutionSeed;
            float veil = smoothstep(.42,.94,.5+.5*cos(phase));
            float depth = smoothstep(.25,.87,.5+.5*cos(phase+.95));
            float strength = sqrt(evolutionPressure) * (finishKind == 2.0 || finishKind == 3.0 ? .64 : 1.0);
            jewel *= 1.0 - .32*strength*(1.0-depth);
            jewel = mix(jewel,tint,.23*strength*veil*(.68+.32*rim));
            jewel += coreTint*.075*strength*depth;
          }
          if (wildGel > .5) {
            // A luminous flowing spectrum in body-local space, using the same
            // face surface mask and deforming geometry as every ordinary blob.
            vec3 p = normalize(localGel);
            float hue = .5 + atan(p.y + .001, p.x + .001) / 6.283185
              + p.z * .37 + .10 * sin(p.x * 5.0 + p.z * 3.0) + wildTime * .13;
            vec3 rainbow = clamp(abs(mod(hue * 6.0 + vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0);
            rainbow = mix(vec3(.12), rainbow, .92);
            jewel = rainbow * (.94 + rim * .48 + lower * .32) + vec3(.12 + edge * .29);
          }
          // Narrow diagonal softbox streaks stay near the upper/side shoulders.
          vec2 h = n.xy - vec2(-.52, .68);
          float leftWet = exp(-square((h.x + h.y * .52) * 4.5) - square((h.y - h.x * .50) * 10.0));
          float shoulderSoft = exp(-square((n.x + .45) * 4.0) - square((n.y - .73) * 6.0));
          float rightWet = exp(-square((n.x - .73) * 13.0) - square((n.y - .23) * 6.0));
          vec2 rimDirection = n.xy / max(.001, length(n.xy));
          float bottomCrescent = exp(-square((facing - .32) * 9.0)) * smoothstep(.70, .95, dot(rimDirection, normalize(vec2(.12, -.98))));
          float crescent = exp(-square((facing - .43) * 12.0)) * smoothstep(.72, .95, dot(rimDirection, normalize(vec2(-.66, .75))));
          float catchLight = exp(-square((facing - .24) * 17.0)) * smoothstep(.92, .99, dot(rimDirection, normalize(vec2(.83, -.56))));
          float clearShoulder = smoothstep(.07, .27, facing);
          float wet = clamp((leftWet * 1.05 + shoulderSoft * .33 + rightWet * .68 + bottomCrescent * .60 + crescent * 1.04 + catchLight * .84) * clearShoulder, 0.0, 1.0);
          float pigment = smoothstep(.055, .75, 1.0 - faceSurfaceSample(skinSurface, skinUV).r);
          float bareGel = 1.0 - pigment;
          wet *= bareGel * bareGel;
          vec3 lightColor = mix(jewel, vec3(1.0, .98, .93), wet * .95);
          float amount = bareGel * clamp((finishKind == 2.0 ? .79 : .65) + rim * .22 + lower * .12 + edge * .12 + wet * .42, 0.0, .97);
          if (wildGel > .5) amount = bareGel * clamp(.90 + rim * .07 + wet * .08, 0.0, .98);
          gl_FragColor = vec4(lightColor, amount * ghostAlpha);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, toneMapped: false,
    }));
  }
  return sheenMaterials.get(value);
}

function supportSamples(value, reaction = 'idle') {
  const key = `${value}:${reaction}`;
  if (!gelSamples.has(key)) {
    const samples = [];
    const data = bodyGeometry(value,reaction).attributes.position.array;
    for (let i = 0; i < data.length; i += 9) samples.push(data[i], data[i + 1], data[i + 2]);
    gelSamples.set(key, new Float32Array(samples));
  }
  return gelSamples.get(key);
}

function morphologyTexture(value,reaction) {
  const key=`${value}:${reaction}`;
  if(!morphMaps.has(key)) {
    const {position,normal}=bodyGeometry(value,reaction).attributes;
    const rows=Math.ceil(position.count/256),data=new Float32Array(256*rows*2*4);
    for(let i=0;i<position.count;i++) {
      const p=i*4,n=(rows*256+i)*4;
      data[p]=position.getX(i);data[p+1]=position.getY(i);data[p+2]=position.getZ(i);
      data[n]=normal.getX(i);data[n+1]=normal.getY(i);data[n+2]=normal.getZ(i);
    }
    const texture=new THREE.DataTexture(data,256,rows*2,THREE.RGBAFormat,THREE.FloatType);
    texture.magFilter=texture.minFilter=THREE.NearestFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
    morphMaps.set(key,{texture,rows});
  }
  return morphMaps.get(key);
}
const geometryReaction = reaction => reaction==='blink'?'idle':reaction;

export function createBlobMesh(value, reaction = 'idle') {
  const rolling = new THREE.Group();
  const skin = skinTextures(value,reaction);
  const uniforms = {...newGelUniforms(),faceNextMap:{value:skin.map},faceNextSurface:{value:skin.surfaceMap},
    faceSkinMix:{value:0},faceMorphGeometry:{value:null},faceMorphRows:{value:0},faceGeometryMix:{value:0},
    faceDissolve:{value:0},liquidTint:{value:new THREE.Color(evolution(value).color).multiplyScalar(.88)}};
  const material = gelPhysicalMaterial(bodyMaterial(value,reaction), uniforms);
  const sheenSkin = sheenMaterial(value,reaction).clone();
  // ShaderMaterial.clone clones texture uniforms too. Use the same cached map
  // rather than uploading an otherwise identical private texture per creature.
  sheenSkin.uniforms.skinSurface.value=skin.surfaceMap;
  applySkinMaps(material,skin);
  Object.assign(sheenSkin.uniforms, uniforms);
  const geometry = bodyGeometry(value,reaction);
  const face = new THREE.Mesh(geometry, material);
  rolling.add(face);
  const sheen = new THREE.Mesh(geometry, sheenSkin);
  sheen.scale.setScalar(1.007);
  sheen.renderOrder = 1;
  rolling.add(sheen);
  // The GPU warp can extend beyond static geometry bounds near a cushion.
  for (const mesh of rolling.children) mesh.frustumCulled = false;
  return {
    rolling, face, sheen, expression: reaction, faceClock:newFaceClock(reaction), uniforms, samples: supportSamples(value,reaction), targetSamples:null, faceGeometryBlend:0,
    materials: [material, sheenSkin],
  };
}

function applySkinMaps(material,{map,surfaceMap}) {
  material.map=map;
  material.emissiveMap=map;
  material.roughnessMap=surfaceMap;
  material.transmissionMap=surfaceMap;
  material.clearcoatMap=surfaceMap;
  material.clearcoatRoughnessMap=surfaceMap;
}

export function updateBlobFace(meshes,value,reaction,dt=0,ready=()=>true) {
  const clock=meshes.faceClock,previousSource=clock.source,previousTarget=clock.target;
  advanceFaceClock(clock,reaction,dt,ready);
  let geometryChanged=false;
  if(clock.source!==previousSource) {
    const skin=skinTextures(value,clock.source);
    applySkinMaps(meshes.face.material,skin);
    meshes.sheen.material.uniforms.skinSurface.value=skin.surfaceMap;
    const pose=geometryReaction(clock.source);
    if(pose!==geometryReaction(previousSource)) {
      meshes.face.geometry=meshes.sheen.geometry=bodyGeometry(value,pose);
      meshes.samples=supportSamples(value,pose);geometryChanged=true;
    }
    meshes.expression=clock.source;
  }
  if(clock.target!==previousTarget||clock.source!==previousSource) {
    const target=clock.target??clock.source,skin=skinTextures(value,target);
    meshes.uniforms.faceNextMap.value=skin.map;meshes.uniforms.faceNextSurface.value=skin.surfaceMap;
    meshes.targetSamples=null;
    if(geometryReaction(target)!==geometryReaction(clock.source)) {
      const morph=morphologyTexture(value,geometryReaction(target));
      meshes.uniforms.faceMorphGeometry.value=morph.texture;meshes.uniforms.faceMorphRows.value=morph.rows;
      meshes.targetSamples=supportSamples(value,geometryReaction(target));
    }
  }
  meshes.uniforms.faceSkinMix.value=clock.mix;
  const blend=meshes.targetSamples?clock.mix:0;
  const changed=geometryChanged||blend!==meshes.faceGeometryBlend;
  meshes.faceGeometryBlend=blend;meshes.uniforms.faceGeometryMix.value=blend;
  return changed;
}

// Small, independently scheduled CPU/GPU preparation steps. Rendering can
// still build any unexpected expression synchronously through the same caches.
export function prepareBlobSkin(value,reaction,stage,renderer) {
  if(stage===0) skinTextures(value,reaction);
  else if(stage===1) {if(reaction!=='blink')supportSamples(value,reaction);}
  else if(stage===4) {if(reaction!=='blink')renderer.initTexture(morphologyTexture(value,reaction).texture);}
  else {
    const skin=skinTextures(value,reaction);
    renderer.initTexture(stage===2?skin.map:skin.surfaceMap);
  }
}

export function availableBlobPreparationStage(value,reaction) {
  const key=`${value}:${reaction}`;
  if(!skinMaps.has(key)) return 0;
  return reaction==='blink'||gelSamples.has(key)?2:1;
}

export function likelyBlobSkins(game) {
  if(game.phase!=='ready') return [];
  const current=game.currentBall;
  if(!current) return [];
  const shooter=current.value;
  const counts=new Map();
  for(const ball of game.balls) counts.set(ball.value,(counts.get(ball.value)??0)+1);
  if (game.wildBall) {
    const targets=game.balls.filter(b=>b!==current && b.value<2048)
      .map(b=>({value:b.value,gap:Math.hypot(b.x-current.x,b.z-current.z)-b.radius}))
      .sort((a,b)=>a.gap-b.gap);
    const results=[...new Set(targets.map(b=>b.value*2))];
    const plan=[[shooter,'aim'],[shooter,'roll'],...results.slice(0,5).map(v=>[v,'merge'])];
    if(results.length) plan.push([results[0],'idle']);
    return plan.slice(0,8);
  }
  const eligible=value=>value<2048&&((counts.get(value)??0)>=2 || ((counts.get(value)??0)>0&&value===game.nextValue));
  if(game.balls.length>=12) {
    // A dense board can merge several pairs during one physics tick. Rank
    // actual nearby equal pairs, and prepare their merge faces before idle
    // variants. Keep the same eight-reaction budget as the sparse planner.
    const gaps=new Map();
    for(let i=0;i<game.balls.length;i++) for(let j=i+1;j<game.balls.length;j++) {
      const a=game.balls[i],b=game.balls[j];
      if(a.value!==b.value||a.value>=2048) continue;
      const gap=Math.hypot(a.x-b.x,a.z-b.z)-a.radius-b.radius;
      gaps.set(a.value,Math.min(gaps.get(a.value)??Infinity,gap));
    }
    const ordered=[...gaps.keys()].sort((a,b)=>gaps.get(a)-gaps.get(b));
    if(eligible(shooter)) ordered.unshift(shooter);
    const results=[...new Set(ordered.filter(eligible).map(v=>v*2))];
    // An already-present higher tier can absorb one of these results before
    // the first frame; prioritize the highest plausible extra chain face.
    const chain=results.filter(v=>v<2048&&counts.has(v)&&!results.includes(v*2)).sort((a,b)=>b-a)[0];
    if(chain) results.splice(Math.min(5,results.length),0,chain*2);
    const plan=results.slice(0,7).map(v=>[v,'merge']);
    plan.push([shooter,'aim'],[shooter,'roll']);
    if(results.length) plan.push([results[0],'idle']);
    return plan.slice(0,8);
  }
  const result=[shooter,...counts.keys()].find(eligible);
  const first=result===undefined?null:result*2;
  const chain=first&&first<2048&&counts.has(first)?first*2:null;
  const plan=[];
  if(first) plan.push([first,'merge'],[first,'idle']);
  plan.push([shooter,'aim'],[shooter,'roll']);
  if(chain) plan.push([chain,'merge'],[chain,'idle']);
  if(first) plan.push([first,'roll']);
  plan.push([shooter,'surprise'],[game.nextValue,'aim'],[game.nextValue,'roll']);
  return [...new Map(plan.map(item=>[item.join(':'),item])).values()].slice(0,8);
}

export function disposeBlobMesh(meshes) {
  for (const material of meshes.materials) material.dispose();
}

export function uprightOrientation(ball, cameraPosition) {
  const yaw = Math.atan2(cameraPosition.x - ball.x, cameraPosition.z - ball.z);
  return new THREE.Quaternion().setFromAxisAngle(lookUp, yaw);
}

// The rounded sculpt's support in world-down direction.
export function blobSupport(value, orientation) {
  down.set(0, -1, 0).applyQuaternion(inverse.copy(orientation).invert());
  const positions = bodyGeometry(value).attributes.position.array;
  let support = 0;
  for (let i = 0; i < positions.length; i += 3) {
    support = Math.max(support, down.x * positions[i] + down.y * positions[i + 1] + down.z * positions[i + 2]);
  }
  return support;
}

// Offline assets are cut from actual game-engine renders (see the portrait
// baker). No extra WebGL context, readback or face generation at HUD time.
const atlasCellSize=256;
const portraitAtlases=[
  {url:new URL('./blob-portraits.webp',import.meta.url),image:null,ready:false,failed:false},
  {url:new URL('./blob-portraits-evolved.webp',import.meta.url),image:null,ready:false,failed:false},
];
const pendingPortraits=new Map();

export function portraitAtlasCell(value,sticker=false) {
  const index=Math.max(0,Math.min(10,Math.log2(value)-1))+(sticker?12:0);
  return {x:index%6*atlasCellSize,y:Math.floor(index/6)*atlasCellSize,size:atlasCellSize};
}

export function portraitEvolutionBlend(stage=0) {
  return Math.max(0,Math.min(1,(1-.875**stage)/(1-.875**6)));
}

function paintPortrait(canvas,options) {
  const {value,revealed,sticker,stage}=options;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const base=portraitAtlases[0],boosted=portraitAtlases[1];
  if(!revealed||!base.ready) {
    ctx.save();ctx.scale(canvas.width/112,canvas.height/112);
    ellipse(ctx,56,56.5,42,41.5,'#71537e');ctx.restore();
    return;
  }
  const {x,y,size}=portraitAtlasCell(value,sticker);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(base.image,x,y,size,size,0,0,canvas.width,canvas.height);
  if(stage>0&&boosted.ready) {
    ctx.save();ctx.globalAlpha=portraitEvolutionBlend(stage);
    ctx.drawImage(boosted.image,x,y,size,size,0,0,canvas.width,canvas.height);ctx.restore();
  }
}

function portraitNeedsAtlas(options) {
  const [base,boosted]=portraitAtlases;
  return options.revealed&&(!base.ready&&!base.failed||options.stage>0&&!boosted.ready&&!boosted.failed);
}

function repaintWaitingPortraits() {
  // The pending slot stores only its latest requested value/stage. A swap,
  // concealed tracker or restart invalidates the older pending draw.
  for(const [canvas,options] of pendingPortraits) {
    paintPortrait(canvas,options);
    if(!portraitNeedsAtlas(options))pendingPortraits.delete(canvas);
  }
}

function preparePortraitAtlas(index) {
  const atlas=portraitAtlases[index];
  if(atlas.image||typeof Image==='undefined')return;
  const image=new Image();atlas.image=image;
  image.onload=()=>{
    const finish=()=>{atlas.ready=true;repaintWaitingPortraits();};
    if(image.decode)image.decode().then(finish,finish);else finish();
  };
  image.onerror=()=>{atlas.failed=true;repaintWaitingPortraits();};
  image.src=atlas.url.href;
}

// Start the modest base atlas decode while the existing scene starts up.
preparePortraitAtlas(0);

export function drawBlobIcon(canvas,value,{revealed=true,sticker=false,stage=0}={}) {
  const options={value,revealed,sticker,stage};
  canvas.width=canvas.height=sticker?336:112;
  pendingPortraits.delete(canvas);
  if(revealed){preparePortraitAtlas(0);if(stage>0)preparePortraitAtlas(1);}
  paintPortrait(canvas,options);
  if(portraitNeedsAtlas(options)&&typeof Image!=='undefined')pendingPortraits.set(canvas,options);
}