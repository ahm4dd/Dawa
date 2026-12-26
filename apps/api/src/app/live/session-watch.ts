/** Asks whether a session still counts, without counting as activity of the person. */
export abstract class SessionWatch {
  abstract isOver(sessionId: string): Promise<boolean>
}
