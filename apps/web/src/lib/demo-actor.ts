import type { DemoActor } from '@dawa/contracts'

/**
 * Only for the demo, where nobody signs in: each page says itself who it is, and the server
 * believes it. With real accounts nothing of this is sent.
 */
const STORAGE_KEY = 'dawa.demo-patient'
let isOn = false

export const isDemo = (): boolean => isOn
export const setDemo = (demo: boolean): void => {
  isOn = demo
}

/** `crypto.randomUUID` exists only on HTTPS and localhost; phones open the demo over plain HTTP. */
function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  // Marks the number as a random UUID (version 4).
  bytes[6] = ((bytes[6] ?? 0) & 15) | 64
  bytes[8] = ((bytes[8] ?? 0) & 63) | 128
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/u, '$1-$2-$3-$4-$5')
}

/** One invented patient per browser tab. */
function patientId(): string {
  const known = sessionStorage.getItem(STORAGE_KEY)
  if (known) return known
  const id = randomId()
  sessionStorage.setItem(STORAGE_KEY, id)
  return id
}

/** Who this page is, by its address. Null for pages that belong to nobody. */
export function demoActor(pathname = location.pathname): DemoActor | null {
  if (/^\/patient(\/|$)/u.test(pathname)) return `patient:${patientId()}`
  const number = /^\/pharmacy\/(\d+)(\/|$)/u.exec(pathname)?.[1]
  return number ? `pharmacy:${Number(number)}` : null
}

export function demoHeaders(): Record<string, string> {
  const actor = isOn ? demoActor() : null
  return actor ? { 'x-demo-as': actor } : {}
}
