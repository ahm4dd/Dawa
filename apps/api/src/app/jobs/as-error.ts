/**
 * pg-boss sends some errors as a plain copy, for example when it cannot reach the database. The log
 * would only say "object". What it copied stays, so the log still knows the error of a query.
 */
export function asError(problem: unknown): unknown {
  if (typeof problem !== 'object' || problem === null || problem instanceof Error) return problem
  const message = 'message' in problem ? String(problem.message) : ''
  return Object.assign(new Error(message), problem)
}
