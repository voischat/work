<script setup lang="ts">
import type { AvatarUploaderExpose } from '~/types'
import { useQueryClient } from '@tanstack/vue-query'
import md5 from 'md5'
import * as v from 'valibot'
import { computed, useTemplateRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { TrackType } from '~/api/contact'
import { toast } from '~/components/ui/toast'
import { useLocShareGate } from '~/composables/useLocShareGate'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { useAppStore } from '~/stores/app'
import { useAuthStore } from '~/stores/auth'
import { invalidateOrgData } from '~/utils/invalidateOrgData'
import { isRemoteImage } from '~/utils/is'

const props = defineProps<{
  deptId?: number
}>()

const { t } = useI18n()
const { themeColor } = useAppStore()
const avatarUploaderRef = useTemplateRef<AvatarUploaderExpose>('avatarUploaderRef')
const authStore = useAuthStore()

const open = defineModel('open', { default: false })

const { data: depts } = useWeilaFetch<any[]>('corp/address/get-my-manage-all-dept', {}, {
  enabled: open,
})

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  name: v.string(() => t('form.error.name-nonempty')),
  phone: v.optional(v.string(() => t('form.error.phone-nonempty'))),
  password: v.string(() => t('form.error.password-nonempty')),
  job_num: v.optional(v.string(), ''),
  dept_id: v.optional(v.number(), 0),
  sex: v.optional(v.number(), 0),
  avatar: v.optional(v.string(), ''),
  is_dept_admin: v.optional(v.number(), 0),
  loc_share: v.optional(v.number(), 1),
  track: v.optional(v.number(), 0),
}))

const { isLocked: isLocShareLocked } = useLocShareGate(form)

watchEffect(() => {
  if (open.value) {
    reset()

    if (props.deptId !== undefined)
      form.value.dept_id = props.deptId
  }
})

const qc = useQueryClient()

const { mutate: createMember, isPending } = useWeilaMutation('corp/address/create-member', {
  onSuccess() {
    invalidateOrgData(qc)
    reset()
    toast.success(t('message.success'))
    open.value = false
  },
})

const submit = handleSubmit(async (values: any) => {
  const upload = avatarUploaderRef.value?.upload
  if (!upload)
    return
  if (form.value.avatar && !isRemoteImage(form.value.avatar)) {
    if (!(await upload()))
      return
  }

  createMember({
    ...values,
    password: values.password
      ? md5(values?.password)
      : undefined,
  })
})

const isFastTrackDisabled = computed(() =>
  !authStore.vip?.supports.track_quick,
)

const getPowerWarningTooltip = () => t('tooltips.track.power-warning')
const getFlagshipFeatureTooltip = () => t('tooltips.track.flagship-feature')

const getFastTrackTooltip = computed(() => () =>
  isFastTrackDisabled.value
    ? getFlagshipFeatureTooltip()
    : getPowerWarningTooltip(),
)

const getLocShareTooltip = computed(() => () =>
  isLocShareLocked.value
    ? t('tooltips.loc-share.pro-feature')
    : '',
)
</script>

<template>
  <ModalTrigger v-model:open="open" :trigger="{ variant: 'primary' }" :title=" t('create-member') ">
    <template #content>
      <UiForm :rules :model="form" @submit="submit">
        <UiFormItem field="name">
          <template #label>
            <RequiredLabel>
              {{ t('name') }}
            </RequiredLabel>
          </template>
          <UiInput v-model="form.name" :maxlength="20" show-word-limit />
        </UiFormItem>
        <UiFormItem field="dept_id" :label="t('member.form.dept.label')">
          <UiSelect
            v-if="props.deptId === undefined"
            allow-search :empty="t('no-data')"
            @change="value => form.dept_id = Number(value)"
          >
            <UiOption v-for="{ name, id }, key in depts" :key :value="id" :label="name" />
          </UiSelect>
          <UiInput
            v-else
            :model-value="depts?.find(d => d.id === props.deptId)?.name || ''"
            readonly
          />
        </UiFormItem>
        <UiFormItem field="job_num" :label="t('member.form.job-num.label')">
          <UiInput v-model="form.job_num" :maxlength="12" show-word-limit />
        </UiFormItem>
        <UiFormItem field="phone" :label=" t('phone-number') ">
          <UiInput v-model="form.phone" :maxlength="11" show-word-limit />
        </UiFormItem>
        <UiFormItem field="password">
          <template #label>
            <RequiredLabel>
              {{ t('password') }}
            </RequiredLabel>
          </template>
          <UiInput v-model="form.password" />
        </UiFormItem>
        <details class="mb-5">
          <summary class="flex cursor-pointer list-none select-none items-center text-sm text-[var(--ui-color-text-2)]">
            <span class="flex flex-[0_0_calc(100%*5/24)] items-center justify-end gap-1 overflow-hidden pr-4 whitespace-nowrap max-md:flex-none max-md:justify-start max-md:pr-0">
              <i class="i-carbon-chevron-down text-xs" />
              {{ t('advanced-settings') }}
            </span>
          </summary>
          <div class="mt-4">
            <UiFormItem field="sex" :label="t('member.form.gender.label')">
              <UiRadioGroup v-model="form.sex">
                <UiRadio :value="0">
                  {{ t('male') }}
                </UiRadio>
                <UiRadio :value="1">
                  {{ t('female') }}
                </UiRadio>
              </UiRadioGroup>
            </UiFormItem>
            <UiFormItem field="avatar" :label="t('member.form.avatar.label')">
              <AvatarUploader ref="avatarUploaderRef" v-model:src="form.avatar" />
            </UiFormItem>
            <UiFormItem
              field="loc_share" :label="t('member.form.loc_share.label')"
            >
              <UiSwitch
                v-model="form.loc_share" v-tips="getLocShareTooltip"
                :checked-value="1" :unchecked-value="0" :checked-color="themeColor"
                :disabled="isLocShareLocked" unchecked-color="#ddd"
              />
            </UiFormItem>

            <UiFormItem field="is_dept_admin" :label="t('dept-manager')">
              <UiSwitch v-model="form.is_dept_admin" :checked-value="1" :unchecked-value="0" :checked-color="themeColor" unchecked-color="#ddd" />
            </UiFormItem>
            <UiFormItem v-if="authStore.vip?.supports.track" field="track" :label="t('change-member.form.track.label')">
              <UiRadioGroup v-model="form.track" type="button">
                <UiRadio :value="TrackType.Close">
                  {{ t('track-type.close') }}
                </UiRadio>
                <UiRadio :value="TrackType.Low">
                  {{ t('track-type.low') }}
                </UiRadio>
                <UiRadio :value="TrackType.Medium">
                  {{ t('track-type.medium') }}
                </UiRadio>
                <UiRadio
                  v-tips="getPowerWarningTooltip"
                  :value="TrackType.High"
                >
                  {{ t('track-type.high') }}
                </UiRadio>
                <UiRadio
                  v-disabled="isFastTrackDisabled"
                  v-tips="getFastTrackTooltip"
                  :value="TrackType.Fast"
                >
                  {{ t('track-type.fast') }}
                </UiRadio>
              </UiRadioGroup>
            </UiFormItem>
          </div>
        </details>

        <UiFormItem class="ui-form-item-actions">
          <UiButton mla variant="primary" html-type="submit" :loading="isPending">
            {{ t('button.submit') }}
          </UiButton>
        </UiFormItem>
      </UiForm>
    </template>
  </ModalTrigger>
</template>

<style scoped>
.a-radio-group[type="button"] .a-radio-button,
.a-radio-group[type="button"] .a-radio-button .a-radio-button-label {
  white-space: nowrap;
  word-break: keep-all;
}
</style>
