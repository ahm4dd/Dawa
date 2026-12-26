import type { Transactions } from '@/shared-kernel/transactions.js'

/** The result of a trial. Throwing it undoes everything that the trial has done. */
class Trial<T> extends Error {
  constructor(readonly result: T) {
    super('Only a trial')
  }
}

/** Does everything in the database, with all its checks, and undoes it again. */
export async function tryOut<T>(transactions: Transactions, work: () => Promise<T>): Promise<T> {
  try {
    return await transactions.run(async () => {
      throw new Trial(await work())
    })
  } catch (error) {
    if (error instanceof Trial) return error.result as T
    throw error
  }
}
