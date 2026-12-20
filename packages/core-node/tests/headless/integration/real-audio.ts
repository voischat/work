import { WLAudio } from '../../../../core/src/audio/audio-manager'
import { createWeilaRingPlayer } from '../../../../core/src/audio/ring-player'
import { stubAudioGlobals, stubRingDocument } from '../../../../core/src/audio/audio-fakes'
import type { AudioPorts } from './harness'

export function realAudioPorts(): AudioPorts {
  stubAudioGlobals()
  stubRingDocument()

  return { audio: new WLAudio(), ring: createWeilaRingPlayer() }
}
