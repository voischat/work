<script setup lang="ts">
import type { AvatarUploaderExpose } from '~/types'
import { useQueryClient } from '@tanstack/vue-query'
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
import { isRemoteImage } from '~/utils/is'

interface Props {
  deptId?: number
}

const props = defineProps<Props>()

const { t } = useI18n()
const { themeColor } = useAppStore()
const formRef = useTemplateRef('formRef')

const open = defineModel('open', { default: false })
const authStore = useAuthStore()

const avatarUploaderRef = useTemplateRef<AvatarUploaderExpose>('avatarUploaderRef')

const { data: depts } = useWeilaFetch<any>('corp/address/get-my-manage-all-dept', {}, {
  enabled: open,
})

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  verifycode: v.optional(v.pipe(v.string(), v.minLength(1, () => t('form.error.verify-code-nonempty'))), ''),
  name: v.pipe(v.string(() => t('form.error.name-nonempty'))),
  job_num: v.optional(v.string(), ''),
  dept_id: v.optional(v.number(), 0),
  sex: v.optional(v.number(), 0),
  avatar: v.optional(v.string(), ''),
  phone: v.optional(v.string(), ''),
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

const { mutate, isPending } = useWeilaMutation('corp/address/add-device', {
  onSuccess() {
    toast.success(t('message.success'))
    qc.invalidateQueries({
      queryKey: ['corp/address/get-member-list'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/address/get-dept-member-list'],
    })
    open.value = false
    reset()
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

  mutate(values)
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
  <ModalTrigger v-model:open="open" :trigger="{ variant: 'primary' }" :title=" t('add-device') ">
    <template #content>
      <UiForm ref="formRef" :model="form" :rules auto-label-width @submit="submit">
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
            :model-value="depts?.find((d: any) => d?.id === props.deptId)?.name || ''"
            readonly
          />
        </UiFormItem>
        <UiFormItem field="job_num" :label="t('member.form.job-num.label')">
          <UiInput v-model="form.job_num" :maxlength="12" show-word-limit />
        </UiFormItem>
        <UiFormItem field="verifycode">
          <template #label>
            <RequiredLabel>
              {{ t('verify-code') }}
            </RequiredLabel>
          </template>
          <UiInput v-model="form.verifycode" :maxlength="20" show-word-limit />
        </UiFormItem>
        <UiFormItem :label="t('phone-number')" field="phone">
          <UiInput v-model="form.phone" :maxlength="11" show-word-limit />
        </UiFormItem>

        <UiFormItem field="sex" :label="t('gender')">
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

        <UiFormItem class="ui-form-item-actions">
          <UiButton :loading="isPending" mla variant="primary" @click="(e) => formRef?.handleSubmit(e)">
            {{ t('button.submit') }}
          </UiButton>
        </UiFormItem>
      </UiForm>
    </template>
  </ModalTrigger>
</template>
