import { useLocalStorage } from '@vueuse/core'
import AES from 'crypto-js/aes'
import Utf8 from 'crypto-js/enc-utf8'

export function useLocalCrypto(name: string, ENCRYPTION_KEY: string = 'weila-frontend-key') {
  return useLocalStorage(name, new Map<string, string>(), {
    serializer: {
      read: (v: string) => {
        const decrypted = AES.decrypt(v, ENCRYPTION_KEY).toString(Utf8)
        return new Map(JSON.parse(decrypted))
      },
      write: (v: Map<string, string>) => {
        const jsonString = JSON.stringify(Array.from(v.entries()))
        return AES.encrypt(jsonString, ENCRYPTION_KEY).toString()
      },
    },
  })
}
