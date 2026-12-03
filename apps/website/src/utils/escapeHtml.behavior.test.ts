import { describe, expect, it } from 'vitest'
import { escapeHtml, safeImageUrl } from './escapeHtml'

describe('escapeHtml', () => {
  it('escapes every character that can open an HTML context', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;',
    )
  })

  it('leaves ordinary text untouched', () => {
    expect(escapeHtml('张三 微笑')).toBe('张三 微笑')
  })

  it('leaves no raw metacharacter for every short generated input', () => {
    const alphabet = ['<', '>', '&', '"', '\'', 'a']
    const entities = new Set([
      '&amp;',
      '&lt;',
      '&gt;',
      '&quot;',
      '&#39;',
    ])
    const inputs = [...alphabet]

    for (const first of alphabet) {
      for (const second of alphabet) inputs.push(first + second)
    }

    for (const input of inputs) {
      const output = escapeHtml(input)

      expect(output, input).not.toMatch(/[<>"']/)

      for (const [entity] of output.matchAll(/&[^;]*;?/g))
        expect(entities, input).toContain(entity)
    }
  })
})

describe('safeImageUrl', () => {
  it('strips the protocol from an ordinary avatar url', () => {
    expect(safeImageUrl('https://cdn.example.com/a.png?v=1')).toBe('//cdn.example.com/a.png?v=1')
  })

  it('drops urls that could terminate the style attribute', () => {
    expect(safeImageUrl(`x" onerror="alert(1)`)).toBe('')
  })

  it('drops urls that keep a script scheme', () => {
    expect(safeImageUrl('javascript:alert/document.location')).toBe('')
  })

  it('treats a missing url as no image', () => {
    expect(safeImageUrl(undefined)).toBe('')
  })

  it('drops every non-http scheme', () => {
    for (const scheme of [
      'javascript',
      'data',
      'vbscript',
      'file',
      'blob',
      'ftp',
    ])
      expect(safeImageUrl(`${scheme}:alert(1)`), scheme).toBe('')
  })
})
