import { describe, expect, it } from 'vitest'
import { emojiMap } from '../shared/emoji'
import { emojify } from './emoji'

const TOKEN = '[微笑]'
const IMAGE = /<img[^>]*\/>/g
const IMAGE_MARKUP = /[<>]/

describe('emojify', () => {
  it('replaces an emoji token with the image registered for it', () => {
    const src = emojiMap[TOKEN]?.default

    expect(src).toBeDefined()
    expect(emojify(`hello ${TOKEN}`)).toContain(`<img src="${src}"`)
  })

  it('escapes HTML before replacing emoji tokens', () => {
    const result = emojify(`<img src=x onerror=alert(1)> ${TOKEN}`)

    expect(result).toContain('&lt;img')
    expect(result).not.toContain('<img src=x')
    expect(result).toContain(`<img src="${emojiMap[TOKEN]?.default}"`)
  })

  it('leaves no markup except the images it generates', () => {
    const alphabet = [
      '<',
      '>',
      '&',
      '"',
      '\'',
      'script',
      TOKEN,
    ]
    const inputs = [...alphabet]

    for (const first of alphabet) {
      for (const second of alphabet) inputs.push(first + second)
    }

    for (const input of inputs) {
      const withoutImages = emojify(input).replace(IMAGE, '')

      expect(withoutImages, input).not.toMatch(IMAGE_MARKUP)
    }
  })
})
