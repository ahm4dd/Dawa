import { createServer } from 'node:net'

/**
 * Stops a second start before it opens the data folder. The embedded database is made for
 * one program at a time, and two of them could damage the data.
 */
export async function assertPortIsFree(port: number, host: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const probe = createServer()
    probe.once('error', (error: NodeJS.ErrnoException) => {
      reject(
        error.code === 'EADDRINUSE'
          ? new Error(
              `Port ${port} is in use. Is the demo already running? Or choose another PORT.`,
            )
          : error,
      )
    })
    probe.listen(port, host, () => probe.close(() => resolve()))
  })
}
