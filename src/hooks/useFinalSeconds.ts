import { useEffect, useRef } from 'react'

/** Timer turns red at or below this many seconds. */
export const WARN_SECONDS = 30
/** A countdown note plays every second at or below this. */
export const TICK_SECONDS = 10

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  audioContext ??= new Ctor()
  if (audioContext.state === 'suspended') void audioContext.resume()
  return audioContext
}

/**
 * One plucked, bell-like note: a bright attack that rings out. Built from a
 * few harmonics so it sounds like a small chime rather than a beep.
 */
function pling(ctx: AudioContext, freq: number, at: number, volume: number, length: number) {
  const out = ctx.createGain()
  out.gain.setValueAtTime(0.0001, at)
  out.gain.exponentialRampToValueAtTime(volume, at + 0.004)
  out.gain.exponentialRampToValueAtTime(0.0001, at + length)
  out.connect(ctx.destination)

  const partials: [OscillatorType, number, number][] = [
    ['triangle', 1, 1],
    ['sine', 2, 0.35],
    ['sine', 3, 0.12],
  ]
  for (const [type, ratio, level] of partials) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq * ratio, at)
    gain.gain.value = level
    osc.connect(gain).connect(out)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
}

/** Short, deep thump under the last notes to build tension. */
function thump(ctx: AudioContext, at: number, volume: number) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(140, at)
  osc.frequency.exponentialRampToValueAtTime(50, at + 0.25)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + 0.35)
}

/**
 * Countdown note for `secondsLeft` (10..1): the pitch climbs a step every
 * second and the last three get louder with a low thump under them.
 */
export function playCountdownNote(secondsLeft: number) {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  const step = TICK_SECONDS - secondsLeft // 0..9
  const freq = 587.33 * Math.pow(2, step / 12) // D5 rising by semitones
  const final = secondsLeft <= 3
  pling(ctx, freq, now, final ? 0.22 : 0.14, final ? 0.7 : 0.45)
  if (final) thump(ctx, now, 0.35)
}

/** "Go" at zero: a quick rising arpeggio that rings out over a low boom. */
export function playStartChime() {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  const notes = [783.99, 987.77, 1174.66, 1567.98] // G5 B5 D6 G6
  notes.forEach((freq, i) => pling(ctx, freq, now + i * 0.07, 0.18, 1.4))
  thump(ctx, now, 0.45)
}

// Browsers only allow sound after a user gesture; unlock the context on the
// first click or key press so the countdown can play later.
if (typeof window !== 'undefined') {
  const unlock = () => void getAudioContext()
  window.addEventListener('pointerdown', unlock, { once: true, capture: true })
  window.addEventListener('keydown', unlock, { once: true, capture: true })
}

/**
 * Red styling below 30 s, a rising note each second during the last 10 s and
 * a chime when the count reaches zero. `active` turns it off (e.g. once the
 * exam is submitted); the zero chime still plays if the count just ran out.
 */
export function useFinalSeconds(seconds: number, active = true): boolean {
  const lastPlayed = useRef<number | null>(null)

  useEffect(() => {
    if (seconds <= 0) {
      // only right after the count ran down, not on a page opened at zero
      if (lastPlayed.current !== null && lastPlayed.current <= 3) playStartChime()
      lastPlayed.current = null
      return
    }
    if (!active || seconds > TICK_SECONDS) {
      lastPlayed.current = null
      return
    }
    if (lastPlayed.current === seconds) return
    lastPlayed.current = seconds
    playCountdownNote(seconds)
  }, [seconds, active])

  return active && seconds <= WARN_SECONDS
}
