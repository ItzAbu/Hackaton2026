import { trKey } from "../text";
// Teoria musicale pura (nessuna dipendenza dal browser): scale, accordi,
// progressioni, melodie, scelta del brano successivo, volume.

export type Rng = () => number

/** Generatore pseudo-casuale con seme (mulberry32). */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
} as const
export type ScaleName = keyof typeof SCALES

const NOTE_NAMES = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si']

export function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12)
}

/** Nota (MIDI) dell'indice di grado `i` della scala (anche negativo o >6). */
export function scaleNote(root: number, scale: readonly number[], i: number): number {
  const n = scale.length
  const oct = Math.floor(i / n)
  return root + oct * 12 + scale[((i % n) + n) % n]
}

export type Timbre = {
  /** peso della "tine" (armonica brillante) */
  tine: number
  tineRatio: number
  attack: number
  decay: number
  sustain: number
  release: number
  tremRate: number
  tremDepth: number
  cutoff: number
}

export type TrackDef = {
  name: string
  root: number // MIDI, tonica nell'ottava 3
  scale: ScaleName
  bpm: number
  /** gradi (0-6) di ogni battuta della progressione */
  degrees: number[]
  /** accordi con nona */
  ninths: boolean[]
  timbre: Timbre
  seed: number
  /** schema del comping: step (ottavi) in cui suona l'accordo */
  comp: number[]
}

export const TRACKS: TrackDef[] = [
  {
    name: trKey("Piano 3, ufficio contabilità"),
    root: 48, scale: 'major', bpm: 76,
    degrees: [0, 5, 1, 4], ninths: [false, false, true, true], seed: 11,
    comp: [0, 3],
    timbre: { tine: 0.35, tineRatio: 4, attack: 0.008, decay: 1.6, sustain: 0.18, release: 0.5, tremRate: 4.5, tremDepth: 0.18, cutoff: 3200 },
  },
  {
    name: trKey("Sala d'attesa, scala B"),
    root: 51, scale: 'major', bpm: 88, // Mib
    degrees: [0, 2, 5, 4], ninths: [true, false, false, true], seed: 23,
    comp: [0, 4],
    timbre: { tine: 0.2, tineRatio: 3, attack: 0.012, decay: 1.2, sustain: 0.25, release: 0.6, tremRate: 5.5, tremDepth: 0.12, cutoff: 2600 },
  },
  {
    name: trKey("Ascensore panoramico"),
    root: 57, scale: 'minor', bpm: 70, // La minore
    degrees: [0, 3, 6, 2], ninths: [true, false, false, true], seed: 37,
    comp: [0, 5],
    timbre: { tine: 0.5, tineRatio: 6, attack: 0.006, decay: 2.2, sustain: 0.12, release: 0.8, tremRate: 3.8, tremDepth: 0.25, cutoff: 3800 },
  },
  {
    name: trKey("Atrio, ore di punta"),
    root: 55, scale: 'dorian', bpm: 96, // Sol dorico
    degrees: [0, 3, 1, 0], ninths: [false, true, false, true], seed: 41,
    comp: [0, 3, 6],
    timbre: { tine: 0.28, tineRatio: 4, attack: 0.007, decay: 1.0, sustain: 0.2, release: 0.4, tremRate: 6, tremDepth: 0.1, cutoff: 3000 },
  },
  {
    name: trKey("Pausa caffè al quarto piano"),
    root: 50, scale: 'major', bpm: 82, // Re
    degrees: [1, 4, 0, 5], ninths: [false, true, false, false], seed: 59,
    comp: [0, 2, 5],
    timbre: { tine: 0.4, tineRatio: 5, attack: 0.01, decay: 1.8, sustain: 0.15, release: 0.7, tremRate: 4.2, tremDepth: 0.2, cutoff: 3400 },
  },
]

export type ChordInfo = {
  /** note (MIDI) del voicing per il piano, senza fondamentale */
  notes: number[]
  /** fondamentale per il basso (ottava bassa) */
  bass: number
  name: string
}

/** Accordo per sovrapposizione di terze sulla scala: sempre diatonico. */
export function chordAt(root: number, scaleName: ScaleName, degree: number, ninth: boolean): ChordInfo {
  const sc = SCALES[scaleName]
  const base = root + 12 // ottava del piano
  const idx = [degree + 2, degree + 4, degree + 6]
  if (ninth) idx.push(degree + 8)
  const raw = idx.map((i) => scaleNote(base, sc, i))
  const r = scaleNote(base, sc, degree)
  const third = raw[0] - r
  const fifth = raw[1] - r
  const sev = raw[2] - r
  // voicing compatto nel registro del piano
  const notes = raw.map((n) => foldToRange(n, 55, 72)).sort((a, b) => a - b)
  let q: string
  if (third === 4 && sev === 11) q = 'maj7'
  else if (third === 4 && sev === 10) q = '7'
  else if (third === 3 && fifth === 6) q = 'm7b5'
  else if (third === 3) q = 'm7'
  else q = '7'
  if (ninth) q = q === '7' ? '9' : q === 'm7' ? 'm9' : q === 'maj7' ? 'maj9' : q
  let bass = scaleNote(root, sc, degree)
  while (bass > root + 6) bass -= 12
  while (bass < root - 12) bass += 12
  return { notes, bass, name: NOTE_NAMES[((r % 12) + 12) % 12] + q }
}

export type MelodyNote = { step: number; len: number; midi: number }
export type BarPlan = {
  chord: ChordInfo
  melody: MelodyNote[]
}

export const MELODY_MIN = 72
export const MELODY_MAX = 91
export const STEPS_PER_BAR = 8
export const PHRASE_BARS = 8

function foldToRange(m: number, lo: number, hi: number): number {
  while (m < lo) m += 12
  while (m > hi) m -= 12
  return m
}

const RHYTHMS: { step: number; len: number }[][] = [
  [{ step: 0, len: 2 }, { step: 2, len: 1 }, { step: 3, len: 1 }, { step: 4, len: 3 }],
  [{ step: 1, len: 1 }, { step: 2, len: 2 }, { step: 4, len: 2 }, { step: 6, len: 2 }],
  [{ step: 0, len: 1 }, { step: 1, len: 1 }, { step: 2, len: 2 }, { step: 5, len: 3 }],
]

/** Frase di 8 battute: motivo di 4 note ripetuto sugli accordi, con variazione finale. */
export function buildPhrase(track: TrackDef, seedOffset = 0): BarPlan[] {
  const rng = makeRng(track.seed * 7919 + seedOffset)
  const sc = SCALES[track.scale]
  const rhythm = RHYTHMS[Math.floor(rng() * RHYTHMS.length)]
  const motif = [0, 1, rng() < 0.5 ? 2 : -1, rng() < 0.5 ? 1 : 0].map((d) => d + 0)
  const answer = motif.map((d, i) => (i === 3 ? d - 1 : d))
  const bars: BarPlan[] = []
  for (let b = 0; b < PHRASE_BARS; b++) {
    const k = b % track.degrees.length
    const deg = track.degrees[k]
    const chord = chordAt(track.root, track.scale, deg, track.ninths[k])
    const melody: MelodyNote[] = []
    const pattern = b % 4 === 3 ? answer : motif
    const rest = b % 4 === 1 && b >= 4 && rng() < 0.5
    if (!rest) {
      // ancoraggio su una nota dell'accordo (terza o quinta)
      const anchor = deg + (b % 2 === 0 ? 2 : 4) + 7
      pattern.forEach((off, i) => {
        const r = rhythm[i]
        let midi = scaleNote(track.root, sc, anchor + off)
        if (b === PHRASE_BARS - 1 && i === 3) midi = scaleNote(track.root, sc, 7 + 2)
        melody.push({ step: r.step, len: r.len, midi: foldToRange(midi, MELODY_MIN, MELODY_MAX) })
      })
    }
    bars.push({ chord, melody })
  }
  return bars
}

/** Indice del brano successivo, mai uguale al precedente. */
export function pickNextTrack(prev: number, count: number, rng: Rng = Math.random): number {
  if (count <= 1) return 0
  if (prev < 0 || prev >= count) return Math.min(count - 1, Math.floor(rng() * count))
  const r = Math.min(count - 2, Math.floor(rng() * (count - 1)))
  return r >= prev ? r + 1 : r
}

export function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return 0
  return Math.min(1, Math.max(0, v))
}

export const DUCK_FACTOR = 0.4
export const DEFAULT_VOLUME = 0.35

/** Guadagno effettivo (curva percettiva quadratica). */
export function effectiveGain(volume: number, muted: boolean, ducked: boolean): number {
  if (muted) return 0
  const v = clampVolume(volume)
  return v * v * (ducked ? DUCK_FACTOR : 1)
}

/** Durata del brano in secondi: 120-180. */
export function trackDuration(rng: Rng = Math.random): number {
  return 120 + Math.floor(rng() * 61)
}
