import type { CliRenderer } from '@opentui/core'
import type { TuiStore } from './app-host'

export function installKeys(renderer: CliRenderer, store: TuiStore, quit: () => void): void {
  renderer.keyInput.on('keypress', (event) => {
    if (event.name === 'tab') {
      event.preventDefault()
      event.stopPropagation()
      store.cycleFocus(1)
      return
    }

    if (event.ctrl && event.name === 'c') {
      quit()
      return
    }

    if (store.auth().status !== 'logged-in') return

    if (store.focus() !== 'sessions') return

    if (event.name === 'up') {
      event.preventDefault()
      store.moveSessionCursor(-1)
    } else if (event.name === 'down') {
      event.preventDefault()
      store.moveSessionCursor(1)
    } else if (event.name === 'q') {
      quit()
    }
  })
}
