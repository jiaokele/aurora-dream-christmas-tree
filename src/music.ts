import { azimuthAt, burst, captureStart, crownSpark, cycleSeconds, fall, firstSweep, handoff, lift, shot } from './opening'

// 极光冬夜星愿 · D major, 3/4. Bass, then four open strings from low to high.
// The C# above G and the B over A carry the colour across the cadences.
const D  = [38, 50, 57, 61, 66] // Dmaj7
const D9 = [42, 50, 57, 62, 64] // Dadd9/F#
const G  = [31, 50, 54, 59, 62] // Gmaj7
const GL = [31, 47, 54, 61, 62] // Gmaj7(#11)
const Bm = [35, 50, 54, 57, 61] // Bm9
const Em = [40, 52, 55, 62, 66] // Em9
const Fsm = [42, 49, 57, 61, 64] // F#m7
const A  = [33, 52, 57, 59, 61] // Aadd9
const As = [33, 52, 55, 59, 62] // A9sus4
const beat = 60/72
const bar = beat*3

// Each row has six eighth-note positions. Zeros leave space for the hall.
type Measure = [number[], number, number, number, number, number, number]
const score: Measure[] = [
  // A · A small rising sixth, answered a step lower across the water.
  [D,  69, 0, 78, 76, 73, 0], [G,  71, 0,  0, 69, 66, 0],
  [Bm, 66, 0, 74, 73, 71, 0], [A,  69, 0,  0,  0, 64, 0],
  [D9, 66, 0, 69, 74, 76, 0], [GL, 73, 0, 71,  0, 69, 66],
  [Em, 67, 0, 71,  0, 76, 0], [As, 74, 0,  0,  0,  0, 0],

  [D,  69, 0, 78, 76, 73, 74],[G,  71, 0,  0,  0, 69, 0],
  [Bm, 74, 0, 78, 81, 78, 0], [Fsm,76, 0, 73,  0, 69, 0],
  [G,  71, 0, 74,  0, 78, 0], [D9, 76, 0, 74, 73, 69, 0],
  [Em, 67, 0, 71, 74, 76, 0], [A,  73, 0,  0,  0,  0, 76],

  // B · The same interval opens out into the upper octave.
  [G,  79, 0, 78, 74, 71, 74],[A,  81, 0, 76,  0, 73, 76],
  [Bm, 83, 0, 81, 78, 74, 0], [D9, 76, 0, 78,  0, 69, 0],
  [GL, 71, 0, 78,  0, 79, 81],[D,  85, 0, 81, 78, 76, 0],
  [Em, 79, 0, 78, 76, 71, 0], [As, 74, 0,  0,  0, 69, 0],

  // C · Let the harp finish the phrases, then a pickup into A.
  [Bm, 66, 0,  0,  0, 74, 0], [Fsm,73, 0,  0,  0,  0, 0],
  [G,  71, 0,  0, 69, 66, 0], [D9, 64, 0,  0,  0,  0, 0],
  [Em, 67, 0,  0,  0, 71, 0], [GL, 73, 0,  0,  0, 74, 0],
  [As, 69, 0,  0,  0,  0, 0], [A,   0, 0,  0,  0, 64, 66],
]

type Voice = 'pad' | 'cello' | 'glass' | 'harp' | 'drop' | 'chime' | 'trail'
type Play = (time: number, voice: Voice, note: number, length: number, level: number, pan?: number) => void

// Follow the camera around the rising column, closing the stereo arc at ignition.
const rise = burst-lift
function climb(notes: number[], strike: (time: number, note: number, f: number, pan: number) => void) {
  notes.forEach((note, i) => {
    const f = 1-(1-i/notes.length)**1.42
    const time = lift+rise*f
    const turn = shot.kind === 'skip' ? f : f*(0.25+0.75*f)
    const phase = shot.spiral.z+shot.spiral.x*Math.PI*2*turn+azimuthAt(time)
    strike(time, note, f, 0.56*Math.sin(Math.PI*f)*Math.cos(phase))
  })
}

function prelude(play: Play) {
  const bed = shot.kind === 'firefly' ? 0.58 : 1
  play(0, 'pad', 50, burst+1, 0.063*bed, -0.28)
  play(0, 'pad', 57, burst+1, 0.052*bed, 0.28)
  switch (shot.kind) {
    case 'skip': {
      const drops = [[74, 1.9, 0.113], [78, 2, 0.12], [81, 2.3, 0.128]]
      shot.hits.slice(0,drops.length).forEach(({ y }, i) => {
        const [note, length, level] = drops[i]
        play(y, 'drop', note, length, level, shot.side*(0.48-0.24*i))
      })
      play(lift, 'cello', 38, rise+1.3, 0.103)
      climb([57, 62, 66, 69, 74, 76, 78, 81, 85, 88], (time, note, f, pan) => {
        play(time, 'chime', note, 2.3, 0.034+0.016*f, pan)
      })
      break
    }
    case 'firefly': {
      // Uneven pairs of low calls and tiny high answers drift in from the sides.
      const lights = [
        [0.04, 71, -0.56], [0.12, 81, 0.43], [0.26, 66, 0.62], [0.32, 78, -0.35],
        [0.48, 74, -0.64], [0.59, 83, 0.31], [0.72, 69, 0.45], [0.78, 76, -0.38],
        [0.88, 71, -0.22], [0.94, 78, 0.17],
      ]
      lights.forEach(([f, note, pan], i) => {
        if (i%2) play(lift*f, 'glass', note, 1.32, 0.032+0.009*f, pan*shot.side)
        else play(lift*f, 'chime', note, 1.85, 0.048, pan*shot.side)
      })
      play(lift, 'cello', 38, rise+1.4, 0.078)
      play(lift, 'pad', 54, rise+1.5, 0.056, -0.42)
      play(lift, 'pad', 62, rise+1.5, 0.043, 0.42)
      for (const { y } of shot.hits) play(y, 'glass', 81, 2.2, 0.049)
      climb([50, 54, 57, 62, 64, 66, 69, 71, 74, 76, 78, 81], (time, note, f, pan) => {
        play(time, 'harp', note, 1.95, 0.038+0.026*f, pan)
      })
      break
    }
    case 'meteor': {
      // Each descending figure ends on its own water mark. Leave headroom
      // for the extra overlapping tails in a seven-meteor take.
      const trails = [[81, 78, 74, 69], [83, 81, 78, 74], [78, 76, 74, 66], [86, 83, 81, 78]]
      const scale = Math.sqrt(5/Math.max(5,shot.hits.length))
      shot.hits.forEach(({ y }, i) => {
        const [high, mid, low, water] = trails[i%trails.length]
        const side = shot.side*(i%2 ? -1 : 1)
        const pan = side*0.29*(1-i/Math.max(1,shot.hits.length-1))
        play(y-0.92*fall, 'trail', high, 1.12, 0.031*scale, side*0.66)
        play(y-0.49*fall, 'trail', mid, 0.98, 0.038*scale, side*0.43)
        play(y-0.19*fall, 'trail', low, 0.83, 0.044*scale, side*0.13+pan)
        play(y, 'drop', water, 1.82, 0.097*scale, pan)
      })
      play(lift, 'cello', 38, rise+1.55, 0.124)
      const harmony = [45, 54, 59, 64]
      harmony.forEach((note, i) => {
        play(lift+0.14*i, 'pad', note, rise+1.45, 0.049, i*0.38-0.57)
      })
      climb([50, 57, 62, 66, 69, 74, 78, 83], (time, note, f, pan) => {
        play(time, 'chime', note, 2.35, 0.038+0.021*f, pan)
        play(time, 'harp', note-12, 1.84, 0.037+0.015*f, -pan)
      })
      break
    }
    case 'vortex': {
      play(0, 'pad', 47, burst+0.8, 0.062, -0.57)
      play(0.18, 'pad', 66, burst, 0.039, 0.57)
      play(0.53, 'pad', 64, burst-0.4, 0.031, -0.36)
      const spiral = [86, 81, 78, 76, 74, 69, 66, 64, 62, 57, 54]
      for (const { y } of shot.hits) {
        spiral.forEach((note, i) => {
          const f = 1-(1-i/spiral.length)**1.32
          const pan = 0.67*(1-f)*Math.sin(shot.spiral.z+Math.sign(shot.spiral.x)*9*f)
          play(0.48+(y-0.48)*f, 'harp', note, 2.45, 0.032+0.035*f, pan)
        })
        play(y, 'cello', 38, burst-y+1.4, 0.128)
        play(y, 'harp', 50, 3.2, 0.095)
        play(y, 'drop', 74, 2.85, 0.106)
        play(y+0.09, 'chime', 69, 3.15, 0.056, -0.62)
        play(y+0.17, 'chime', 81, 2.7, 0.037, 0.62)
      }
      // The two returning arms answer each other an octave apart.
      climb([54, 57, 62, 64, 66, 69, 71, 74], (time, note, f, pan) => {
        play(time, 'harp', note, 2.15, 0.048+0.017*f, pan)
        play(time+0.065, 'chime', note+12, 2.45, 0.026+0.018*f, -pan)
      })
      break
    }
  }

  // Resolve all four takes into the same Gmaj7 bloom and Aadd9 pickup.
  play(burst, 'cello', 31, 4.7, 0.125)
  play(burst, 'chime', 78, 3.8, 0.041, -0.38)
  play(burst+0.055, 'chime', 83, 3.3, 0.031, 0.38)
  G.slice(1).forEach((note, i) => {
    play(burst, 'glass', note+12, 4.6, 0.055, i*0.34-0.51)
    play(burst, 'pad', note, 4.8, 0.053, 0.45-i*0.3)
  })
  const capture = captureStart+shot.gather.y
  A.slice(1).forEach((note, i) => {
    play(capture, 'pad', note, handoff-capture+1.1, 0.047, i*0.28-0.42)
    play(capture+i*0.36, 'harp', note+12, 2.5, 0.063, shot.gather.x*(i*0.36-0.54))
  })
  play(crownSpark, 'glass', 81, 3.5, 0.083)
}

// The shot is immutable. Write its cues once, then use the same scheduling
// window and late-unlock rules as the looping score.
const openingNotes: Parameters<Play>[] = []
prelude((...note) => openingNotes.push(note))

function measure(index: number, play: Play) {
  const n = index % score.length
  const [chord, ...melody] = score[n]
  const chorus = n >= 16 && n < 24
  const quiet = n >= 24
  const intensity = chorus ? 1.12 : quiet ? 0.74 : 0.94
  const time = handoff + index*bar
  const alternate = Math.floor(index/score.length) % 2 === 1
  play(time, 'cello', chord[0], bar+0.46, 0.115*intensity)
  for (let i = 1; i <= 4; i++) {
    play(time, 'pad', chord[i], bar+1.15, 0.044*intensity, i*0.32-0.8)
  }
  const pattern = quiet ? [1,0,3,0,0,0] : chorus ? [1,2,3,4,3,2]
    : (n%2 === 0) !== alternate ? [1,2,0,4,0,3] : [1,0,3,0,2,0]
  melody.forEach((note, i) => {
    const at = time + i*beat/2
    if (note) {
      play(at, 'glass', note, i === 0 ? 3.35 : 2.35, (i === 0 ? 0.096 : 0.076)*intensity,
        0.14*Math.sin(index*0.82+i*0.32))
    }
    const string = pattern[i]
    if (string) play(at+0.026, 'harp', chord[string] + (i === 3 ? 12 : 0),
      1.86, (0.051-0.003*i)*intensity, i*0.17-0.46)
  })
}

function shimmer(index: number, play: Play) {
  const start = firstSweep + cycleSeconds*index
  const strings = [1, 2, 3, 4, 2, 3, 4]
  strings.forEach((string, i) => {
    const time = start + i*(0.15-i*0.006)
    const [chord] = score[Math.floor((time-handoff)/bar) % score.length]
    play(time, 'harp', chord[string]+(i < 4 ? 12 : 24), 2.85, 0.047-i*0.003, i*0.21-0.63)
  })
}

// Early reflections have different arrival times at each ear. Filtering the
// diffuse tail progressively damps the top octave without dulling the attack.
function hall(ctx: AudioContext) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(2, Math.floor(rate*3.65), rate)
  for (let ear = 0; ear < 2; ear++) {
    const signal = buffer.getChannelData(ear)
    let low = 0
    for (let i = Math.floor(rate*0.031); i < signal.length; i++) {
      const u = i/signal.length
      low += (2*Math.random()-1-low)*(0.57-0.47*u)
      signal[i] = low*(1-u)**3.8
    }
    for (const ms of [19, 33, 48, 72, 94]) {
      signal[Math.round(rate*(ms+ear*3)/1000)] += 21/ms
    }
  }
  return buffer
}

function disconnect(...nodes: AudioNode[]) {
  for (const node of nodes) {
    try { node.disconnect() } catch { /* A closed device can invalidate its nodes. */ }
  }
}

function ensemble(ctx: AudioContext) {
  const gain = (level: number) => {
    const node = ctx.createGain()
    node.gain.value = level
    return node
  }
  const filter = (hz: number) => {
    const node = ctx.createBiquadFilter()
    node.type = 'lowpass'
    node.frequency.value = hz
    node.Q.value = 0.45
    return node
  }
  const pan = (value: number) => {
    const node = ctx.createStereoPanner()
    node.pan.value = value
    return node
  }

  const mix = gain(1)
  const master = gain(0)
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -18
  compressor.knee.value = 14
  compressor.ratio.value = 2.6
  compressor.attack.value = 0.009
  compressor.release.value = 0.32
  const rumble = filter(28)
  rumble.type = 'highpass'
  mix.connect(rumble).connect(compressor).connect(master).connect(ctx.destination)

  const keys = filter(8400)
  const strings = filter(1250)
  const breath = ctx.createOscillator()
  breath.frequency.value = 0.067
  breath.connect(gain(490)).connect(strings.frequency)
  breath.start()
  keys.connect(mix)
  strings.connect(mix)
  const room = ctx.createConvolver()
  room.buffer = hall(ctx)
  keys.connect(room)
  strings.connect(gain(0.54)).connect(room)
  room.connect(gain(0.33)).connect(mix)

  // Alternate the sides of each repeat. Both passes are attenuated and
  // low-passed, with a complete round-trip gain well below unity.
  const left = ctx.createDelay(1), right = ctx.createDelay(1)
  left.delayTime.value = right.delayTime.value = beat/2
  const l = filter(3600), r = filter(3200)
  keys.connect(gain(0.17)).connect(left).connect(l)
  l.connect(pan(-0.76)).connect(mix)
  l.connect(gain(0.58)).connect(right).connect(r)
  r.connect(pan(0.76)).connect(mix)
  r.connect(gain(0.48)).connect(left)

  const sound: Play = (at, voice, note, length, level, position = 0) => {
    const base = 440*2**((note-69)/12)
    const sustained = voice === 'pad' || voice === 'cello'
    const output = pan(position)
    output.connect(sustained ? strings : keys)
    const velocity = level*(0.94+0.12*Math.random())
    let playing = 0

    function partial(ratio: number, weight: number, attack: number, tail: number,
                     type: OscillatorType = 'sine', bend = 1) {
      const hz = base*ratio
      if (hz > Math.min(9200, ctx.sampleRate*0.43)) return
      const osc = ctx.createOscillator()
      const env = gain(0)
      const peak = velocity*weight
      const end = at+tail
      const rise = Math.min(attack, tail*0.34)
      osc.type = type
      osc.frequency.setValueAtTime(hz*bend, at)
      if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(hz, at+Math.min(rise*3, 0.16))
      env.gain.setValueAtTime(0, at)
      env.gain.linearRampToValueAtTime(peak, at+rise)
      if (sustained) {
        env.gain.linearRampToValueAtTime(peak*0.81, at+tail*0.61)
      }
      env.gain.exponentialRampToValueAtTime(peak*0.001, end-0.009)
      env.gain.linearRampToValueAtTime(0, end)
      osc.connect(env).connect(output)
      playing++
      osc.onended = () => {
        disconnect(osc, env)
        if (--playing === 0) disconnect(output)
      }
      osc.start(at)
      osc.stop(end+0.004)
    }

    switch (voice) {
      case 'pad':
        partial(0.9978, 0.47, 0.96, length)
        partial(1.0022, 0.38, 1.19, length, 'triangle')
        partial(2.001, 0.14, 1.25, length)
        break
      case 'cello':
        partial(1, 0.73, 0.44, length, 'sine', 0.995)
        partial(2, 0.24, 0.61, length, 'triangle')
        partial(3.002, 0.09, 0.78, length)
        break
      case 'harp':
        partial(1, 0.83, 0.012, length, 'triangle')
        partial(2.003, 0.24, 0.008, length*0.36)
        break
      case 'drop':
        partial(1, 0.91, 0.008, length, 'sine', 0.86)
        partial(2.01, 0.31, 0.005, 0.55, 'sine', 0.91)
        partial(3.96, 0.13, 0.003, 0.21)
        break
      case 'trail':
        // Settle gently from above, with a short, softer upper partial.
        partial(1, 0.84, 0.039, length, 'sine', 1.035)
        partial(2.006, 0.16, 0.017, length*0.47, 'sine', 1.024)
        break
      case 'chime':
        partial(1, 0.85, 0.11, length, 'sine', 0.984)
        partial(3.01, 0.15, 0.045, length*0.51)
        break
      case 'glass':
        partial(1, 0.87, 0.013, length)
        partial(2.002, 0.21, 0.009, length*0.52)
        partial(4.08, 0.10, 0.005, length*0.22)
        partial(5.43, 0.042, 0.004, length*0.11)
    }
  }

  function fade(level: number, seconds: number) {
    const volume = master.gain, now = ctx.currentTime
    const current = volume.value
    volume.cancelScheduledValues(now)
    volume.setValueAtTime(current, now)
    volume.linearRampToValueAtTime(level, now+seconds)
  }

  return { sound, fade, breath, left, right, master }
}

function close(ctx: AudioContext) {
  try {
    ctx.onstatechange = null
    if (ctx.state !== 'closed') void ctx.close().catch(() => {})
  } catch { /* The browser may already have released the device. */ }
}

// Drive a short scheduling window from the rendered clock. There is no
// setInterval to drift during shader compilation, tab suspension or a resize.
export function createMusic() {
  if (typeof window === 'undefined') return { tick() {}, dispose() {} }
  let ctx: AudioContext | undefined
  let band: ReturnType<typeof ensemble> | undefined
  let muted = false
  let until = -1
  let lastAudioTime = -1
  const volume = () => muted ? 0 : 0.83

  function unlock() {
    try {
      if (!ctx || ctx.state === 'closed') {
        band = undefined
        lastAudioTime = -1
        const Audio = window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Audio) return
        ctx = new Audio()
      }
      // Do not await this promise. Some policies leave it pending until input.
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    } catch { /* A gesture can retry a blocked constructor or resume. */ }
  }

  function key(event: KeyboardEvent) {
    unlock()
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
    if (event.code !== 'KeyM' && event.key?.toLowerCase() !== 'm') return
    muted = !muted
    try { band?.fade(volume(), muted ? 0.32 : 0.9) } catch { /* Interrupted device. */ }
  }

  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('wheel', unlock, { capture: true, passive: true })
  window.addEventListener('keydown', key, true)
  unlock()

  function tick(t: number) {
    if (!ctx) return
    try {
      if (ctx.state !== 'running') {
        lastAudioTime = -1
        return
      }
      if (!band) {
        band = ensemble(ctx)
        band.fade(volume(), 1.12)
      }
      const now = ctx.currentTime
      const join = lastAudioTime < 0 || now-lastAudioTime > 0.35
      lastAudioTime = now
      const start = join ? Math.max(t, until) : until
      const end = t+0.085
      const { sound } = band
      const schedule: Play = (time, voice, pitch, length, level, pan) => {
        if (time >= end) return
        if (time >= start) {
          sound(now+Math.max(0.004, time-t), voice, pitch, length, level, pan)
        } else if (join && time < t && (voice === 'pad' || voice === 'cello')) {
          // Pick up a sustained chord partway through its envelope. Never
          // replay old water impacts, fireworks or melody notes on unlock.
          const remaining = time+length-t
          if (remaining > 0.32) sound(now+0.004, voice, pitch, remaining, level, pan)
        }
      }
      if (t < handoff+1.2) {
        for (const note of openingNotes) schedule(...note)
      }
      for (let i = Math.max(0, Math.floor((t-handoff)/bar)); handoff+i*bar < end; i++) {
        measure(i, schedule)
      }
      for (let i = Math.max(0, Math.floor((t-firstSweep)/cycleSeconds)); firstSweep+i*cycleSeconds < end; i++) {
        shimmer(i, schedule)
      }
      until = end
    } catch {
      // Audio is optional on restricted WebViews. Keep the render loop alive.
      close(ctx)
      ctx = undefined
      band = undefined
      lastAudioTime = -1
    }
  }

  function dispose() {
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('wheel', unlock, true)
    window.removeEventListener('keydown', key, true)
    const audio = ctx, instruments = band
    ctx = undefined
    band = undefined
    if (!audio) return
    try {
      if (instruments && audio.state === 'running') {
        const { breath, left, right, master, fade } = instruments
        fade(0, 0.035)
        // Let the last fade finish on the audio clock, even without another frame.
        audio.onstatechange = () => { if (audio.state !== 'running') close(audio) }
        breath.onended = () => {
          disconnect(left, right, master)
          close(audio)
        }
        breath.stop(audio.currentTime+0.045)
        return
      }
    } catch { /* Fall through to immediate release. */ }
    close(audio)
  }
  return { tick, dispose }
}
