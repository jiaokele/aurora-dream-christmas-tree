import { common } from './light'

// Position and data are immutable emitter coordinates. All motion, including
// mirror distortion, is evaluated directly from the master clock.
export const vertex = common + /* glsl */ `
  attribute vec4 data;
  uniform float uHeight, uDpr;
  uniform bool uMirror;
  varying vec3 radiance;
  varying float angle, pixels;

  void emitPoint(vec3 p, float diameter, vec3 rgb, float spin) {
    if (uMirror) {
      float r = length(p.xz);
      float warp = sin(r*18.0-uTime*2.0) + sin(p.z*30.0+uTime);
      p.xz += vec2(0.12,0.23)*warp;
      rgb *= max(0.02, 0.11 + 0.045*warp)*exp(-0.18*max(p.y,0.0));
      p.y = -abs(p.y) * (1.0 + 0.045*warp);
    }
    vec4 eye = viewMatrix * vec4(p,1.0);
    float z = max(0.1, -eye.z);
    float size = diameter * uHeight * projectionMatrix[1][1] * 0.5 / z;
    pixels = clamp(size, 1.6, 148.0);
    float coverage = min(1.0, size / pixels);
    angle = spin;
    radiance = clamp(max(rgb, vec3(0.0)) * coverage * coverage * smoothstep(0.8,2.4,z),0.0,6.5);
    gl_PointSize = pixels;
    gl_Position = projectionMatrix * eye;
    if (max(max(radiance.r,radiance.g),radiance.b) < 0.001)
      gl_Position = vec4(2.0,2.0,2.0,1.0);
  }
`

const fragment = /* glsl */ `
  varying vec3 radiance;
  varying float angle, pixels;
  vec2 coord() {
    float c=cos(angle), s=sin(angle);
    return mat2(c,s,-s,c)*(2.0*gl_PointCoord-1.0);
  }
  void light(float strength) {
    float s = max(0.0, strength);
    if (s < 0.004) discard;
    vec3 col = clamp(radiance * s, 0.0, 8.0);
    gl_FragColor = vec4(col, 1.0);
  }
`

export const dust = fragment + /* glsl */ `
  void main() {
    vec2 p = gl_PointCoord*2.0-1.0;
    float d = dot(p,p);
    light(exp(-4.8*d)*(1.0-smoothstep(0.62,1.0,d)));
  }
`

// A concave four-cusp silhouette. Even the bright centres have diamond facets.
export const glint = fragment + /* glsl */ `
  void main() {
    vec2 p = abs(coord());
    float a = max(p.x,p.y), b = min(p.x,p.y);
    float d = a + b*(1.9+19.0*a);
    float aa = clamp(2.3/pixels,0.035,0.38);
    float facet = 1.0-smoothstep(0.80-aa,0.80+aa,d);
    float ray = (1.0-smoothstep(0.0,aa+0.016,b))*(1.0-smoothstep(0.08,1.0,a));
    float halo = exp(-6.0*(a+b));
    float rim = 1.0 - smoothstep(0.72, 0.98, length(p));
    light((facet*(0.89-0.68*a) + 0.44*ray + 0.22*halo) * rim);
  }
`

const flakeVaryings = /* glsl */ `
  varying float defocus;
  varying vec2 iridescence;
  varying vec3 flow, aqua, gold, lilac;
`

export const flakes = vertex + flakeVaryings + /* glsl */ `
  void main() {
    float t=uTime, phase=data.x*TAU;
    // A camera-centred field with vertical wrap and soft near/far cutoffs.
    vec3 p = position;
    p.y = mod(p.y-t*(0.64+data.y*0.86),52.0)-12.0;
    p.xz += vec2(sin(t*0.47+phase+p.y*0.12),cos(t*0.36+phase))*1.35;
    p.xz += cameraPosition.xz;
    float z = max(length(p-cameraPosition),0.001);
    float fade = smoothstep(2.8,7.5,z)*(1.0-smoothstep(50.0,66.0,z))
               * smoothstep(0.0,2.0,p.y)*(1.0-smoothstep(34.0,40.0,p.y));

    // A broad focal plane with a different focus bias and phase per flake.
    float nearBlur = 1.0-smoothstep(6.0,28.0,z);
    float distant = smoothstep(28.0,54.0,z);
    float breath = wave(t*(1.1+data.w*1.6)+phase);
    float shimmer = sin(t*(2.4+1.9*data.w)+phase);
    float bias = fract(17.31*data.y+9.73*data.w);
    defocus = clamp(0.04+0.70*bias+0.30*nearBlur+0.18*distant
                    +0.26*(0.5-breath)-0.055*shimmer,0.0,1.0);
    float size = (0.18+0.60*data.z)*(0.40+0.90*breath);
    // Reserve the whole halo along the shared APEX and crown sight lines.
    fade *= ambientFade((p-cameraPosition)/z,0.48*size/z);
    float shine = (0.26+0.74*breath)*mix(0.72-0.18*distant,0.44,defocus);
    shine *= 1.0 + (1.0-defocus)*(0.08+0.10*distant)*shimmer;

    float drift = 0.054*sin(0.15*p.x+0.09*p.z+phase);
    Sweep s = sweepAt(0.025+0.034*p.y+drift+0.038*sin(phase));
    vec3 aurora = mix(dye(0,s),dye(1,s),0.15+0.70*data.y);
    vec3 ice = mix(dye(6,s),aurora,0.22+0.21*data.w);
    ice = mix(ice,dye(5,s),0.12*wave(phase+t*0.62));

    // Only the phase drifts. The same 8% keep their film through every wrap.
    float lucky = 1.0-step(0.08,fract(13.0*data.x+7.0*data.w));
    float hue = fract(data.x+t*(0.056+0.041*data.y)+0.053*breath);
    iridescence = vec2(hue,lucky*(0.56+0.13*breath));
    ice = mix(ice,prismMix(ice,s,hue,1.0),0.38);
    vec3 tint = sheen(mix(vec3(1.0),ice,0.56),s,0.68);

    // Sweep a soft band through the rotating crystal in its own local frame.
    float tilt = phase+t*(0.29+0.38*data.w);
    flow = vec3(cos(tilt),sin(tilt),0.76*sin(2.3*phase+t*(1.04+0.62*data.y))+0.05*shimmer);
    aqua = sheen(mix(vec3(0.16,0.94,1.0),dye(0,s),0.38),s,0.54);
    gold = sheen(mix(vec3(1.0,0.72,0.29),dye(5,s),0.38),s,0.54);
    lilac = sheen(mix(vec3(0.93,0.44,1.0),dye(1,s),0.34),s,0.54);
    emitPoint(p,size,tint*fade*shine,phase+t*(data.z-0.5)*1.05);
  }
`

export const crystal = common + fragment + flakeVaryings + /* glsl */ `
  void main() {
    vec2 raw = coord();
    float r = length(raw);
    if (r >= 0.96) discard;
    float r2 = r*r;

    // 30-degree singularity-free 6-fold symmetry for soft luminous snowflake petals.
    vec2 q = abs(raw);
    if (q.y > 0.57735027*q.x)
      q = abs(vec2(0.5*q.x+0.8660254*q.y, 0.8660254*q.x-0.5*q.y));

    // Broaden the petals and soften their contrast as focus falls away.
    float aa = clamp(1.15/pixels, 0.014, 0.16);
    float spokeW = mix(0.044, 0.151, defocus) + aa*0.45;
    float spoke = exp(-(q.y*q.y)/(spokeW*spokeW)) * exp(-2.2*q.x*q.x) * (1.0-smoothstep(0.52,0.88,q.x));

    vec2 b = q - vec2(0.36, 0.0);
    vec2 dir = vec2(0.58, 0.8146);
    float u = clamp(dot(b, dir), 0.0, 0.28);
    float dWing = length(b - dir*u);
    float wingW = mix(0.052, 0.142, defocus) + aa*0.45;
    float wing = exp(-(dWing*dWing)/(wingW*wingW)) * (1.0-smoothstep(0.08,0.28,u)) * smoothstep(0.01,0.08,u);

    float petalVis = smoothstep(6.5, 16.0, pixels);
    float petals = (0.81*spoke + 0.50*wing) * petalVis * (1.0-0.43*defocus);

    // Soft glowing core + dreamy surrounding bokeh mist halo.
    float width2 = mix(0.016, 0.116, defocus*defocus);
    float filtered2 = width2 + 0.67/(pixels*pixels);
    float core = (width2/filtered2)*exp(-r2/filtered2);
    float mist = exp(-mix(5.1,2.8,defocus)*r2);
    float rim = 1.0-smoothstep(0.68, 0.94, r);
    float base = mix(0.78,0.31,defocus)*core + petals + mix(0.22,0.42,defocus)*mist;

    // Use the unfolded coordinates so the glint crosses successive petals.
    float band = (dot(raw,flow.xy)+0.21*(r2-0.2)-flow.z)/(0.12+0.12*defocus+aa);
    float glimmer = exp(-band*band)*petalVis*smoothstep(0.055,0.30,r);
    float halo = exp(-28.0*(r-0.57)*(r-0.57));
    light((base + glimmer*(0.72*petals+0.13*halo+0.12*mist))*rim);

    // Keep the heart pearly while the two edges of the band split into colour.
    vec3 prism = mix(aqua,gold,smoothstep(-1.0,0.0,band));
    prism = mix(prism,lilac,smoothstep(0.0,1.0,band));
    vec3 rgb = gl_FragColor.rgb;
    float peak = max(rgb.r, max(rgb.g, rgb.b));
    rgb = mix(rgb,vec3(peak),clamp(0.52*core+0.22*petals,0.0,0.68));
    rgb = mix(rgb,peak*prism,0.71*glimmer);

    // A full colour turn around the six petals, curving out into the mist.
    // Skip the polar origin and soften the spectrum on sub-pixel petals.
    if (iridescence.y > 0.0 && r > 0.07) {
      float turn = atan(raw.y,raw.x)/TAU;
      float drift = 0.23*r2+0.075*(dot(raw,flow.xy)-flow.z);
      vec3 film = prismColor(iridescence.x+turn+drift);
      film /= max(0.001,max(film.r,max(film.g,film.b)));
      float tint = iridescence.y*smoothstep(0.07,0.32,r)
                 * (0.48+0.40*smoothstep(3.0,11.0,pixels)+0.12*glimmer);
      rgb = mix(rgb,peak*film,clamp(tint,0.0,1.0));
    }
    gl_FragColor.rgb = clamp(rgb,0.0,8.0);
  }
`
