import { MathUtils, Vector3, type Camera } from 'three'
import { apexHeight, azimuthAt, burst, fall, handoff, lift, shot } from './opening'

const { lerp, smoothstep } = MathUtils
const focus = new Vector3()
const { skips: [a, b, c], entry, heights, side } = shot
const start = new Vector3(entry.x, 0, entry.y)
export const targetHeight = 13.2
// Keep the 43° vertical framing. Narrow the radial footprint on phones,
// then back up only on unusually tall screens. The star stays undistorted.
export const footprint = (aspect: number) => MathUtils.clamp(aspect/0.68, 0.65, 1)
export const distance = (aspect: number) => 51.6 * Math.max(1, 0.442/aspect)

const path = [start, a, b, c]
const velocity = path.map((_, i) => {
  if (i === 3) return new Vector3()
  const p = path[Math.max(0, i - 1)], q = path[i + 1]
  return q.clone().sub(p).divideScalar(q.y - p.y)
})

// Follow the three contacts with time-weighted Hermite tangents.
function track(t: number) {
  const i = t < a.y ? 0 : t < b.y ? 1 : 2
  const p = path[i], q = path[i + 1]
  const duration = q.y - p.y
  const f = Math.min(1, (t - p.y) / duration)
  focus.lerpVectors(p, q, f*f*(3 - 2*f))
    .addScaledVector(velocity[i], duration*f*(1-f)*(1-f))
    .addScaledVector(velocity[i+1], -duration*f*f*(1-f))
}

function hop(t: number, from: number, to: number) {
  return Math.sin(Math.PI * MathUtils.clamp((t - from) / (to - from), 0, 1)) ** 2
}

export function direct(camera: Camera, t: number, aspect: number) {
  const angle = azimuthAt(t)
  const travel = smoothstep(t,0,lift)
  const climb = smoothstep(t,lift,burst)
  const u = MathUtils.clamp((t-lift)/(burst-lift),0,1)
  const pull = smoothstep(t,burst-0.22,burst+1.17)
  const reveal = smoothstep(t,burst+0.85,handoff)
  const impulse = Math.exp(-(((t-burst-0.27)/0.25)**2))
  const wide = 1-smoothstep(aspect,0.45,1.05)
  let radius: number, height: number, aim: number
  focus.set(0,0,0)
  switch (shot.kind) {
    case 'skip': {
      track(t)
      const lead = -side*shot.lead*(1-travel) + shot.sway*Math.sin(Math.PI*climb)
      focus.x += lead*Math.cos(angle)
      focus.z -= lead*Math.sin(angle)
      radius = 10.7+2.2*wide
      height = 1.63+0.56*Math.cos(t*1.65)
      aim = 1.18 + 0.61*heights.x*(1-smoothstep(t,-0.32,a.y))
          + 0.29*heights.y*hop(t,a.y,b.y) + 0.23*heights.z*hop(t,b.y,c.y)
      break
    }
    case 'firefly': {
      // A low S-shaped dolly through the hovering lights, then a crane up.
      const slip = side*2.65*Math.sin(travel*Math.PI*1.6)*(1-travel)
      focus.set(slip*Math.cos(angle),0,-slip*Math.sin(angle))
      radius = 19.8-12.2*travel+3.6*wide
      height = 0.84+0.21*Math.cos(t*2.35)+hop(t,2.7,burst)*3.7
      aim = 0.98+0.26*Math.sin(t*1.4)
      break
    }
    case 'meteor': {
      // Track the first fall from the zenith, then hold the impact field.
      const first = shot.hits[0], source = shot.sources[0]
      const follow = 1-smoothstep(t,0,fall+0.08)
      focus.set(first.x,0,first.z).multiplyScalar(1-smoothstep(t,0.32,1.94))
        .addScaledVector(source,follow)
      radius = 19+9*travel+5*wide
      height = 2.3+4.3*travel
      aim = source.y*follow + 2.25 + 2.23*hop(t,fall,lift)
      break
    }
    case 'vortex': {
      // Orbit below the disk and descend with the end of the funnel.
      const fallIn = smoothstep(t,1.23,3.48)
      radius = 27+7.4*hop(t,0.3,lift)-7*fallIn+7*wide
      height = 1.45+6.1*hop(t,0.14,3.55)+2.45*fallIn
      aim = 26.3-24.7*fallIn
    }
  }

  const tilt = lerp(u*u,1,smoothstep(u,0.82,1))
  focus.y = lerp(lerp(aim,apexHeight,tilt),targetHeight,reveal)
  radius = lerp(radius,28.5+4*wide,climb) + (15.1+2.1*wide)*pull + 1.3*impulse
  radius = lerp(radius,51.6,reveal)*distance(aspect)/51.6
  height = lerp(height,6.4,climb)+7.2*pull+3.2*reveal+3.5*hop(t,burst,handoff)
  camera.position.set(focus.x+radius*Math.sin(angle),height,focus.z+radius*Math.cos(angle))
  camera.lookAt(focus)
}
