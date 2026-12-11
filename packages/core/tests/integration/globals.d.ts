interface Window {
  weilaCore: any
  weilaEvents: Array<{ eventId: number, text: string }>
  __ready?: boolean
  __sdk?: Record<string, unknown>
  __audioReadyCounts?: number[]
}
