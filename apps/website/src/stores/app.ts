import { defineStore } from 'pinia'

export const useAppStore = defineStore('app', () => {
  const themeColor = '#165DFF'

  return {
    themeColor,
  }
})
