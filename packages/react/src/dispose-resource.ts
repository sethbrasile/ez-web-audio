export interface Disposable {
  dispose?: () => void
  stop?: () => void
}

export function disposeResource(resource: Disposable, reason: 'reset' | 'cleanup'): void {
  for (const method of ['stop', 'dispose'] as const) {
    const warn = (error: unknown): void => {
      console.warn(`[ez-web-audio/react] ${method}() failed during ${reason}:`, error)
    }
    try {
      // Core objects can return a Promise from stop(). Start both teardown
      // operations synchronously and isolate failures from either one.
      void Promise.resolve(resource[method]?.()).catch(warn)
    }
    catch (error) {
      warn(error)
    }
  }
}
