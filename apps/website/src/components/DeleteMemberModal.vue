<script setup lang="ts">
import type { Member } from '~/types/api'
import { useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { invalidateOrgData } from '~/utils/invalidateOrgData'
import { removeMemberFromLists, restoreSnapshot, snapshotMemberLists } from '~/utils/optimisticMemberLists'

defineProps<{
  member?: Member
}>()

const MEMBER_LIST_KEYS = [
  'corp/address/get-member-list',
  'corp/address/get-dept-member-list',
  'corp/group/get-group-member-list',
] as const

const { t } = useI18n()

const open = defineModel('open', { default: false })

const qc = useQueryClient()

const { mutate, isPending } = useWeilaMutation<never, {
  user_id: number
}>('corp/address/delete-member', {
  async onMutate({ user_id }: { user_id: number }) {
    open.value = false

    for (const queryKey of MEMBER_LIST_KEYS) {
      await qc.cancelQueries({
        queryKey: [queryKey],
      })
    }

    const snapshot = snapshotMemberLists(qc)
    removeMemberFromLists(qc, user_id)
    return { snapshot }
  },
  onError(_error: unknown, _vars: unknown, context: { snapshot?: Parameters<typeof restoreSnapshot>[1] }) {
    if (context?.snapshot)
      restoreSnapshot(qc, context.snapshot)
  },
  onSuccess: () => {
    toast.success(t('message.success'))
  },
  onSettled: () => {
    invalidateOrgData(qc)
  },
})
</script>

<template>
  <UiModal v-model="open" :title="t('注销成员')">
    <UiDescriptions
      v-if="member"
      :column="1"
      :data="[
        { label: t('name'), value: member.name },
        { label: t('weila-number'), value: member.user_num },
        { label: t('job-number'), value: member.job_num },
        { label: t('phone-number'), value: member.phone },
      ].filter(i => i.value)"
      bordered
      mb4
    />
    <p>
      {{ t('delete.modal.hint') }} {{ t('delete.modal.content') }}
    </p>
    <template #footer>
      <UiPopconfirm
        :content="t('delete-member-modal.confirm-content')"
        type="warning"
        :trigger-loading="isPending"
        @ok="mutate({ user_id: member!.user_id })"
      >
        {{ t('button.submit') }}
      </UiPopconfirm>
    </template>
  </UiModal>
</template>
