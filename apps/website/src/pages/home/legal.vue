<script setup lang="ts">
import type { CorpLegal, Legal, UserLegal } from '~/types/api'
import { useMediaQuery } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import * as v from 'valibot'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaApi } from '~/composables/useWeilaApi'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useSelfInfoStore } from '~/stores/selfInfo'

const weilaApi = useWeilaApi()

const isNarrow = useMediaQuery('(max-width: 1023.98px)')

const { data, isFetched, refetch } = useWeilaFetch<Legal>('corp/legal/get-legal', {}, {
  enabled: computed(() => storeToRefs(useSelfInfoStore()).isOwner.value),
})

const { t } = useI18n()

const category = shallowRef(data.value?.category || 0)
const { stop } = watch(data, (value) => {
  if (value) {
    category.value = value.category
    stop()
  }
})

const { form: userForm, rules: userRules, handleSubmit: handleUserSubmit } = useValibotForm(v.object({
  id: v.optional(v.number(), () => (data.value as UserLegal)?.id ?? undefined),
  name: v.optional(v.pipe(v.string()), () => (data.value as UserLegal)?.name ?? ''),
  identify: v.optional(v.pipe(
    v.string(),
    v.length(18, () => t('legal-form.error.identify')),
  ), () => (data.value as UserLegal)?.identify ?? ''),
  identify_card_front: v.optional(v.pipe(
    v.string(),
    v.minLength(1, () => t('legal-form.error.identify-card-front')),
  ), () => (data.value as UserLegal)?.identify_card_front ?? ''),
  identify_card_reverse: v.optional(v.pipe(
    v.string(),
    v.minLength(1, () => t('legal-form.error.identify-card-reverse')),
  ), () => (data.value as UserLegal)?.identify_card_reverse ?? ''),
}), {
  watch: [category, data],
})

const { form: corpForm, rules: corpRules, handleSubmit: handleCorpSubmit } = useValibotForm(v.object({
  id: v.optional(v.number(), () => (data.value as CorpLegal)?.id ?? undefined),
  name: v.optional(v.string(), () => (data.value as CorpLegal)?.name ?? ''),
  identify: v.optional(v.pipe(
    v.string(),
    v.length(18, () => t('legal-form.error.corp-identify')),
  ), () => (data.value as CorpLegal)?.identify ?? ''),
  business_license: v.optional(v.pipe(
    v.string(),
    v.minLength(1, () => t('legal-form.error.business-license')),
  ), () => (data.value as CorpLegal)?.business_license ?? ''),
}), {
  watch: [category, data],
})

const submitUser = handleUserSubmit(async (value) => {
  const url = `corp/legal/${data.value ? 'change' : 'add'}-user-legal`
  await weilaApi.value.v2.fetch(url, {
    body: value,
  })

  toast.success(t('message.success'))
  refetch()
})

const submitCorp = handleCorpSubmit(async (value) => {
  const url = `corp/legal/${data.value ? 'change' : 'add'}-corp-legal`
  await weilaApi.value.v2.fetch(url, {
    body: value,
  })

  toast.success(t('message.success'))
  refetch()
})

async function uploadFile(option: any) {
  const { onProgress, onError, onSuccess, fileItem } = option

  const formData = new FormData()
  formData.append('file', fileItem.file)

  return weilaApi.value.v2.request!
    .post<string>('common/upload-file', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (e) => {
        if (e.total) {
          onProgress?.(e.loaded / e.total, e)
        }
      },
    })
    .then((url) => {
      onSuccess?.(url)
      return url
    })
    .catch(err => onError?.(err))
}

function createUploadHandler(assign: (url: string) => void) {
  return (options: any) => {
    uploadFile(options).then(assign)
    return {
      abort() {},
    }
  }
}
</script>

<template>
  <UiPageHeader
    :title="$t('adt-message')"
    @back="$router.back"
  >
    <UiSkeleton v-if="!isFetched" :animation="true">
      <div p4 space-y-4>
        <UiSkeletonLine :rows="1" :widths="[120]" />
        <UiSkeletonLine :rows="1" :widths="['100%']" />
        <UiSkeletonLine :rows="1" :widths="['100%']" />
        <UiSkeletonLine :rows="1" :widths="[200]" />
      </div>
    </UiSkeleton>
    <div v-else>
      <div p8 border-b>
        <UiSteps
          :current="(() => {
            if (!data)
              return 1

            if (data.state === 0)
              return 2

            if (data.state === 8 || data.state === 9)
              return 3
          })()"
          w-full max-w-300
        >
          <UiStep :title="$t('legal-form.step.fill-info')" :description="$t('legal-form.step.description.fill-info')" />
          <UiStep :title="$t('legal-form.step.waiting-verify')" :description="$t('legal-form.step.description.waiting-verify')" />
          <UiStep v-if="data?.state === 9" :title="$t('legal-form.step.failed')" :description="$t('legal-form.step.description.failed')" />
          <UiStep v-else :title="$t('legal-form.step.success')" :description="$t('legal-form.step.description.success')" />
        </UiSteps>
      </div>

      <div v-if="data" p4 border-b>
        <UiDescriptions
          :title="data.category === 0 ? t('legal.type.corp') : t('legal.type.personal')" size="large"
          bordered
          :column="isNarrow ? 1 : 3"
          :data="[
            {
              label: t('legal.label.audit-status'),
              value: data.state === 8
                ? t('legal.value.passed')
                : data.state === 9
                  ? t('legal.value.failed')
                  : t('legal.value.pending'),
            },
            {
              label: t('legal.label.audit-category'),
              value: data.category === 0 ? t('legal.value.enterprise') : t('legal.value.personal'),
            },
            {
              label: t('legal.label.org-name'),
              value: data.name,
            },
            {
              label: t('legal.label.cert-number'),
              value: data.identify,
            },
            {
              label: t('legal.label.update-time'),
              value: data.updated,
            },

            {
              label: t('legal.label.reason'),
              value: data?.reason || t('legal.value.none'),
            },
          ]"
        />
      </div>

      <div v-if="data?.category !== 0" p4 border-b>
        <UiRadioGroup v-model="category" type="button">
          <UiRadio :value="0">
            {{ $t('legal.enterprise') }}
          </UiRadio>
        </UiRadioGroup>
      </div>
      <div>
        <UiForm
          v-if="category === 1"
          p4
          :model="userForm"
          :rules="userRules"
          border-b
          @submit="submitUser"
        >
          <UiFormItem :label="$t('person-name')" field="name">
            <UiInput
              v-model="userForm.name"
              clearable
              style="width: 450px"
            />
          </UiFormItem>

          <UiFormItem :label="$t('legal.identify-number')" field="identify">
            <UiInput
              v-model="userForm.identify"
              :maxlength="18"
              show-word-limit
              :placeholder="$t('legal-form.placeholder.identify')"
              clearable
              style="width: 450px"
            />
          </UiFormItem>

          <UiFormItem :label="$t('legal.label.id-card-front')" field="identify_card_front">
            <UiUpload
              :multiple="false"
              :limit="1"
              :file-list="[{ uid: 'identify_card_front', url: userForm.identify_card_front }].filter(i => i.url)"
              :default-file-list="[]"
              list-type="picture-card"
              image-preview
              :custom-request="createUploadHandler(url => { userForm.identify_card_front = url })"
            />
          </UiFormItem>

          <UiFormItem :label="$t('legal.label.id-card-reverse')" field="identify_card_reverse">
            <UiUpload
              :multiple="false"
              :file-list="[{ uid: 'identify_card_reverse', url: userForm.identify_card_reverse }].filter(i => i.url)"
              :default-file-list="[]"
              :limit="1"
              list-type="picture-card"
              image-preview
              :custom-request="createUploadHandler(url => { userForm.identify_card_reverse = url })"
            />
          </UiFormItem>

          <UiFormItem class="ui-form-item-actions">
            <UiButton variant="primary" size="large" html-type="submit">
              {{ $t('legal.update-info') }}
            </UiButton>
          </UiFormItem>
        </UiForm>

        <UiForm
          v-if="category === 0"
          p4
          :model="corpForm"
          :rules="corpRules"
          border-b
          @submit="submitCorp"
        >
          <UiFormItem :label="$t('legal.label.corp-name')" field="name">
            <UiInput
              v-model="corpForm.name"
              :placeholder="$t('legal.placeholder.corp-name')"
              clearable
              style="width: 450px"
            />
          </UiFormItem>

          <UiFormItem :label="$t('legal.label.cert-number')" field="identify">
            <UiInput
              v-model="corpForm.identify"
              :maxlength="18"
              show-word-limit
              :placeholder="$t('legal.placeholder.corp-identify')"
              clearable
              style="width: 450px"
            />
          </UiFormItem>

          <UiFormItem :label="$t('legal.label.business-license')" field="business_license">
            <UiUpload
              :multiple="false"
              :default-file-list="[]"
              :file-list="[{ uid: 'business_license', url: corpForm.business_license }].filter(i => i.url)"
              :limit="1"
              list-type="picture-card"
              image-preview
              :custom-request="createUploadHandler(url => { corpForm.business_license = url })"
            />
          </UiFormItem>

          <UiFormItem class="ui-form-item-actions">
            <UiButton variant="primary" size="large" html-type="submit">
              {{ $t('legal.update-info') }}
            </UiButton>
          </UiFormItem>
        </UiForm>
      </div>
    </div>
  </UiPageHeader>
</template>
