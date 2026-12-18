import { Color, SRGBColorSpace, Vector3 } from 'three'
import { apexHeight, burst, cycleSeconds, firstSweep, forceRgb, lift, random, shot, sweepSeconds } from './opening'

// Hue scores in degrees: curtain, upper sky, tree shadows, filaments,
// ribbon, crown, ice. Keep the two luminous silhouettes on opposing arcs.
const looks = [
  [164, 247, 232, 187,  24,  42, 182],
  [334, 260, 213, 171, 349,  22, 335],
  [261, 209, 210, 155, 331,  15, 228],
  [142, 198, 184, 141, 312, 340, 172],
  [192, 272, 266, 218,  42,  48, 206],
  [288, 221, 256, 235,  48,  56, 264],
  [142, 190, 243, 263,  56,  48, 212],
  [215, 304, 258, 292, 136, 155, 278],
  [178, 247, 278, 316, 157, 172, 178],
  [253, 332, 295, 339, 178, 189, 330],
  [ 17, 310, 349,  22, 201, 178,  25],
  [302, 230,  12,  41, 214, 194, 285],
  [192, 147, 318,   2, 175, 200, 182],
  [ 35, 330, 216, 212,  30,  40,  20],
  [224, 174,  14,  54, 226, 193, 205],
  [324, 267, 185, 125, 304, 345, 340],
  [ 18, 259, 242, 272,  93,  61, 303],
  [108, 223, 315, 349, 188, 202, 218],
  [ 47, 211, 212, 171, 337,  21,  36],
  [278, 186,  26,  61, 242, 190, 260],
]

// sRGB saturation and lightness, then a linear luminance ceiling per role.
const tones = [
  [0.91, 0.61, 0.73], [0.86, 0.59, 0.38], [0.77, 0.49, 0.12],
  [0.90, 0.70, 0.71], [0.94, 0.65, 0.48], [0.94, 0.84, 0.84], [0.83, 0.87, 0.86],
]
const hue = (c: Color) => 360 * c.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).h
const gap = (a: number, b: number) => Math.abs((a - b + 540) % 360 - 180)

function palette(last?: Color[], before?: Color[]) {
  const drift = random() * 12 - 6
  let pool = looks
  if (last) {
    const sky = hue(last[0]), tree = hue(last[3]), ribbon = hue(last[4])
    // Reject near-repeats AND near-antipodal crossfades that would turn
    // both shapes grey halfway through the linear-light sweep.
    const matches = looks.filter(row => {
      const inner = gap(row[3] + drift, tree), outer = gap(row[4] + drift, ribbon)
      return gap(row[0] + drift, sky) >= 46 && inner >= 35 && inner <= 114
        && outer >= 23 && outer <= 121
    })
    pool = matches.length ? matches : looks.filter(row => gap(row[0] + drift, sky) >= 46)
    if (before) {
      const fresh = pool.filter(row => gap(row[0], hue(before[0])) > 18 || gap(row[3], hue(before[3])) > 18)
      if (fresh.length) pool = fresh
    }
  }
  const row = pool[Math.floor(random() * pool.length)]
  return row.map((degrees, i) => {
    const [s, l, ceiling] = tones[i]
    const h = (degrees + drift + random() * 3 - 1.5) / 360
    const c = new Color().setHSL(h, s + random() * 0.06 - 0.03, l + random() * 0.036 - 0.018, SRGBColorSpace)
    const luminance = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
    return c.multiplyScalar(Math.min(1, ceiling / luminance))
  })
}

const modes = { skip: 0, firefly: 1, meteor: 2, vortex: 3 }
const seven = (points: Vector3[]) => Array.from({ length: 7 }, (_, i) => points[i] ?? new Vector3())
const rgbChance = 0.28

export function lighting() {
  const initial = palette()
  const rgb = forceRgb || random() < rgbChance ? 1 : 0
  return {
    uTime: { value: 0 }, uHeight: { value: 1 }, uDpr: { value: 1 }, uWidth: { value: 1 },
    // Pad the GPU arrays, leaving the authored contacts and their times untouched.
    uHits: { value: seven(shot.hits) }, uHitCount: { value: shot.hits.length },
    uSources: { value: seven(shot.sources) }, uMode: { value: modes[shot.kind] },
    uEntry: { value: shot.entry }, uHeights: { value: shot.heights },
    uSpiral: { value: shot.spiral }, uBloom: { value: shot.bloom }, uGather: { value: shot.gather },
    uFrom: { value: initial }, uTo: { value: initial },
    uRgbFrom: { value: rgb }, uRgbTo: { value: rgb },
    uSweep: { value: 0 }, uMirror: { value: false },
  }
}

export function advance(light: ReturnType<typeof lighting>, dt: number) {
  const previous = light.uTime.value
  const t = previous + dt
  light.uTime.value = t
  if (t < firstSweep) return t
  const elapsed = t - firstSweep
  const index = Math.floor(elapsed / cycleSeconds)
  if (index > Math.floor((previous - firstSweep) / cycleSeconds)) {
    const next = palette(light.uTo.value, light.uFrom.value)
    light.uFrom.value = light.uTo.value
    light.uTo.value = next
    light.uRgbFrom.value = light.uRgbTo.value
    light.uRgbTo.value = !light.uRgbFrom.value && random() < rgbChance ? 1 : 0
  }
  light.uSweep.value = Math.min(1, (elapsed - index * cycleSeconds) / sweepSeconds)
  return t
}

export const common = /* glsl */ `
  uniform float uTime, uSweep, uWidth, uRgbFrom, uRgbTo;
  uniform vec3 uFrom[7], uTo[7], uHits[7];
  uniform int uHitCount, uMode;
  uniform vec4 uBloom;
  const int SKIP = ${modes.skip}, FIREFLY = ${modes.firefly};
  const int METEOR = ${modes.meteor}, VORTEX = ${modes.vortex};
  const float PI = 3.14159265;
  const float TAU = 6.28318531;
  const float LIFT = ${lift};
  const float BURST = ${burst};
  const vec3 APEX = vec3(0.0, ${apexHeight.toFixed(1)}, 0.0);
  float crownHeight() { return 26.75+0.035*sin(uTime*1.56); }

  // Reserve the projected ignition point, treetop and crown. Include the
  // angular footprint of the sprite so a large flake cannot graze a centre.
  vec3 sightLine(float y) {
    vec3 v = vec3(0.0,y,0.0)-cameraPosition;
    return v/max(length(v),0.0001);
  }
  float sightGap(vec3 dir) {
    float gap = min(length(dir-sightLine(APEX.y)),length(dir-sightLine(crownHeight())));
    return min(gap,length(dir-sightLine(25.1)));
  }
  float ambientFade(vec3 dir, float radius) {
    if (uTime >= BURST+0.24) return 1.0;
    float gap = sightGap(dir)-radius;
    return max(smoothstep(0.010,0.032,gap),smoothstep(BURST,BURST+0.24,uTime));
  }

  // A closed spline in linear light. Each join has zero slope, including
  // the return from the champagne highlight to the green curtain.
  vec3 prismColor(float phase) {
    float x = fract(phase);
    vec3 jade = vec3(0.042,0.72,0.39);
    vec3 c = mix(jade,vec3(0.055,0.43,0.91),smoothstep(0.0,0.215,x));
    c = mix(c,vec3(0.45,0.19,0.91),smoothstep(0.215,0.425,x));
    c = mix(c,vec3(0.92,0.205,0.48),smoothstep(0.425,0.635,x));
    c = mix(c,vec3(0.91,0.595,0.205),smoothstep(0.635,0.815,x));
    return mix(c,jade,smoothstep(0.815,1.0,x));
  }

  // Short-lived opening effects finish before the first sweep.
  vec3 dye(int i) { return uFrom[i]; }

  struct Sweep {
    float blend;
    float crest;
    vec3 prism;
  };
  Sweep sweepAt(float arrival) {
    // Overscan both ends so the whole scene settles before palettes swap.
    float d = mix(-0.09,1.09,uSweep) - clamp(arrival,0.0,1.0);
    float blend = smoothstep(-0.085,0.085,d);
    if (abs(d) >= 0.075) return Sweep(blend,0.0,vec3(0.0));
    float crest = 0.68*(1.0-smoothstep(0.0,0.033,abs(d)))
                + 0.32*(1.0-smoothstep(0.0,0.075,abs(d)));
    vec3 prism = mix(vec3(0.18,0.92,1.0),vec3(1.0,0.72,0.23),smoothstep(-0.042,-0.006,d));
    prism = mix(prism,vec3(1.0,0.31,0.59),smoothstep(-0.006,0.016,d));
    prism = mix(prism,vec3(0.50,0.25,1.0),smoothstep(0.016,0.052,d));
    return Sweep(blend,crest,prism);
  }
  vec3 dye(int i, Sweep s) { return mix(uFrom[i],uTo[i],s.blend); }
  float rgbAt(Sweep s) { return mix(uRgbFrom,uRgbTo,s.blend); }
  vec3 prismMix(vec3 base, Sweep s, float phase, float gain) {
    float w = rgbAt(s);
    if (w <= 0.0) return base;
    return mix(base,prismColor(phase)*gain,w);
  }
  vec3 sheen(vec3 rgb, Sweep s, float tint) {
    // Refract the local colour before exposure. Even the brightest channel
    // gains at most 15%, and dark filaments stay dark.
    float peak = max(rgb.r,max(rgb.g,rgb.b));
    return mix(rgb,peak*s.prism,tint*s.crest)*(1.0+0.15*s.crest);
  }
  mat2 rot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c,s,-s,c);
  }
  // Shared by the shock front and the actual tree particles. Tilt the
  // shell into the lens at BURST, then fit its horizontal footprint.
  vec3 burstFrame(vec3 offset) {
    offset.yz = rot(uBloom.y)*offset.yz;
    offset.xz = rot(-uBloom.x)*offset.xz*uWidth;
    return APEX+offset;
  }
  float bell(float x) { return exp(-x*x); }
  float wave(float x) { return 0.5 + 0.5*sin(x); }
`
