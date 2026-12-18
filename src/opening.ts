import { MathUtils, Vector2, Vector3, Vector4 } from 'three'

export const burst = 5.32
export const lift = 3.6
export const fall = 1.16
export const apexHeight = 16.5
export const captureStart = 6.26
export const crownSpark = 11.54
export const handoff = 12.4
export const firstSweep = handoff + 3
export const sweepSeconds = 8.6
export const cycleSeconds = sweepSeconds + 12

export function random() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues)
    return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
  return Math.random()
}

const range = (lo: number, hi: number) => random() * (hi - lo) + lo
const direction = () => random() < 0.5 ? -1 : 1
const stories = ['skip', 'firefly', 'meteor', 'vortex'] as const
const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
export const forceRgb = params.get('rgb') === '1'

function chooseStory() {
  const key = 'aurora.intro'
  let last: string | null = null
  try { last = sessionStorage.getItem(key) } catch { /* Private browsing. */ }
  const pool = stories.filter(name => name !== last)
  const kind = stories.find(name => name === params.get('intro')) ?? pool[Math.floor(random()*pool.length)]
  try { sessionStorage.setItem(key, kind) } catch { /* Storage is optional. */ }
  return kind
}

function opening() {
  const kind = chooseStory()
  const bearing = range(-Math.PI, Math.PI)
  const side = direction()
  const approach = range(0.22, 0.82)
  // The Y component of a water mark is its contact time.
  function mark(radius: number, time: number, bend: number) {
    const a = bearing + side * (Math.PI / 2 - approach + bend)
    return new Vector3(radius * Math.sin(a), time, radius * Math.cos(a))
  }
  const skips = [
    mark(range(12.6, 14.5), range(1.06, 1.26), 0),
    mark(range(5.35, 6.5), range(2.33, 2.51), range(-0.13, 0.13)),
    new Vector3(0, lift, 0),
  ]
  const entry = mark(range(7.2, 8.65), 0, range(-0.16, 0.16)).add(skips[0])
  let hits = skips
  const sources: Vector3[] = []
  if (kind === 'meteor') {
    const count = 5 + Math.floor(random()*3)
    const right = new Vector3(Math.cos(bearing),0,-Math.sin(bearing))
    const back = new Vector3(-Math.sin(bearing),0,-Math.cos(bearing))
    hits = Array.from({ length: count }, (_, i) => {
      const f = i/(count-1)
      const sign = i%2 ? -side : side
      const time = fall + (lift-fall-0.07)*f + (i ? range(-0.042,0.042) : 0)
      // Fixed vectors keep each whole tail on a single perspective line.
      sources.push(right.clone().multiplyScalar(sign*range(7.4,12.8))
        .addScaledVector(back,range(3,8)).setY(range(24,29)))
      return right.clone().multiplyScalar(sign*range(1.4,4.4)*(1-f))
        .addScaledVector(back,range(-2.2,2.2)*(1-f)).setY(time)
    })
  } else if (kind !== 'skip') {
    hits = [new Vector3(0, kind === 'vortex' ? 3.08 : 4.15, 0)]
  }

  const orbit = direction()
  const arc = { skip: 1.02, firefly: 0.72, meteor: 0.53, vortex: 1.42 }[kind]*range(0.88,1.14)
  const pattern = (['willow', 'rings', 'galaxy'] as const)[Math.floor(random() * 3)]
  return {
    kind, hits, skips, sources, entry: new Vector2(entry.x, entry.z),
    heights: new Vector3(range(5.65, 6.8), range(2.63, 3.38), range(1.7, 2.27)),
    spiral: new Vector3(direction()*range(2.12, 3.18), range(1, 1.55), range(-Math.PI, Math.PI)),
    pattern,
    // Orient the blast in the plane of the lens at ignition.
    bloom: new Vector4(bearing + orbit*arc, direction()*range(0.23, 0.48),
      range(0.95, 1.1), pattern === 'galaxy' ? direction()*range(1.35, 1.95) : 0),
    // Capture winding, duration, extra flight to the tip and local stagger.
    gather: new Vector4(direction(), range(2.52, 2.82), range(1.42, 1.72), range(0.25, 0.40)),
    bearing, side, orbit, arc, lead: range(1.55, 2.12), sway: range(-0.52, 0.52),
  }
}

// One take even when React remounts the scene in StrictMode.
export const shot = opening()

export function azimuthAt(t: number) {
  const { smoothstep } = MathUtils
  const up = smoothstep(t,lift,burst)
  const travel = smoothstep(t,0,lift)
  let sweep: number
  switch (shot.kind) {
    case 'skip': sweep = -0.31+0.52*travel+0.79*up; break
    case 'firefly': sweep = 0.29*Math.sin(travel*Math.PI*2)+up; break
    case 'meteor': sweep = -0.28*travel+1.28*up; break
    case 'vortex': sweep = -0.68+1.21*smoothstep(t,0,burst)+0.47*up
  }
  return shot.bearing + shot.orbit*shot.arc*(sweep-smoothstep(t,burst,handoff))
}
