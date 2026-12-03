import type { BaseIssue, BaseSchema, InferInput } from 'valibot'
import type { Ref, WatchSource } from 'vue'
import type { FormRules } from '~/components/ui/form'
import * as v from 'valibot'
import { ref as deepRef, watch } from 'vue'

type AnySchema = BaseSchema<unknown, unknown, BaseIssue<unknown>>

export function useValibotForm<TSchema extends AnySchema>(
  schema: TSchema,
  options?: { watch?: WatchSource | WatchSource[] },
) {
  const form = deepRef(v.getDefaults(schema as any)) as Ref<InferInput<TSchema>>

  const rules: FormRules = {}
  const entries = (schema as any).entries ?? {}
  for (const key of Object.keys(entries)) {
    rules[key] = {
      validator(value, callback) {
        const output = v.safeParse(entries[key], value)
        if (!output.success)
          callback(output.issues[0].message)
      },
    }
  }

  function reset() {
    form.value = v.getDefaults(schema as any) as InferInput<TSchema>
  }

  if (options?.watch)
    watch(options.watch, reset)

  function handleSubmit(
    handler: (values: InferInput<TSchema>) => unknown,
    options?: { onSuccess?: (values: InferInput<TSchema>) => void, onError?: (errors: Record<string, string>) => void },
  ) {
    return (payload?: { values?: InferInput<TSchema> }) => {
      const values = payload?.values ?? form.value
      const output = v.safeParse(schema, values)
      if (!output.success) {
        options?.onError?.({ _: output.issues[0].message })
        return
      }
      Promise.resolve(handler(values)).catch((error) => {
        console.error('form submit failed', error)
      })
      options?.onSuccess?.(values)
    }
  }

  return { form, rules, reset, handleSubmit }
}
