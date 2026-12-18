import { fall } from './opening'
import { vertex } from './sprites'

// All opening lights use round kernels. Reserve both projected centres even
// when the camera looks straight through the falling column or the high disk.
const opening = vertex + /* glsl */ `
  uniform vec3 uSpiral;
  vec2 radial(float a) { return vec2(cos(a),sin(a)); }
  float ascent(float t) { return clamp((t-LIFT)/(BURST-LIFT),0.0,1.0); }
  float rise(float u, float delay) {
    float k = clamp((u-delay)/max(1.0-delay,0.001),0.0,1.0);
    return k*k;
  }
  void glowPoint(vec3 p, float size, vec3 col) {
    vec3 v = p-cameraPosition;
    float d = max(length(v),0.001);
    float gap = sightGap(v/d)-0.51*size/d;
    float clear = smoothstep(0.001,0.009,gap)*(1.0-step(BURST,uTime));
    emitPoint(p,size,col*clear,0.0);
  }
`

// Sample the wake on the same clock as the head, including all three bounces.
export const comet = opening + /* glsl */ `
  uniform vec2 uEntry;
  uniform vec3 uHeights;
  vec3 flight(float t) {
    vec3 a=uHits[0], b=uHits[1], c=uHits[2];
    if (t<a.y) {
      float f=1.0-t/a.y;
      vec2 xz=mix(a.xz,uEntry,f);
      return vec3(xz.x,0.085+uHeights.x*f*(0.23+0.77*f),xz.y);
    }
    if (t<c.y) {
      bool first=t<b.y;
      vec3 p=first?a:b, q=first?b:c;
      float f=(t-p.y)/max(q.y-p.y,0.001);
      vec2 xz=mix(p.xz,q.xz,f);
      float height=(first?uHeights.y:uHeights.z)*4.0*f*(1.0-f);
      return vec3(xz.x,0.085+height,xz.y);
    }
    float u=ascent(t);
    vec2 xz=uWidth*uSpiral.y*sin(PI*u)*radial(TAU*uSpiral.x*u+uSpiral.z);
    return vec3(xz.x,mix(0.085,APEX.y,u*u),xz.y);
  }
  void main() {
    float lag=position.x;
    float t=uTime-lag;
    vec3 p=flight(max(t,0.0));
    float a=data.x*TAU+lag*11.0+t*2.3;
    float width=(0.023+lag*0.64)*data.y*data.y*smoothstep(0.0,0.18,BURST-t);
    if (position.y<0.5) p+=width*vec3(cos(a),sin(a),sin(a*1.4));
    p.y=max(p.y,0.035);
    float fade=step(0.0,t)*exp(-lag*4.4);
    fade*=1.0-smoothstep(BURST-0.18,BURST,uTime)*smoothstep(0.0,0.32,lag);
    vec3 col=mix(dye(5),dye(0),smoothstep(0.02,0.57,lag));
    col=mix(col,prismColor(0.77+lag*0.75-t*0.08),uRgbFrom*0.82);
    float size=0.034+data.z*0.097;
    float power=0.16+0.48*data.w;
    if (position.y>0.5) {
      bool core=position.y<1.5;
      size=(core?0.42:1.52)*(0.86+0.22*wave(8.0*t))*smoothstep(0.0,0.10,BURST-t);
      power=core?4.6:0.44;
    }
    glowPoint(p,size,col*power*fade);
  }
`

// Head and trail share six immutable coordinates. Only the sample time
// differs, so even a fast dolly leaves curved, continuous paths in the lake.
export const fireflies = opening + /* glsl */ `
  void main() {
    float tail=data.w;
    if (tail>0.0 && uTime<=LIFT) {
      emitPoint(vec3(0.0),0.0,vec3(0.0),0.0);
      return;
    }
    float clock=ascent(uTime);
    float t=uTime-tail*0.155*(1.0-smoothstep(0.82,1.0,clock));
    float u=ascent(t), phase=data.x*TAU;
    float wing=phase+t*(1.3+1.4*data.z);
    float a=position.x+0.095*sin(wing)+0.041*cos(1.42*t+phase*3.0);
    float r=position.z+0.48*sin(0.85*t+phase*2.0);
    float y=position.y+0.18*sin(wing*1.16)+0.078*cos(3.6*t+phase);
    float pulse=wave(wing*1.76+1.58*sin(phase+t*0.96));
    float flicker=0.075+0.92*pulse*pulse+0.23*wave(wing*3.3);
    float home=smoothstep(0.055*data.z,0.48+0.19*data.z,u);
    float k=rise(u,0.56*data.z);
    float radius=(0.16+1.19*data.y)*(0.54+0.62*sin(PI*k))*(1.0-smoothstep(0.57,1.0,k));
    a+=TAU*uSpiral.x*(0.29*u*u+0.47*k)+0.32*home*sin(phase);
    vec2 xz=radial(a)*uWidth*mix(r,radius,home);
    y=mix(max(0.15,y),mix(0.14,APEX.y,k),home);
    vec3 honey=mix(vec3(1.0,0.38,0.075),vec3(1.0,0.88,0.31),data.y);
    vec3 silk=mix(dye(5),prismColor(0.81+0.49*k+0.13*data.x),0.26+0.65*uRgbFrom);
    vec3 col=mix(honey,silk,home*(0.45+0.53*k));
    float size=(0.067+0.13*data.y*data.y)*(0.66+0.50*pulse);
    float power=mix(flicker*(0.91+1.23*data.y),0.30+0.55*flicker,home);
    if (tail>0.0) {
      size=mix(0.19,0.066,tail);
      power*=0.32*exp(-2.2*tail)*smoothstep(0.0,0.14,u);
    }
    // Regulate flux as the individual paths close into a single column.
    power*=1.0-0.94*smoothstep(0.78,1.0,clock);
    if (uMirror) power*=1.85;
    glowPoint(vec3(xz.x,y,xz.y),size,col*power);
  }
`

// A single fixed segment per source. Neither the head nor the wake has
// transverse jitter. The last samples follow the head into the water.
export const meteors = opening + /* glsl */ `
  uniform vec3 uSources[7];
  const float FALL = ${fall};
  void main() {
    int i=int(position.x);
    vec3 hit=uHits[i];
    float lag=position.y;
    float f=(uTime-lag-hit.y+FALL)/FALL;
    float along=clamp(f,0.0,1.0);
    vec3 p=mix(uSources[i],vec3(hit.x,0.025,hit.z),along*(0.84+0.16*along));
    float burn=step(0.0,f)*(1.0-step(1.0,f));
    float tail=lag/0.48;
    float size=mix(0.16,0.047,tail);
    float power=0.51*exp(-2.9*tail)*(0.6+0.68*data.x);
    if (position.z>0.5) {
      size=position.z<1.5?0.46:1.41;
      power=position.z<1.5?4.8:0.36;
    }
    float hue=fract(0.618*position.x+0.18*along);
    vec3 ice=mix(dye(6),dye(5),0.28+0.56*hue);
    vec3 col=mix(ice,mix(dye(0),dye(4),hue),smoothstep(0.0,0.81,tail));
    col=mix(col,prismColor(hue+tail*0.26),0.16+0.71*uRgbFrom);
    glowPoint(p,size,col*power*burn);
  }
`

// Dust left by each impact drifts along the water before peeling away in
// a fan of rising jets. Stagger their departure, but share one arrival.
export const stardust = opening + /* glsl */ `
  void main() {
    float clock=ascent(uTime);
    float t=uTime-data.w*0.127*(1.0-smoothstep(0.78,1.0,clock));
    vec3 hit=uHits[int(position.x)];
    float age=max(0.0,t-hit.y);
    float u=ascent(t), k=rise(u,0.70*data.z);
    float pull=smoothstep(0.0,0.52,u);
    float turn=TAU*uSpiral.x*(0.24*u+0.65*k);
    float a=position.y+age*0.73+turn;
    float pool=(0.26+3.37*position.z)*smoothstep(0.0,0.75,age);
    vec2 lake=hit.xz*(1.0-0.56*smoothstep(0.0,2.35,age))+radial(a)*pool*uWidth;
    float lane=TAU*position.x/float(max(uHitCount,1))+uSpiral.z;
    float jet=lane+turn+0.37*(data.x-0.5)+0.12*sin(a);
    float r=(0.28+1.85*position.z)*(1.0-smoothstep(0.39,1.0,k));
    vec2 xz=mix(lake,uWidth*r*radial(jet),pull);
    float y=0.055+data.x*0.45*wave(5.1*age+position.y);
    y=mix(y,APEX.y,k);
    float sparkle=wave(9.6*t+TAU*data.y);
    float power=(0.12+0.63*sparkle*sparkle)*smoothstep(0.0,0.19,age);
    if (data.w>0.0) power*=0.43*exp(-2.2*data.w)*smoothstep(0.0,0.22,u);
    power*=1.0-0.95*smoothstep(0.81,1.0,clock);
    vec3 col=mix(dye(3),dye(5),0.3+0.7*data.y);
    col=mix(col,prismColor(lane/TAU+0.42*k),0.17+0.72*uRgbFrom);
    glowPoint(vec3(xz.x,y,xz.y),0.055+0.117*data.y,col*power);
  }
`

export const vortex = opening + /* glsl */ `
  void main() {
    float t=uTime, u=ascent(t);
    float contact=uHits[0].y;
    // Outer arms leave the disk later, cascading down the inside wall.
    float depart=1.07+1.38*data.x;
    float land=mix(contact,LIFT,data.x);
    float down=smoothstep(depart,land,t);
    float wet=smoothstep(land-0.11,land+0.23,t);
    float spin=sign(uSpiral.x);
    float radialSeed=position.y;
    float a=position.x+spin*(t*(1.57-0.94*radialSeed)-4.85*radialSeed+8.7*down);
    float disk=(0.9+11.4*radialSeed)*(1.20-0.20*smoothstep(0.0,1.3,t));
    float r=mix(disk,0.54+0.95*radialSeed,smoothstep(0.0,0.76,down));
    r+=wet*(1.8*data.z-0.41);
    float y=26.1+0.78*sin(2.0*a+radialSeed*7.2)+0.58*cos(a)+0.49*position.z;
    y=mix(y,0.10+0.27*data.z,down);
    vec2 xz=r*radial(a);

    // The incoming sheet rolls over at the surface. The two edges of the
    // sheet now wind around one another, a half turn apart at every height.
    float delay=0.77*data.y;
    float k=rise(u,delay);
    float rebound=smoothstep(max(0.0,delay-0.18),delay+0.13,u);
    float helix=uSpiral.z+PI*data.w+TAU*uSpiral.x*(0.83*k+0.22*u);
    helix+=0.19*position.z+0.12*sin(position.x+4.0*u);
    float band=(1.04+0.69*radialSeed+0.63*sin(PI*k))*(1.0-smoothstep(0.62,1.0,k));
    xz=mix(xz,radial(helix)*band,rebound)*uWidth;
    y=mix(y,APEX.y,k);
    float grain=wave(t*4.3+position.x*6.3+data.z*31.0);
    float phase=0.06+0.42*radialSeed-0.092*t+0.26*down+0.43*data.w*rebound+0.5*k;
    vec3 col=mix(dye(0),dye(5),0.29+0.51*grain);
    col=mix(col,prismColor(phase),0.64+0.36*uRgbFrom);
    float power=(0.14+0.42*grain*grain)*smoothstep(-0.22,0.54,t+0.25*data.y);
    float size=0.052+0.123*data.z*data.z;
    if (data.z<0.035) {
      size=0.58+0.83*radialSeed;
      power*=0.048;
    }
    float density=mix(1.0,0.085,smoothstep(0.34,0.98,down));
    density=mix(density,0.36,rebound*smoothstep(0.0,0.24,k));
    density*=1.0-0.98*smoothstep(0.80,1.0,u);
    glowPoint(vec3(xz.x,y,xz.y),size,col*power*density);
  }
`

export const splash = opening + /* glsl */ `
  void main() {
    vec3 hit=uHits[int(position.x)];
    float age=max(0.0,uTime-hit.y);
    float speed=position.y;
    float a=position.z;
    float r=(1.18+3.3*data.z)*age;
    float y=age*(speed*(0.59+0.49*data.z)-5.3*age);
    float life=smoothstep(0.0,0.055,age)*smoothstep(0.0,0.14,y);
    if (data.x<0.43) {
      float front=uMode==VORTEX?6.9:(uMode==METEOR?4.6:3.45);
      r=age*front*(0.86+0.17*data.w);
      y=0.03+data.z*0.045;
      life=smoothstep(0.0,0.08,age)*(1.0-smoothstep(0.3,1.65,age));
    }
    vec3 p=vec3(hit.x+r*cos(a),max(0.0,y),hit.z+r*sin(a));
    vec3 col=mix(dye(0),dye(5),data.y);
    col=mix(col,prismColor(0.14*position.x+0.18*r+0.09*sin(a)),0.84*uRgbFrom);
    glowPoint(p,0.036+0.138*data.y*data.y,col*life*(0.34+1.18*wave(14.0*age+a)));
  }
`

// The only transient geometry at ignition is a thin, tilted pressure front.
export const shock = vertex + /* glsl */ `
  void main() {
    float age=max(0.0,uTime-BURST)*uBloom.z;
    float a=position.x;
    float r=14.1*(1.0-exp(-3.92*age))*(1.0+0.027*data.x);
    vec3 p=burstFrame(r*vec3(cos(a),0.10*sin(a+0.66),sin(a)));
    float fade=smoothstep(0.0,0.042,age)*(1.0-smoothstep(0.12,0.83,age));
    vec3 col=mix(dye(6),dye(5),data.y);
    col=mix(col,prismColor(a/TAU+age*0.56),0.24+0.66*uRgbFrom);
    emitPoint(p,0.072+0.27*data.z*data.z,col*fade*0.62,0.0);
  }
`
