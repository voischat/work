import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { useValibotForm } from './useValibotForm'

describe('useValibotForm', () => {
  it('rejects an invalid payload and submits a valid one', () => {
    const { handleSubmit } = useValibotForm(v.object({
      name: v.string('name required'),
      age: v.optional(v.number(), 0),
    }))

    const handler = vi.fn()
    const onError = vi.fn()
    const submit = handleSubmit(handler, { onError })

    submit({
      values: { name: undefined as any, age: 0 },
    })

    expect(handler).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith({ _: 'name required' })

    submit({
      values: { name: 'ok', age: 0 },
    })

    expect(handler).toHaveBeenCalledWith({ name: 'ok', age: 0 })
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('reset restores the schema defaults', () => {
    const { form, reset } = useValibotForm(v.object({
      name: v.optional(v.string(), 'initial'),
      age: v.optional(v.number(), 0),
    }))

    form.value.name = 'changed'
    form.value.age = 3
    reset()

    expect(form.value).toEqual({ name: 'initial', age: 0 })
  })

  it('resets to schema defaults when the watched source changes', async () => {
    const source = shallowRef(0)
    const { form } = useValibotForm(v.object({
      name: v.optional(v.string(), 'initial'),
      age: v.optional(v.number(), 0),
    }), { watch: source })

    form.value.name = 'changed'
    form.value.age = 3

    source.value++
    await nextTick()

    expect(form.value).toEqual({ name: 'initial', age: 0 })
  })
})
