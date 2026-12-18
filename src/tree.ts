import { captureStart, crownSpark } from './opening'
import { vertex } from './sprites'

// jet.xyz is the particle's ballistic offset, jet.w its place in the wake.
// flare holds the ray's colour and gravitational drop. The same attributes
// follow each destination through ignition, capture and reflection.
const gravity = vertex + /* glsl */ `
  attribute vec4 jet;
  attribute vec2 flare;
  uniform vec4 uGather;

  float settle(float h, float seed) {
    float start=${captureStart}+h*uGather.z+seed*uGather.w;
    return smoothstep(start,start+uGather.y,uTime);
  }
  Sweep treeSweep(float y, float a, float h) {
    float helix=sin(a-11.0*h+0.18*uTime);
    return sweepAt(0.013+0.0339*y+0.047*(1.0-0.86*h)*helix);
  }

  // The burst stops expanding just before the first orbit can engage.
  // Evaluate the bearing on this fixed shell, never on a spinning target.
  float bearing(vec2 v) {
    float a=atan(v.y,max(abs(v.x),0.00001));
    return v.x<0.0 ? PI-a : a;
  }
  vec3 orbit(vec3 p, vec3 dest, float m, vec2 route, vec2 seed, float age) {
    float drift=max(0.0,age-0.52);
    float driftAngle=uGather.x*(0.19+0.21*flare.x)*drift*drift/(0.48+drift);
    p.y-=0.29*drift*drift/(1.4+drift);
    if (m<=0.0) {
      p.xz=rot(driftAngle)*p.xz;
      return p;
    }

    // Pick a winding number from the fixed rest angle. The animated part
    // stays unwrapped so an orbit never jumps across the azimuth seam.
    float start=bearing(p.xz);
    float turn=uGather.x*(3.45+mod(uGather.x*(route.x-start)-3.45,TAU));
    float a=start+mix(driftAngle,turn+route.y,m);
    float pull=4.0*m*(1.0-m);
    float y=mix(p.y,dest.y,m)+pull*(0.61+1.32*seed.x);
    float radius=mix(length(p.xz),length(dest.xz),m);
    float current=max(1.1,12.0-0.36*y+1.45*(seed.y-0.5))*uWidth;
    radius=mix(radius,current,0.58*pull*pull);
    // Three travelling compression waves gather the dust into curled lanes.
    float field=3.0*a-uGather.x*(1.24*y+3.6*age);
    a-=0.29*pull*sin(field);
    vec2 xz=radius*vec2(cos(a),sin(a));
    // Let the folded star leave its orbit and take the camera's azimuth.
    xz=mix(xz,dest.xz,smoothstep(0.72,1.0,m));
    return vec3(xz.x,max(0.06,y),xz.y);
  }

  void treePoint(vec3 dest, vec2 route, float m, vec2 seed,
                 float size, vec3 colour, float spin) {
    if (uTime<BURST) {
      emitPoint(vec3(0.0),0.0,vec3(0.0),0.0);
      return;
    }
    if (m>=1.0) {
      emitPoint(dest,size,colour,spin);
      return;
    }
    float age=uTime-BURST;
    float clock=clamp(1.16*uBloom.z*age,0.0,1.0);
    float brake=1.0-clock;
    float reach=1.0-brake*brake*brake;
    vec3 offset=jet.xyz*reach;
    offset.xy=rot(uBloom.w*(0.92*reach-0.47*jet.w))*offset.xy;
    vec3 p=burstFrame(offset);
    p.y-=flare.y*smoothstep(0.0,1.0,clock);
    p=orbit(p,dest,m,route,seed,age);

    float glimmer=wave(seed.x*53.0+age*(9.2+7.5*seed.y));
    float tint=flare.x+0.12*jet.w;
    vec3 pearl=mix(dye(5),dye(6),wave(14.0*tint));
    vec3 thread=mix(dye(3),dye(4),smoothstep(0.22,0.84,tint));
    vec3 fire=mix(pearl,thread,0.13+0.70*jet.w);
    fire=mix(fire,prismColor(tint+age*0.061),uRgbFrom*0.91);
    bool head=jet.w<0.001;
    float diameter=head ? 0.38+0.31*seed.x : 0.078+0.091*seed.y;
    float energy=head ? 1.46+1.24*glimmer : (0.22+0.61*glimmer)*(1.0-0.78*jet.w);
    // Limit the projected flux of coincident sparks during the first frames.
    diameter*=0.11+0.89*sqrt(max(reach,0.0));
    energy*=(0.032+0.968*reach)*(1.0-0.36*smoothstep(0.78,2.24,age));
    energy*=0.64+0.36*uWidth;
    float capture=smoothstep(0.06,0.98,m);
    float d=mix(diameter,size,capture);
    // Dilute old point energy over the growing area of broad gas particles.
    float ratio=min(1.0,diameter/max(d,0.0001));
    vec3 rgb=mix(fire*energy*ratio*ratio,colour,capture);
    emitPoint(p,d,rgb,spin);
  }
`

export const nebula = gravity + /* glsl */ `
  void main() {
    float h=position.y, base=position.x, r=position.z;
    float t=uTime;
    float fold=sin(5.0*base+h*14.0+0.45*t)+0.42*sin(9.0*base-h*26.0-0.31*t);
    r*=uWidth*(1.0+0.041*fold+0.021*sin(h*24.0-t));
    float drift=(t-9.5)*(0.074+0.046*h)+0.22*sin(13.0*h+0.38*t);
    float a=base+drift;
    float y=0.9+24.2*h+(0.12*fold+0.09*sin(t*1.3+data.x*TAU))*(1.0-h);
    vec3 p=vec3(r*cos(a),y,r*sin(a));
    float lace=wave(a*3.0-h*45.0+0.67*t);
    float tint=clamp(0.015+data.x*0.50+0.32*lace+0.20*sin(36.0*h-t),0.0,1.0);
    Sweep s=treeSweep(y,a,h);
    vec3 col=mix(dye(2,s),dye(3,s),tint);
    float phase=1.26*h-0.047*t+0.134*sin(a-10.4*h+0.24*t)+0.046*lace;
    col=prismMix(col,s,phase,0.28+0.61*tint);
    float flicker=wave(data.z*113.0+t*(1.3+data.y*2.6));
    float power=(0.055+0.27*data.x*data.x)*(0.46+0.72*flicker);
    power*=(0.52+0.56*lace)*(1.0-0.54*smoothstep(0.66,1.0,h));
    power*=0.42+0.58*uWidth;
    float size=0.058+0.128*data.y*data.y;
    if (data.y>0.975) {
      size=1.48+data.w*1.87;
      power*=0.023;
    } else if (data.z>0.975) {
      power*=2.24;
      col=mix(col,prismMix(dye(6,s),s,phase+0.084,0.94),0.47);
    }
    treePoint(p,vec2(base,drift),settle(h,data.w),data.zw,size,sheen(col,s,0.42)*power,0.0);
  }
`

const ribbons = gravity + /* glsl */ `
  void main() {
    float t=uTime, h=position.y, lane=position.x;
    float twist=24.8*h-(t-9.5)*0.39;
    float braid=38.0*h+t*0.79+lane*TAU/3.0;
    float base=24.8*h+0.29*(lane-1.0);
    float drift=0.31*sin(braid)-(t-9.5)*0.39;
    float a=base+drift;
    float width=1.0-0.68*h;
    float r=11.1*(1.0-h)+0.31*h+width*(position.z+0.32*cos(braid)+0.25*sin(13.0*h+t*0.63));
    r=max(0.04,r)*uWidth;
    float y=1.52+23.30*h+width*(data.x+0.54*sin(braid)+0.37*cos(twist*2.0+t*0.3));
    vec3 p=vec3(r*cos(a),max(0.18,y),r*sin(a));
    float m=settle(h,data.w);
    float crest=fract(3.3*h-t*0.31+lane/3.0);
    float surge=bell((crest-0.74)*11.0)+0.42*bell((crest-0.60)*6.0);
    Sweep s=treeSweep(p.y,a,h);
    float phase=1.08*h-0.078*t+0.048*sin(twist)+lane/3.0;
    vec3 col=mix(dye(4,s),dye(5,s),clamp(0.07+0.22*lane+0.52*surge,0.0,1.0));
    col=prismMix(col,s,phase,0.80+0.095*surge);
    float blink=wave(data.z*183.4+t*(1.36+2.85*data.w));
    float gain=(1.0-0.63*smoothstep(0.66,1.0,h))*(0.43+0.57*uWidth);
`

export const stream = ribbons + /* glsl */ `
    float power=(0.16+0.56*blink)*(0.55+surge*1.23);
    float size=0.067+0.136*data.y*data.y;
    treePoint(p,vec2(base,drift),m,data.zw,size,sheen(col,s,0.36)*power*gain,0.0);
  }
`

export const diamonds = ribbons + /* glsl */ `
    float size=(0.31+0.96*data.y*data.y)*(0.57+0.66*blink);
    float power=0.22+1.58*blink*blink+0.53*surge;
    vec3 ice=prismMix(vec3(1.0),s,phase+0.11,1.0);
    col=mix(col,ice,0.36);
    treePoint(p,vec2(base,drift),m,data.zw,size,sheen(col,s,0.47)*power*gain,
              0.22*sin(data.w*61.0+t*0.73));
  }
`

// The pentagram keeps its own scale on narrow screens. Its facets follow
// camera azimuth only once the rising particles are on their final orbit.
const star = gravity + /* glsl */ `
  void main() {
    float t=uTime;
    float start=${captureStart}+uGather.z+data.w*uGather.w;
    float m=smoothstep(start,${crownSpark}-0.06-0.36*data.z,t);
    vec3 p=position;
    float a=TAU*data.w+t*1.9;
    p.xz=rot(0.18*sin(0.94*t))*p.xz;
    vec2 front=cameraPosition.xz/max(length(cameraPosition.xz),0.01);
    p.xz=mat2(front.y,-front.x,front.x,front.y)*p.xz;
    p.y+=crownHeight();
    vec2 route=vec2(TAU*data.x,0.0);
    Sweep s=sweepAt(0.013+0.0339*p.y+0.011*position.x);
    float run=fract(data.x*2.0-0.41*t);
    float pulse=bell(19.0*(run-0.72))+0.42*bell(8.0*(run-0.60));
    float glow=wave(data.w*28.0+t*(2.0+data.z*3.0));
    float spark=bell((t-${crownSpark})*4.3);
    float phase=data.x-0.069*t+0.058*position.y+0.048*position.z;
`

export const crown = star + /* glsl */ `
    float power=(0.19+0.41*glow+0.79*pulse+0.29*spark)*data.y;
    vec3 col=mix(dye(4,s),dye(5,s),min(1.0,0.36+data.y*0.74));
    if (data.y<0.16) {
      p.y+=0.13*sin(a)-0.25*wave(TAU*run);
      p.x+=0.15*cos(a);
      power*=0.74+1.55*pulse;
      col=mix(dye(6,s),dye(5,s),glow);
    }
    col=prismMix(col,s,phase,0.82+0.095*glow);
    treePoint(p,route,m,data.zw,0.046+0.068*data.z,sheen(col,s,0.41)*power,0.0);
  }
`

export const tips = star + /* glsl */ `
    float beat=wave(t*2.3+TAU*data.x);
    float size=0.49+0.52*beat+0.54*spark;
    vec3 col=prismMix(mix(dye(5,s),vec3(1.0),0.42),s,phase,0.96);
    treePoint(p,route,m,data.zw,size,sheen(col,s,0.50)*(0.94+0.68*beat+0.7*spark+0.41*pulse),0.0);
  }
`
