let authOperation: Promise<void> = Promise.resolve()

/** Wait until any in-flight logout/login finishes. */
export function waitForAuthIdle(): Promise<void> {
  return authOperation
}

/** Run logout/login exclusively so they never overlap. */
export function runAuthOperation<T>(operation: () => Promise<T>): Promise<T> {
  const run = authOperation.then(operation, operation)
  authOperation = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}
