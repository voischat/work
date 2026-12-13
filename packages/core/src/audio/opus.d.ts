export interface WLOpusModuleOptions {
  wasmBinary?: Uint8Array
}

export interface WLOpusModule {
  HEAP16: Int16Array<ArrayBuffer>
  HEAPU8: Uint8Array<ArrayBuffer>
  _free(pointer: number): void
  _malloc(size: number): number
  _Opus_decode(decoder: number, data: number, dataLength: number, pcm: number, maxFrames: number): number
  _Opus_destroyDecoder(decoder: number): void
  _Opus_destroyEncoder(encoder: number): void
  _Opus_encode(encoder: number, pcm: number, frameSize: number, data: number, maxDataBytes: number): number
  _Opus_initDecoder(sampleRate: number, channels: number): number
  _Opus_initEncoder(sampleRate: number, channels: number, bitRate: number): number
  writeArrayToMemory(bytes: Uint8Array, pointer: number): void
}

declare const opus: (moduleArg?: WLOpusModuleOptions) => Promise<WLOpusModule>

export default opus
