<script setup lang="ts">
import type { AvatarUploaderExpose } from '~/types'
import type { Member } from '~/types/api'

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
import { useSelfInfoStore } from '~/stores/selfInfo'
import { useWeilaStore } from '~/stores/weila'
import { invalidateOrgData } from '~/utils/invalidateOrgData'
import { isRemoteImage } from '~/utils/is'

interface Props {
  member?: Member
  deptId?: number
}

const props = defineProps<Props>()
const emits = defineEmits(['success'])

const { t } = useI18n()
const { themeColor } = useAppStore()
const avatarUploaderRef = useTemplateRef<AvatarUploaderExpose>('avatarUploaderRef')

const open = defineModel('open', { default: false })
const authStore = useAuthStore()
const selfInfoStore = useSelfInfoStore()
const weilaStore = useWeilaStore()

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  user_id: v.optional(v.number(), () => props.member?.user_id),
  name: v.optional(v.pipe(v.string()), () => props.member?.name),
  job_num: v.optional(v.string(), () => props.member?.job_num),
  dept_id: v.optional(v.number(), () => props.member?.dept_id),
  sex: v.optional(v.number(), () => props.member?.sex),
  avatar: v.optional(v.string(), () => props.member?.avatar),
  phone: v.optional(v.string(), () => props.member?.phone),
  is_dept_admin: v.optional(v.number(), () => props.member?.is_dept_admin),
  loc_share: v.optional(v.number(), () => props.member?.loc_share),
  track: v.optional(v.number(), () => props.member?.track),
}), {
  watch: [
    () => props.member,
  ],
})

const { isLocked: isLocShareLocked } = useLocShareGate(form)

const { data: depts } = useWeilaFetch<{
  id: number
  name: string
  user_count: number
}[]>('corp/address/get-my-manage-all-dept', {}, {
  enabled: open,
})

const qc = useQueryClient()

watchEffect(() => open.value && reset())

const { mutate: edit, isPending } = useWeilaMutation('corp/address/change-member', {
  onSuccess() {
    open.value = false
    toast.success(t('message.success'))

    invalidateOrgData(qc)

    if (selfInfoStore.isCurrentUser(Number(form.value.user_id))) {
      qc.invalidateQueries({
        queryKey: ['corp/user/get-selfinfo'],
      })
    }

    emits('success')
    weilaStore.core?.weila_refreshSessionList()
  },
})

const submit = handleSubmit(async (values) => {
  const upload = avatarUploaderRef.value?.upload
  if (!upload)
    return
  if (form.value.avatar !== props.member?.avatar && !isRemoteImage(form.value.avatar || '')) {
    if (!(await upload()))
      return
  }
  edit(values)
})

const isFastTrackDisabled = computed(() =>
  !authStore?.vip?.supports?.track_quick,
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
  <UiModal v-model="open" :title="t('edit')" :footer="false">
    <UiForm :rules :model="form" @submit="submit">
      <UiFormItem field="name" :label="t('member.form.name.label')">
        <UiInput v-model="form.name" :maxlength="20" show-word-limit />
      </UiFormItem>
      <UiFormItem v-if="member?.product" :label="t('member.form.product.label')">
        <UiInput disabled :model-value="member.product" :maxlength="20" show-word-limit />
      </UiFormItem>
      <UiFormItem v-if="member?.imei" label="IMEI">
        <UiInput disabled :model-value="member.imei" :maxlength="20" show-word-limit />
      </UiFormItem>
      <UiFormItem field="dept_id" :label="t('member.form.dept.label')">
        <UiSelect
          v-if="!props.deptId && selfInfoStore.isOwner"
          v-model:model-value="form.dept_id"
          allow-search
          :empty="t('no-data')"
        >
          <UiOption v-for="{ name, id }, key in depts" :key :value="id" :label="name" />
        </UiSelect>
        <UiInput
          v-else
          :model-value="depts?.find(d => d.id === (props.deptId || form.dept_id))?.name || ''"
          readonly
        />
      </UiFormItem>
      <UiFormItem :label="$t('weila-number')">
        <UiInput :model-value="member?.user_num" disabled />
      </UiFormItem>
      <UiFormItem field="job_num" :label="t('member.form.job-num.label')">
        <UiInput v-model="form.job_num" :maxlength="12" show-word-limit />
      </UiFormItem>
      <UiFormItem field="phone" :label="t('phone-number')">
        <UiInput v-model="form.phone" :maxlength="11" show-word-limit />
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
          <UiFormItem v-if="member?.type !== 1" field="is_dept_admin" :label="t('dept-manager')">
            <UiSwitch
              v-model="form.is_dept_admin" :checked-value="1" :unchecked-value="0" :checked-color="themeColor"
              unchecked-color="#ddd"
              :disabled="!selfInfoStore.isOwner"
            />
          </UiFormItem>
          <UiFormItem v-if="authStore?.vip?.supports?.track" field="track" :label="t('change-member.form.track.label')">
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
  </UiModal>
</template>
