import { DomainError } from '@/shared-kernel/domain-error.js'

/** A person removes only their own passkey, and never the last one. */
export function assertMayRemovePasskey(own: readonly { id: string }[], passkeyId: string): void {
  if (!own.some(({ id }) => id === passkeyId)) {
    throw new DomainError('not-found', 'No such passkey')
  }
  if (own.length === 1) {
    throw new DomainError('last-passkey', 'Without a passkey nobody could sign in again')
  }
}
