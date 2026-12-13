export function isHttpResponseContext(error: unknown): boolean {
  if (!error || typeof error !== 'object' || error instanceof Error)
    return false

  const { response } = error as { response?: { status?: unknown } }
  return typeof response?.status === 'number'
}
