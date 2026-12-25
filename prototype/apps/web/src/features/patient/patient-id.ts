const STORAGE_KEY = 'dawa.demo-patient'

/** `crypto.randomUUID` exists only on HTTPS and localhost; phones open the demo over plain HTTP. */
function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  // Marks the number as a random UUID (version 4).
  bytes[6] = ((bytes[6] ?? 0) & 15) | 64
  bytes[8] = ((bytes[8] ?? 0) & 63) | 128
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/u, '$1-$2-$3-$4-$5')
}

/** One invented patient per browser tab. It proves nothing about who is asking. */
export function demoPatientId(): string {
  const known = sessionStorage.getItem(STORAGE_KEY)
  if (known) return known
  const id = randomId()
  sessionStorage.setItem(STORAGE_KEY, id)
  return id
}
