function getWebsocketAddr(): string {
  return process.env.WSS ?? ''
}

export { getWebsocketAddr }
