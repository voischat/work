import type { CliRenderer, ScrollBoxRenderable } from '@opentui/core'
import type { TuiStore } from './app-host'

export interface MessageScroller {
  current: ScrollBoxRenderable | undefined
}

export function installKeys(
  renderer: CliRenderer,
  store: TuiStore,
  quit: () => void,
  scroller: MessageScroller,
): void {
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

    if (store.auth().status !== 'logged-in') {
      if (store.focus() === 'saved') {
        if (event.name === 'up') {
          event.preventDefault()
          store.moveSavedCursor(-1)
        } else if (event.name === 'down') {
          event.preventDefault()
          store.moveSavedCursor(1)
        } else if (event.name === 'return' || event.name === 'enter') {
          event.preventDefault()
          event.stopPropagation()
          store.submitSavedLogin()
        } else if (event.name === 'd') {
          event.preventDefault()
          event.stopPropagation()
          store.removeSavedEntry()
        }
      }

      return
    }

    if (event.name === 'escape') {
      event.preventDefault()
      event.stopPropagation()
      store.setFocus('sessions')
      return
    }

    if (event.name === 'pageup' || event.name === 'pagedown') {
      event.preventDefault()
      event.stopPropagation()
      scroller.current?.scrollBy({ x: 0, y: event.name === 'pageup' ? -1 : 1 }, 'viewport')
      return
    }

    if (store.focus() === 'sessions') {
      if (event.name === 'up') {
        event.preventDefault()
        store.moveSessionCursor(-1)
      } else if (event.name === 'down') {
        event.preventDefault()
        store.moveSessionCursor(1)
      } else if (event.name === 'q') {
        quit()
      }

      return
    }

    if (store.focus() === 'composer' && (event.name === 'up' || event.name === 'down')) {
      event.preventDefault()
      event.stopPropagation()
      store.recallSent(event.name === 'up' ? -1 : 1)
    }
  })
}
