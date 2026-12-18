// Motore musicale procedurale (stile musica d'ascensore / lounge).
// Tutto generato con la Web Audio API: nessun file audio, nessun dato inviato.
import {
  DEFAULT_VOLUME, DUCK_FACTOR, PHRASE_BARS, STEPS_PER_BAR, TRACKS, buildPhrase, clampVolume,
  effectiveGain, midiToFreq, pickNextTrack, trackDuration,
  type BarPlan, type TrackDef,
} from './theory'

const STORAGE_KEY = 'escape.music'
const LOOKAHEAD = 1.2 // secondi pianificati in anticipo
const TICK_MS = 250 // sveglia dello scheduler (non suona note)
const CROSSFADE = 3

type Bus = { gain: GainNode; lfo: OscillatorNode; trem: GainNode; track: TrackDef }

type Settings = { volume: number; muted: boolean }

function loadSettings(): Settings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (raw) {
      const p = JSON.parse(raw) as Partial<Settings>
      return { volume: clampVolume(typeof p.volume === 'number' ? p.volume : DEFAULT_VOLUME), muted: p.muted === true }
    }
  } catch { /* ignora */ }
  return { volume: DEFAULT_VOLUME, muted: false }
}

function saveSettings() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch { /* ignora */ }
}

const settings: Settings = loadSettings()
let ducked = false
let ctx: AudioContext | null = null
let master: GainNode | null = null
let reverbIn: GainNode | null = null
let noiseBuf: AudioBuffer | null = null
let running = false
let timer: ReturnType<typeof setTimeout> | null = null

let trackIndex = -1
let bus: Bus | null = null
let phrase: BarPlan[] = []
let phraseCount = 0
let cursorTime = 0
let barNo = 0
let step = 0
let trackEnd = 0
const listeners = new Set<(name: string) => void>()

function notify() {
  const n = currentTrackName()
  listeners.forEach((cb) => { try { cb(n) } catch { /* ignora */ } })
}

function applyGain(fast = false) {
  if (!ctx || !master) return
  const g = effectiveGain(settings.volume, settings.muted, ducked)
  master.gain.setTargetAtTime(g, ctx.currentTime, fast ? 0.03 : 0.15)
}

function makeImpulse(c: AudioContext): AudioBuffer {
  const len = Math.floor(c.sampleRate * 1.6)
  const buf = c.createBuffer(2, len, c.sampleRate)
  let s = 12345
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      const r = (s / 4294967296) * 2 - 1
      d[i] = r * Math.pow(1 - i / len, 3)
    }
  }
  return buf
}

function init(): boolean {
  if (ctx) return true
  try {
    const Ctor: typeof AudioContext | undefined =
      typeof window !== 'undefined'
        ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined
    if (!Ctor) return false
    const c = new Ctor()
    const comp = c.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 4
    comp.attack.value = 0.01
    comp.release.value = 0.25
    master = c.createGain()
    master.gain.value = 0
    master.connect(comp)
    comp.connect(c.destination)
    const conv = c.createConvolver()
    conv.buffer = makeImpulse(c)
    reverbIn = c.createGain()
    reverbIn.gain.value = 1
    const wet = c.createGain()
    wet.gain.value = 0.28
    reverbIn.connect(conv)
    conv.connect(wet)
    wet.connect(master)
    // rumore bianco condiviso per spazzole e charleston
    const nl = c.sampleRate
    noiseBuf = c.createBuffer(1, nl, c.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1
    ctx = c
    return true
  } catch {
    ctx = null
    return false
  }
}

function makeBus(track: TrackDef, at: number, fadeIn: number): Bus {
  const c = ctx!
  const gain = c.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(1, at + fadeIn)
  const trem = c.createGain()
  trem.gain.value = 1 - track.timbre.tremDepth / 2
  const lfo = c.createOscillator()
  lfo.frequency.value = track.timbre.tremRate
  const depth = c.createGain()
  depth.gain.value = track.timbre.tremDepth / 2
  lfo.connect(depth)
  depth.connect(trem.gain)
  lfo.start(at)
  trem.connect(gain) // piano e melodia passano dal tremolo
  gain.connect(master!)
  gain.connect(reverbIn!)
  return { gain, lfo, trem, track }
}

function retireBus(b: Bus, at: number, fade: number) {
  if (!ctx) return
  b.gain.gain.cancelScheduledValues(at)
  b.gain.gain.setValueAtTime(b.gain.gain.value, at)
  b.gain.gain.linearRampToValueAtTime(0, at + fade)
  b.lfo.stop(at + fade + 0.1)
  setTimeout(() => { try { b.gain.disconnect(); b.trem.disconnect() } catch { /* ignora */ } }, (fade + 0.5 + Math.max(0, at - ctx!.currentTime)) * 1000)
}

function ep(b: Bus, t: number, midi: number, dur: number, vel: number) {
  const c = ctx!
  const tm = b.track.timbre
  const f = midiToFreq(midi)
  const out = c.createGain()
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = Math.min(tm.cutoff, f * 8)
  const peak = vel
  const hold = Math.max(dur, 0.1)
  out.gain.setValueAtTime(0.0001, t)
  out.gain.linearRampToValueAtTime(peak, t + tm.attack)
  out.gain.setTargetAtTime(peak * tm.sustain, t + tm.attack, tm.decay / 3)
  out.gain.setTargetAtTime(0.0001, t + hold, tm.release / 3)
  const end = t + hold + tm.release * 1.5
  const o1 = c.createOscillator()
  o1.type = 'sine'
  o1.frequency.value = f
  const o2 = c.createOscillator()
  o2.type = 'triangle'
  o2.frequency.value = f * 2.003
  const g2 = c.createGain()
  g2.gain.value = 0.25
  // "tine" brillante che decade in fretta
  const o3 = c.createOscillator()
  o3.type = 'sine'
  o3.frequency.value = f * tm.tineRatio
  const g3 = c.createGain()
  g3.gain.setValueAtTime(tm.tine * 0.5, t)
  g3.gain.setTargetAtTime(0.0001, t, 0.08)
  o1.connect(out); o2.connect(g2); g2.connect(out); o3.connect(g3); g3.connect(out)
  out.connect(lp)
  lp.connect(b.trem)
  for (const o of [o1, o2, o3]) { o.start(t); o.stop(end) }
}

function bass(b: Bus, t: number, midi: number, dur: number) {
  const c = ctx!
  const f = midiToFreq(midi)
  const out = c.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.linearRampToValueAtTime(0.5, t + 0.02)
  out.gain.setTargetAtTime(0.0001, t + dur * 0.8, 0.08)
  const o = c.createOscillator()
  o.type = 'triangle'
  o.frequency.value = f
  const o2 = c.createOscillator()
  o2.type = 'sine'
  o2.frequency.value = f / 2
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 500
  o.connect(lp); o2.connect(lp); lp.connect(out); out.connect(b.gain)
  const end = t + dur + 0.5
  o.start(t); o2.start(t); o.stop(end); o2.stop(end)
}

function noise(b: Bus, t: number, kind: 'hat' | 'brush', vel: number) {
  const c = ctx!
  const src = c.createBufferSource()
  src.buffer = noiseBuf
  src.loopStart = Math.random() * 0.5
  const f = c.createBiquadFilter()
  const g = c.createGain()
  const len = kind === 'hat' ? 0.05 : 0.22
  if (kind === 'hat') { f.type = 'highpass'; f.frequency.value = 7000 }
  else { f.type = 'bandpass'; f.frequency.value = 4500; f.Q.value = 0.7 }
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vel, t + (kind === 'hat' ? 0.003 : 0.05))
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(f); f.connect(g); g.connect(b.gain)
  src.start(t, Math.random() * 0.5, len + 0.05)
}

function scheduleStep(b: Bus, t: number, bar: BarPlan, s: number, eighth: number) {
  const track = b.track
  // accordi
  if (track.comp.includes(s)) {
    const long = s === 0 ? eighth * 6 : eighth * 2.5
    const vel = s === 0 ? 0.11 : 0.08
    bar.chord.notes.forEach((n, i) => ep(b, t + i * 0.012, n, long, vel))
  }
  // basso
  if (s === 0) bass(b, t, bar.chord.bass, eighth * 3.5)
  if (s === 4) bass(b, t, bar.chord.bass + 7 > 60 ? bar.chord.bass : bar.chord.bass + 7, eighth * 3)
  // spazzole e charleston
  if (s % 2 === 0) noise(b, t, 'hat', s % 4 === 0 ? 0.05 : 0.03)
  if (s === 2 || s === 6) noise(b, t, 'brush', 0.06)
  // melodia
  for (const m of bar.melody) {
    if (m.step === s) ep(b, t, m.midi, m.len * eighth * 0.9, 0.075)
  }
}

function startTrack(index: number, at: number) {
  const c = ctx!
  const fade = bus ? CROSSFADE : 0.5
  if (bus) retireBus(bus, at, CROSSFADE)
  trackIndex = index
  const track = TRACKS[index]
  bus = makeBus(track, at, fade)
  phraseCount = 0
  phrase = buildPhrase(track, 0)
  cursorTime = at
  barNo = 0
  step = 0
  trackEnd = at + trackDuration()
  void c
  notify()
}

function tick() {
  timer = null
  if (!running || !ctx || !bus) return
  const now = ctx.currentTime
  if (ctx.state !== 'running') { timer = setTimeout(tick, TICK_MS); return }
  const track = bus.track
  const eighth = 60 / track.bpm / 2
  while (cursorTime < now + LOOKAHEAD) {
    if (step === 0 && barNo === 0 && cursorTime >= trackEnd) {
      startTrack(pickNextTrack(trackIndex, TRACKS.length), cursorTime)
      return tick()
    }
    const swing = step % 2 === 1 ? eighth * 0.12 : 0
    scheduleStep(bus, Math.max(cursorTime + swing, now), phrase[barNo], step, eighth)
    cursorTime += eighth
    step++
    if (step >= STEPS_PER_BAR) {
      step = 0
      barNo++
      if (barNo >= PHRASE_BARS) {
        barNo = 0
        phraseCount++
        phrase = buildPhrase(track, phraseCount % 2) // alterna due varianti
      }
    }
  }
  timer = setTimeout(tick, TICK_MS)
}

/** Da chiamare da un gesto dell'utente. */
export function startMusic(): void {
  try {
    if (!init() || !ctx) return
    void ctx.resume()
    applyGain()
    if (running) return
    running = true
    if (!bus) startTrack(pickNextTrack(trackIndex, TRACKS.length), ctx.currentTime + 0.1)
    else { cursorTime = Math.max(cursorTime, ctx.currentTime + 0.05) }
    tick()
  } catch { /* audio non disponibile */ }
}

export function stopMusic(): void {
  try {
    running = false
    if (timer) { clearTimeout(timer); timer = null }
    if (ctx && bus) {
      retireBus(bus, ctx.currentTime, 0.3)
      bus = null
      trackIndex = -1
      notify()
    }
    if (ctx) void ctx.suspend()
  } catch { /* ignora */ }
}

export function setMusicVolume(v: number): void {
  settings.volume = clampVolume(v)
  saveSettings()
  applyGain()
}

export function getMusicVolume(): number {
  return settings.volume
}

export function setMusicMuted(m: boolean): void {
  settings.muted = m
  saveSettings()
  applyGain()
}

export function isMusicMuted(): boolean {
  return settings.muted
}

/** Abbassa la musica al 40% (per esempio con un enigma aperto). */
export function duckMusic(on: boolean): void {
  ducked = on
  applyGain()
}

export function nextTrack(): void {
  try {
    if (!running || !ctx) return
    startTrack(pickNextTrack(trackIndex, TRACKS.length), ctx.currentTime + 0.05)
  } catch { /* ignora */ }
}

export function currentTrackName(): string {
  return trackIndex >= 0 ? TRACKS[trackIndex].name : ''
}

export function onMusicChange(cb: (name: string) => void): () => void {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

export { DUCK_FACTOR }
