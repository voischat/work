import { describe, expect, it } from 'vitest'
import * as publicApi from './index'
import * as partsApi from './parts'

const expectedUiExports = [
  'DEFAULT_WEILA_UI_LOCALE',
  'SessionList',
  'SessionListItem',
  'WLEmoji',
  'WLEmojiPicker',
  'WlAudioBubble',
  'WlChatComposer',
  'WlChatPanel',
  'WlFileBubble',
  'WlImageBubble',
  'WlImagePreview',
  'WlLocationBubble',
  'WlMsgList',
  'WlPttButton',
  'WlServiceBubble',
  'WlStatusIndicator',
  'WlTextBubble',
  'WlUnknownBubble',
  'WlVideoBubble',
  'WlVideoPreview',
  'createWeilaUi',
  'framesToDuration',
  'isValidLocation',
  'provideWeilaUiI18n',
  'translateWeilaUi',
  'useMessageHistory',
  'useSessionLastMessages',
  'useSessions',
  'useWeilaUiI18n',
  'weilaUiMessages',
].toSorted()

const expectedPartsExports = [
  'describeSession',
  'resolveMessageSenderInfos',
  'useWeilaActiveSession',
  'useWeilaAudioPlayback',
  'useWeilaChatSend',
  'useWeilaChatSessions',
  'useWeilaMessageHistory',
  'useWeilaMessageListScroll',
  'useWeilaPtt',
  'useWeilaSessionCrud',
].toSorted()

describe('public export surface', () => {
  it('keeps the main entry exports unchanged', () => {
    expect(Object.keys(publicApi).toSorted()).toEqual(expectedUiExports)
  })

  it('keeps the parts surface exports unchanged', () => {
    expect(Object.keys(partsApi).toSorted()).toEqual(expectedPartsExports)
  })
})
