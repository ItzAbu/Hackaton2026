import { describe, expect, it } from 'vitest'
import {
  MELODY_MAX, MELODY_MIN, SCALES, TRACKS, buildPhrase, chordAt, clampVolume,
  effectiveGain, makeRng, pickNextTrack, scaleNote,
} from './theory'

describe('theory', () => {
  it('tracks: almeno 4, bpm 70-100', () => {
    expect(TRACKS.length).toBeGreaterThanOrEqual(4)
    for (const t of TRACKS) {
      expect(t.bpm).toBeGreaterThanOrEqual(70)
      expect(t.bpm).toBeLessThanOrEqual(100)
    }
  })

  it('accordi diatonici alla tonalita', () => {
    for (const t of TRACKS) {
      const pcs = new Set(SCALES[t.scale].map((s) => (t.root + s) % 12))
      t.degrees.forEach((d, i) => {
        const c = chordAt(t.root, t.scale, d, t.ninths[i])
        for (const n of [...c.notes, c.bass]) expect(pcs.has(((n % 12) + 12) % 12)).toBe(true)
        expect(c.notes.length).toBe(t.ninths[i] ? 4 : 3)
        expect(c.notes.every((n) => n >= 55 && n <= 72)).toBe(true)
      })
    }
  })

  it('nomi accordo jazz', () => {
    expect(chordAt(48, 'major', 0, false).name).toBe('Domaj7')
    expect(chordAt(48, 'major', 1, false).name).toBe('Rem7')
    expect(chordAt(48, 'major', 4, true).name).toBe('Sol9')
  })

  it('melodia nel range e nella scala', () => {
    for (const t of TRACKS) {
      const pcs = new Set(SCALES[t.scale].map((s) => (t.root + s) % 12))
      const phrase = buildPhrase(t)
      expect(phrase.length).toBe(8)
      for (const bar of phrase) {
        for (const n of bar.melody) {
          expect(n.midi).toBeGreaterThanOrEqual(MELODY_MIN)
          expect(n.midi).toBeLessThanOrEqual(MELODY_MAX)
          expect(pcs.has(n.midi % 12)).toBe(true)
          expect(n.step + n.len).toBeLessThanOrEqual(8)
        }
      }
    }
  })

  it('scaleNote con indici fuori range', () => {
    expect(scaleNote(48, SCALES.major, 7)).toBe(60)
    expect(scaleNote(48, SCALES.major, -1)).toBe(47)
  })

  it('pickNextTrack non ripete', () => {
    const rng = makeRng(5)
    let prev = 0
    const seen = new Set<number>()
    for (let i = 0; i < 500; i++) {
      const n = pickNextTrack(prev, TRACKS.length, rng)
      expect(n).not.toBe(prev)
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(TRACKS.length)
      seen.add(n)
      prev = n
    }
    expect(seen.size).toBe(TRACKS.length)
  })

  it('volume', () => {
    expect(clampVolume(-1)).toBe(0)
    expect(clampVolume(3)).toBe(1)
    expect(clampVolume(NaN)).toBe(0)
    expect(clampVolume(0.5)).toBe(0.5)
    expect(effectiveGain(1, true, false)).toBe(0)
    expect(effectiveGain(1, false, true)).toBeCloseTo(0.4)
  })
})
