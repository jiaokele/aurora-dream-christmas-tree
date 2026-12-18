import { BufferAttribute, BufferGeometry } from 'three'
import { burst, shot } from './opening'
import * as tree from './tree'
import * as intro from './intro'
import { crystal, dust, flakes, glint } from './sprites'
import { firmament } from './sky'

const tau = Math.PI * 2
type Sample = (i: number) => number[]

function layer(name: string, count: number, sample: Sample, vertex: string,
               fragment: string, mirror = false, until = Infinity, start = 0) {
  const pos = new Float32Array(count * 3)
  const data = new Float32Array(count * 4)
  for (let i = 0; i < count; ++i) {
    const values = sample(i)
    for (let j = 0; j < 3; ++j) pos[3*i+j] = values[j]
    for (let j = 0; j < 4; ++j) data[4*i+j] = values[j+3] ?? 0
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(pos, 3))
  geometry.setAttribute('data', new BufferAttribute(data, 4))
  return { name, geometry, vertex, fragment, mirror, until, start }
}

// A local sequence keeps the same constellation through StrictMode remounts.
export function createLayers() {
  let seed = 19771225
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const scatter = () => rnd()+rnd()+rnd()-1.5
  const sky = layer('sky', 14500, () => {
    const y = rnd(), a = rnd()*tau, r = Math.sqrt(Math.max(0, 1-y*y))
    return [r*Math.cos(a), y, r*Math.sin(a)]
  }, firmament, dust)
  seed = 0xbe640781
  const snow = layer('snow', 2400, () => [
    scatter()*46, rnd()*52, scatter()*46, rnd(), rnd(), rnd(), rnd(),
  ], flakes, crystal)

  // Keep adjacent trail samples on precisely the same particle's path.
  function trails(count: number, samples: number, head: Sample, name: string,
                  shader: string, start = 0) {
    let point: number[] = []
    return layer(name, count*samples, i => {
      const j = i%samples
      if (!j) point = head(i/samples)
      return [...point, j/(samples-1)]
    }, shader, dust, true, burst, start)
  }

  function spray(count: number, speed: number) {
    return layer('spray', shot.hits.length*count, i => [
      i%shot.hits.length, 1.1+rnd()*speed, rnd()*tau, rnd(), rnd(), rnd(), rnd(),
    ], intro.splash, dust, true, burst, shot.hits[0].y)
  }

  function openingLayers() {
    switch (shot.kind) {
      case 'skip':
        return [
          layer('comet', 1950, i => [
            i<2 ? 0 : rnd()**1.35*0.92, i<2 ? i+1 : 0, 0, rnd(), rnd(), rnd(), rnd(),
          ], intro.comet, dust, true, burst),
          spray(1450, 5.5),
        ]
      case 'firefly':
        return [trails(2480, 16, () => [
          rnd()*tau, 0.38+4.87*rnd()**1.78, 0.4+14.8*Math.sqrt(rnd()), rnd(), rnd(), rnd(),
        ], 'fireflies', intro.fireflies)]
      case 'meteor': {
        const samples = 386
        return [
          layer('meteors', shot.sources.length*samples, i => {
            const j = i%samples
            return [Math.floor(i/samples), j<2 ? 0 : 0.48*(j-1)/(samples-2), j<2 ? j+1 : 0, rnd()]
          }, intro.meteors, dust, true, shot.hits[shot.hits.length-1].y+0.48),
          spray(1160, 6.5),
          trails(shot.hits.length*540, 8, i => [
            i%shot.hits.length, rnd()*tau, Math.sqrt(rnd()), rnd(), rnd(), rnd(),
          ], 'stardust', intro.stardust, shot.hits[0].y),
        ]
      }
      case 'vortex':
        return [
          layer('vortex', 17600, i => {
            const r = Math.sqrt(rnd())
            const arm = (i%6)*tau/6+scatter()*(rnd()<0.78 ? 0.23 : 1.15)
            return [arm, r, scatter(), 0.43*r+0.57*rnd(), rnd(), rnd(), i%2]
          }, intro.vortex, dust, true, burst),
          spray(1840, 4.6),
        ]
    }
  }

  function body() {
    const a = rnd()*tau
    const tier = Math.min(6, Math.floor(7*(1-Math.sqrt(rnd()))))
    const foot = tier/7
    const silk = rnd()<0.63
    // Seven overlapping skirts with fluted hems and translucent interiors.
    const u = silk ? rnd()**1.65 : rnd()
    const h = foot + u*Math.min(1-foot,0.215)
    const flute = Math.sin(7*a+u*3.1+tier)+0.46*Math.sin(13*a+u*6.2)
    const shell = 1.0 - 0.41*Math.sqrt(u) + flute*0.036 + scatter()*0.072
    const radius = 10.3*(1-h)*(silk ? shell : Math.sqrt(rnd())*0.87)
    const height = h + (1-h)*(0.013*flute+scatter()*0.017)
    const tint = silk ? 0.95-0.84*u : 0.22*rnd()
    return [a+u*0.76, Math.max(0,height), radius, tint, rnd(), rnd(), rnd()]
  }

  function garland(large: boolean) {
    const h = 0.99*(1-rnd()**0.67)
    const lane = Math.floor(rnd()*3)
    const width = large ? 1.93 : rnd()<0.79 ? 0.138 : 0.76
    return [lane, h, scatter()*width, scatter()*width, rnd(), rnd(), rnd()]
  }

  function corner(i: number) {
    const a = i*tau/10
    // The intersections of a regular pentagram lie at R / phi².
    const radius = i%2 ? 1.82*(3-Math.sqrt(5))/2 : 1.82
    return [radius*Math.sin(a), radius*Math.cos(a), 0]
  }

  function star() {
    const edge = Math.floor(rnd()*10), u = rnd()
    const p = corner(edge), q = corner(edge+1)
    const side = rnd()<0.5 ? -1 : 1
    let energy = 0.78, inset = 0, sigma = 0.032
    const kind = rnd()
    if (kind<0.25) {
      inset = rnd()*0.96
      energy = 0.31*(1-inset)+0.06
    } else if (kind<0.54) {
      inset = 1-Math.sqrt(rnd())
      energy = 0.17
    } else if (kind<0.70) {
      sigma = 0.38
      energy = 0.13
    }
    const f = kind<0.25 ? 0 : u
    const x = (p[0]*(1-f)+q[0]*f)*(1-inset)
    const y = (p[1]*(1-f)+q[1]*f)*(1-inset)
    const z = side*(0.046+0.51*inset)
    return [x+sigma*scatter(), y+sigma*scatter(), z+sigma*scatter(),
            (edge+f)/10, energy, rnd(), rnd()]
  }

  // Every ray consists entirely of future boughs, lights or facets. Longer
  // wakes have lower launch velocities, so the whole ray starts at the apex.
  function ray(i: number) {
    const a = rnd()*tau, u = rnd(), v = 2*rnd()-1
    const tone = rnd(), length = rnd()
    if (shot.pattern === 'rings' && i%5 !== 4) {
      const hoop = i%4
      const r = [13.1, 10.7, 8.25, 5.7][hoop]*(1+0.033*v)
      const tilt = [0.37, -0.84, 1.06, -0.38][hoop]
      const turn = hoop*1.23
      const x = Math.cos(a)*r, y = Math.sin(a)*Math.cos(tilt)*r
      return {
        x: x*Math.cos(turn)-y*Math.sin(turn), y: x*Math.sin(turn)+y*Math.cos(turn),
        z: r*Math.sin(a)*Math.sin(tilt)+0.31*v, tail: 0.075+0.18*length,
        tone: (hoop+tone*0.48)/4, drop: 0.62,
      }
    }
    if (shot.pattern === 'galaxy') {
      const radius = 1.95+11.6*Math.sqrt(u)
      const arm = (i%5)*tau/5 + shot.bloom.w*(1.58*u-0.71) + v*(i%7 ? 0.15 : 0.54)
      return {
        x: radius*Math.cos(arm), y: radius*Math.sin(arm),
        z: Math.sin(a)*(1.08+3.5*u)+1.32*Math.sin(arm*2),
        tail: 0.26+0.39*length, tone: (i%5+tone*0.77)/5, drop: 0.63+0.62*length,
      }
    }
    const shell = shot.pattern === 'rings' ? 2 : i%10<5 ? 0 : i%10<8 ? 1 : 2
    const radius = [13.0, 9.75, 6.38][shell]*(0.88+0.16*u)
    const r = radius*Math.sqrt(Math.max(0,1-v*v))
    return {
      x: r*Math.cos(a), y: radius*v+1.42, z: r*Math.sin(a),
      tail: 0.46+0.39*length, tone: (shell+tone)/3, drop: 2.42+1.95*length,
    }
  }

  function treeLayer(name: string, count: number, sample: Sample, vertex: string,
                     fragment: string, stride: number) {
    const result = layer(name, count, sample, vertex, fragment, true, Infinity, burst)
    const jet = new Float32Array(count*4)
    const flare = new Float32Array(count*2)
    let launch = ray(0)
    for (let i=0; i<count; ++i) {
      const j = i%stride
      if (i && !j) launch = ray(i/stride)
      const lag = j ? (j-0.4+0.8*rnd())/stride : 0
      const speed = 1-launch.tail*lag
      const blur = 0.024+lag*(rnd()<0.93 ? 0.27 : 1.25)
      jet[4*i] = launch.x*speed+blur*scatter()
      jet[4*i+1] = launch.y*speed+blur*scatter()
      jet[4*i+2] = launch.z*speed+blur*scatter()
      jet[4*i+3] = lag
      flare[2*i] = launch.tone
      flare[2*i+1] = launch.drop*speed*speed
    }
    result.geometry.setAttribute('jet', new BufferAttribute(jet, 4))
    result.geometry.setAttribute('flare', new BufferAttribute(flare, 2))
    return result
  }

  const opening = openingLayers()
  // Changing the story or shell doesn't redistribute the settled tree.
  seed = 0x51ed270b
  return [
    sky, snow, ...opening,
    layer('shock', 1450, () => [rnd()*tau,0,0,rnd(),rnd(),rnd()],
          intro.shock, dust, true, burst+0.83/shot.bloom.z, burst),
    treeLayer('mist', 78500, body, tree.nebula, dust, 128),
    treeLayer('ribbons', 17300, () => garland(false), tree.stream, glint, 76),
    treeLayer('jewels', 394, () => garland(true), tree.diamonds, glint, 1),
    treeLayer('crown', 3280, star, tree.crown, dust, 64),
    treeLayer('tips', 5, i => [...corner(2*i),i/5,1,rnd(),rnd()], tree.tips, glint, 1),
  ]
}
