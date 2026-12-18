import { common } from './light'
import { captureStart, handoff } from './opening'

const heavens = common + /* glsl */ `
  float skyArrival(vec2 dir, float h) {
    // sin(2*azimuth) is continuous across the seam and flattens at the zenith.
    return 0.40 - 0.91*dir.x*dir.y*(1.0-h) + 0.49*h;
  }
  float skyPhase(vec2 dir, float h) {
    return 0.15+1.08*h+(0.29*dir.x+0.19*dir.y+0.24*dir.x*dir.y)*(1.0-h)-0.029*uTime;
  }
`

export const screen = /* glsl */ `
  varying vec3 ray;
  void main(){
    ray = vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.0)
        * mat3(viewMatrix);
    gl_Position=vec4(position.xy,0.999,1.0);
  }
`

export const night = heavens + /* glsl */ `
  varying vec3 ray;
  uniform float uHeight;
  uniform vec4 uGather;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx*vec3(0.1031,0.1030,0.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  vec3 curtain(vec2 dir, float h, float offset, float arrival) {
    // Directional noise is periodic round the entire horizon, including the seam.
    vec2 q = rot(offset+0.027*uTime+0.17*h)*dir;
    float t = uTime*0.055;
    float fold = noise(q*4.3+t) + 0.26*noise(q*13.0-t);
    float base = 0.035+0.16*fold+0.07*sin(q.x*6.0+q.y*4.0+t);
    float y = h-base;
    vec2 uv = q*(1.0+0.016*fold) + 0.013*t;
    float threads = noise(uv*78.0)+0.47*noise(uv*223.0);
    float arc = smoothstep(-0.026,0.024,y)*exp(-6.2*max(y,0.0));
    float glow = 0.28*bell((y-0.085)*5.4)+0.22*bell(y*43.0);
    float veil = (arc*(0.23+threads*0.92)+glow)
               * (0.16+0.84*wave(q.x*9.0+q.y*3.1+fold*2.0+t));
    Sweep s = sweepAt(arrival+0.088*(fold-0.6)+0.016*offset);
    vec3 silk = mix(dye(0,s),dye(1,s),smoothstep(-0.035,0.24,y));
    float phase = skyPhase(dir,h)+0.19*(fold-0.6)+0.094*offset+0.44*y;
    silk = prismMix(silk,s,phase,0.72-0.29*smoothstep(0.0,0.28,y));
    return sheen(silk,s,0.36)*veil;
  }
  vec3 meteor(vec2 dir, float h, Sweep s) {
    float t = uTime - ${handoff};
    if (t <= 0.0 || h > 0.32) return vec3(0.0);

    // Eight fixed 45-degree sky sectors. Stagger neighbours and keep the
    // full track inside its sector (|x| < tan(22.5 degrees)).
    const float period = 4.08;
    float cycle = floor(t/period);
    vec2 axis = abs(dir.x)>abs(dir.y) ? vec2(sign(dir.x),0.0) : vec2(0.0,sign(dir.y));
    vec2 east = vec2(-axis.y,axis.x);
    float side = step(0.0,dot(dir,east));
    if (side != mod(cycle,2.0)) return vec3(0.0);
    vec2 seed = vec2(cycle+1.0,7.0+2.0*axis.x+axis.y);
    float age = t-period*cycle-0.68-0.84*hash(seed);
    float duration = 1.36+0.26*hash(seed+1.6);
    if (age <= 0.0 || age >= 1.55*duration) return vec3(0.0);

    // Gnomonic projection: a line in this world tangent plane is a great
    // circle, so the whole wake stays collinear under perspective and orbit.
    vec2 pole = 0.92387953*axis + (2.0*side-1.0)*0.38268343*east;
    vec2 right = vec2(-pole.y,pole.x);
    vec2 uv = vec2(dot(dir,right),h*inversesqrt(max(1.0-h*h,0.001))) / max(dot(dir,pole),0.001);
    vec2 start = vec2(-0.20-0.075*hash(seed+4.2),0.216+0.046*hash(seed+2.5));
    vec2 course = normalize(vec2(1.0,-0.34-0.036*hash(seed+6.8)));
    float span = 0.47+0.07*hash(seed+8.0);
    float along = dot(uv-start,course);
    float across = dot(uv-start,vec2(-course.y,course.x));
    float behind = span*age/duration-along;
    float lag = behind/(0.55*span);
    if (along <= 0.0 || along >= span || abs(across) > 0.024 || behind < -0.024 || lag >= 1.0)
      return vec3(0.0);

    // Each patch of dust lights up once as the head passes, then dissipates.
    float u = along/span;
    float burn = smoothstep(0.0,0.13,u)*(1.0-smoothstep(0.68,1.0,u));
    float aa = clamp(0.79/max(uHeight,1.0),0.00025,0.003);
    float tail = clamp(lag,0.0,1.0);
    float decay = smoothstep(-aa,aa,behind)*exp(-2.15*tail)*(1.0-smoothstep(0.55,1.0,tail));
    float filament = bell(across/(0.00064+0.45*aa+0.00052*tail));
    float haze = bell(across/(0.0035+0.004*tail));
    float grain = noise(vec2(along*610.0,across*440.0)+seed);
    float dust = smoothstep(0.48,0.95,grain)*wave(grain*31.0+age*9.0);
    float d2 = behind*behind+across*across;
    float head = 0.44*exp(-d2/0.000004)+0.093*exp(-d2/0.000048);
    vec3 pearl = mix(dye(6,s),dye(5,s),0.52);
    vec3 silk = mix(pearl,dye(0,s),smoothstep(0.0,0.44,tail));
    silk = mix(silk,dye(1,s),smoothstep(0.35,0.92,tail));
    vec3 glow = pearl*head + silk*decay*(0.16*filament + haze*(0.026+0.098*dust));

    // Only extinction depends on the viewing angle, never the trajectory.
    float lateral = abs((mat3(viewMatrix)*vec3(dir.x,0.0,dir.y)).x);
    return sheen(glow,s,0.58)*burn*mix(0.16,1.0,smoothstep(0.035,0.17,lateral));
  }
  vec3 sky(vec2 dir, float h, float arrival) {
    vec3 deep = vec3(0.0016,0.003,0.016);
    Sweep s = sweepAt(arrival);
    vec3 haze = prismMix(mix(dye(1,s),dye(0,s),0.35),s,skyPhase(dir,h),0.66);
    haze = sheen(haze,s,0.26);
    vec3 col = deep + haze*(0.046*exp(-6.0*h)+0.043*bell(h*44.0));
    vec3 curtains = curtain(dir,h,0.0,arrival)+0.54*curtain(dir,h*0.77,2.85,arrival);
    col += curtains*0.155*(1.0-smoothstep(0.55,0.92,h));
    col += meteor(dir,h,s);
    float bank = noise(dir*9.0)*0.025+noise(dir*31.0)*0.013+noise(dir*88.0)*0.005+noise(dir*295.0)*0.003;
    col = mix(deep+0.026*haze,col,smoothstep(bank-0.002,bank+0.002,h));
    return col + (haze+vec3(0.21))*0.082*exp(-h*155.0);
  }

  float rings(float d, float age, float speed, float decay) {
    float r = max(0.0,age)*speed;
    float x = (d-r)/(1.0+0.43*r);
    float waves = bell(14.0*x)+0.61*bell(18.0*(x+0.24))+0.34*bell(21.0*(x+0.47));
    return waves*exp(-decay*max(0.0,age))*smoothstep(0.0,0.07,age);
  }
  vec3 contacts(vec2 p, float r, float slope, float chop) {
    vec3 light = vec3(0.0);
    float speed = uMode==VORTEX ? 6.9 : (uMode==METEOR ? 4.6 : 3.45);
    float decay = uMode==VORTEX ? 0.74 : (uMode==FIREFLY ? 0.96 : 1.36);
    float strength = uMode==FIREFLY ? 0.42 : (uMode==METEOR ? 0.84 : 1.04);
    for (int i=0;i<7;++i) {
      if (i>=uHitCount) break;
      float age = uTime-uHits[i].y;
      if (age<=0.0) continue;
      float d = max(0.0,length(p-uHits[i].xz)+slope*0.14);
      float front = rings(d,age,speed,decay);
      float phase = 0.14*float(i)+0.078*d-0.085*age;
      vec3 wash = mix(dye(5),dye(0),0.39+0.28*sin(1.56*d));
      if (uMode==FIREFLY) wash = mix(wash,vec3(1.0,0.61,0.14),0.71);
      wash = mix(wash,prismColor(phase),0.9*uRgbFrom);
      light += wash*front*strength*(0.99+0.73*chop);
      vec3 foam = mix(dye(4),wash,0.58);
      light += foam*bell(age*4.0)*bell(d*0.76)*0.52*strength;
    }
    float ascent = uTime-LIFT;
    float pulse = smoothstep(0.0,0.18,ascent)*bell((ascent-0.61)*2.08);
    vec3 heart = mix(dye(0),prismColor(0.06*r-0.12*ascent),uRgbFrom);
    if (uMode==FIREFLY) heart = mix(heart,vec3(1.0,0.65,0.18),0.64);
    if (uMode==VORTEX || uMode==METEOR)
      light += heart*0.47*rings(r,ascent,5.42,0.89);
    light += heart*pulse*bell(r*0.37)*0.23;
    return light*(1.0-smoothstep(6.9,8.3,uTime));
  }
  vec3 water(vec3 v, vec2 dir, float h) {
    float dist = cameraPosition.y / max(h,0.001);
    vec2 p = cameraPosition.xz + v.xz*dist;
    float t=uTime;
    float reach = 1.0-smoothstep(75.0,310.0,dist);
    float wavelet = noise(p*vec2(1.9,3.1)+vec2(t*0.39,-t*0.48))-0.5;
    float chop = noise(p*vec2(5.1,11.9)+t*0.74)-0.5;
    float slope = (wavelet+0.42*chop)*reach;
    float ripple = slope*0.085;
    float r = max(0.0,length(p)+slope*0.24);
    vec2 reflected = rot(ripple)*dir;
    float elevation = abs(h+ripple);
    // The near reflection rides the concentric wave. At the horizon the
    // reflected curtains meet the sky at the same colour and phase.
    float radius = r/max(uWidth,0.5);
    float radial = 0.028+0.81*radius/(radius+29.0);
    float arrival = mix(radial,skyArrival(reflected,elevation),smoothstep(16.0,64.0,r));
    vec3 col = sky(reflected,elevation,arrival)*(0.45+0.19*slope);
    col += vec3(0.001,0.003,0.011);
    if (t < 8.3) col += contacts(p,r,slope,chop)*reach;
    float grow = smoothstep(0.34*uGather.y,uGather.y+uGather.z+0.45*uGather.w,t-${captureStart});
    float f = radius - grow*11.2 - 0.14*sin(t*1.1);
    float lines = bell(7.0*f)+0.43*bell(12.0*(f-0.52))+0.2*bell(5.0*(f+0.65));
    float glimmer = wave(radius*8.0-t*1.8+wavelet);
    Sweep s = sweepAt(arrival);
    vec2 az = p/max(length(p),0.12);
    float phase = 0.085*radius-0.047*t+0.32*az.x-0.16*az.y+0.13*az.x*az.y;
    vec3 pool = prismMix(dye(3,s),s,phase,0.65);
    vec3 rim = prismMix(mix(dye(0,s),dye(3,s),0.6),s,phase+0.10,0.78);
    vec3 echo = prismMix(dye(5,s),s,phase+0.28,0.84);
    vec3 ripples = pool*(0.024+0.055*glimmer)*bell(radius*0.089)
      + rim*(0.16*bell(f)+0.34*lines)*(0.65+chop)
      + echo*0.44*bell((f-1.32)*13.0)*glimmer*glimmer;
    col += grow*reach*sheen(ripples,s,0.48);
    col += dye(6,s)*0.045*bell(h*130.0);
    return col;
  }
  void main() {
    vec3 v = normalize(ray);
    vec2 dir = v.xz/max(length(v.xz),0.0001);
    vec3 col = v.y < 0.0 ? water(v,dir,-v.y) : sky(dir,v.y,skyArrival(dir,v.y));
    float grain = hash(gl_FragCoord.xy)-0.5;
    gl_FragColor = vec4(max(col*(1.0+grain*0.031),vec3(0.0)),1.0);
  }
`

export const firmament = heavens + /* glsl */ `
  uniform float uDpr, uHeight;
  varying vec3 radiance;
  varying float angle, pixels;
  void main() {
    vec3 dir = normalize(position);
    float seed = fract(abs(position.x)*108.39);
    float blink = wave(uTime*(1.0+seed)+position.y*758.0);
    vec2 az = dir.xz/max(length(dir.xz),0.0001);
    Sweep s = sweepAt(skyArrival(az,dir.y));
    vec3 ice = prismMix(mix(dye(6,s),dye(5,s),seed*0.45),s,skyPhase(az,dir.y)+0.23*seed,0.92);
    gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*dir*100.0,1.0);
    gl_PointSize = (1.2+2.7*seed*seed*seed)*uDpr;
    float radius = gl_PointSize/max(1.0,uHeight*projectionMatrix[1][1]);
    radiance = sheen(ice,s,0.42)*(0.21+blink*0.48)
             * smoothstep(0.028,0.11,dir.y)*ambientFade(dir,radius);
    angle = 0.0;
    pixels = gl_PointSize;
  }
`
