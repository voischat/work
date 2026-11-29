import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { useValibotForm } from './useValibotForm'

describe('useValibotForm', () => {
  it('rejects missing required fields and submits valid values', () => {
    const { rules, handleSubmit } = useValibotForm(v.object({
      name: v.string('name required'),
      age: v.optional(v.number(), 0),
    }))

    let error: string | undefined
    const rule = rules.name
    const single = Array.isArray(rule)
      ? rule[0]
      : rule
    single.validator?.(undefined, (message: string | undefined) => {
      error = message
    })
    expect(error).toBe('name required')

    const handler = vi.fn()
    handleSubmit(handler)({
      values: { name: undefined as any, age: 0 },
    })
    expect(handler).not.toHaveBeenCalled()

    handleSubmit(handler)({
      values: { name: 'ok', age: 0 },
    })
    expect(handler).toHaveBeenCalledWith({ name: 'ok', age: 0 })
  })

  it('resets to schema defaults', () => {
    const { form, reset } = useValibotForm(v.object({
      name: v.string(),
      age: v.optional(v.number(), 0),
    }))

    form.value.name = 'changed'
    form.value.age = 3
    reset()

    expect(form.value.name).toBeUndefined()
    expect(form.value.age).toBe(0)
  })
})
