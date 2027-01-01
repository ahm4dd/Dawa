import { useLocalStorage } from '@mantine/hooks'
import { useSyncExternalStore } from 'react'

import { PAUSE_MS } from './second-tap'

/** When each note starts, in seconds, and its pitch in hertz. Rising is good news. */
const TUNES = {
  request: [
    [0, 659],
    [0.13, 880],
  ],
  reserved: [
    [0, 784],
    [0.14, 988],
    [0.28, 1319],
    [0.7, 784],
    [0.84, 988],
    [0.98, 1319],
  ],
  good: [
    [0, 659],
    [0.12, 831],
    [0.24, 988],
  ],
  /** Neither good nor bad: twice the same note. */
  news: [
    [0, 659],
    [0.18, 659],
  ],
  problem: [
    [0, 494],
    [0.2, 392],
  ],
} as const

export type Tune = keyof typeof TUNES

const KEY = 'dawa.sound'
const RINGING_S = 0.9
/** The demo page shows several screens at once, and all of them may ring together. */
const LOUDNESS = globalThis.parent === globalThis.window ? 0.3 : 0.12

const listeners = new Set<() => void>()
let context: AudioContext | undefined

let isTouchOver = false

const isAllowed = (): boolean => context?.state === 'running'
const isShownAsAllowed = (): boolean => isTouchOver && isAllowed()

const tellPages = (): void => {
  for (const tell of listeners) tell()
}

/** A phone call can take the sound away, and nobody has touched the page. */
function listenedTo(audio: AudioContext): AudioContext {
  audio.addEventListener('statechange', tellPages)
  return audio
}

/**
 * Browsers allow sound only after the person has touched the page. The sound is on at once. The
 * pages hear of it a moment later: the notice that leaves then moves everything below it, and a
 * finger that is just tapping there would hit nothing, or something else.
 */
export async function allowSound(): Promise<void> {
  if (!isAllowed()) isTouchOver = false
  context ??= listenedTo(new AudioContext())
  await context.resume()
  setTimeout(() => {
    isTouchOver = true
    tellPages()
  }, PAUSE_MS)
}
for (const touch of ['pointerup', 'keydown'] as const) {
  addEventListener(touch, () => {
    if (!isAllowed()) void allowSound()
  })
}

/** A soft bell: the note, and a short high overtone. */
function ring(audio: AudioContext, at: number, pitch: number): void {
  for (const [times, part, length] of [
    [1, 1, RINGING_S],
    [3.9, 0.22, 0.12],
  ] as const) {
    const note = new OscillatorNode(audio, { frequency: pitch * times })
    const volume = new GainNode(audio, { gain: 0 })
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(LOUDNESS * part, at + 0.008)
    volume.gain.exponentialRampToValueAtTime(0.0001, at + length)
    note.connect(volume).connect(audio.destination)
    note.start(at)
    note.stop(at + length)
  }
}

/** Plays a tune, and shakes a phone that can do that, if the person wants sound. */
export function play(tune: Tune): void {
  if (localStorage.getItem(KEY) === 'false' || !context || !isAllowed()) return
  const audio = context
  const start = audio.currentTime + 0.02
  for (const [at, pitch] of TUNES[tune]) ring(audio, start + at, pitch)
  // Safari has no vibration, whatever the types say.
  if ('vibrate' in navigator) navigator.vibrate(tune === 'reserved' ? [160, 90, 160] : 60)
}

/** The choice of this device. All open pages follow it. */
export const useSound = (): [boolean, (sound: boolean) => void] => {
  const [sound, setSound] = useLocalStorage({
    key: KEY,
    defaultValue: true,
    getInitialValueInEffect: false,
  })
  return [sound, setSound]
}

/** Whether the browser lets this page make a sound. Known only when the touch is over. */
export const useIsSoundAllowed = (): boolean =>
  useSyncExternalStore((tell) => {
    listeners.add(tell)
    return () => listeners.delete(tell)
  }, isShownAsAllowed)
