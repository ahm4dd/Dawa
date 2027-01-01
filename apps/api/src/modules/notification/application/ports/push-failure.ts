/** Why a push service did not take an alert, in a word or a number. Never its address. */
export class PushFailure extends Error {
  constructor(readonly reason: string) {
    super(`The push service did not take the alert: ${reason}`)
    this.name = 'PushFailure'
  }
}
