<script setup lang="ts">
import type { OrgTreeSelectedItem } from '~/components/orgTreeSelection'
import type { Member } from '~/types/api'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, shallowRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

const props = defineProps<{
  deptId: number
}>()

const qc = useQueryClient()
const { t } = useI18n()

const open = shallowRef(false)

const selectedMembers = shallowRef<OrgTreeSelectedItem[]>([])
const selectedUserIds = computed(() => selectedMembers.value.map(item => item.id))

const { data: deptMembers, isPending: isDeptMembersPending } = useWeilaFetch<Member[]>('corp/address/get-dept-all-member', {
  body: () => ({ dept_id: props.deptId }),
}, {
  enabled: open,
})

const disabledMemberIds = computed(() => deptMembers.value?.map(i => i.user_id))

watchEffect(() => {
  if (open.value)
    selectedMembers.value = []
})

const { mutate, isPending } = useWeilaMutation<never, {
  dept_id: number
  user_ids: number[]
}>('corp/address/add-dept-members', {
  onSuccess() {
    toast.success(t('message.success'))
    open.value = false
    qc.invalidateQueries({
      queryKey: ['corp/address/get-dept-member-list'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/address/get-dept-all-member'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/address/get-my-manage-all-dept'],
    })
  },
})
</script>

<template>
  <ModalTrigger v-model:open="open" :title="t('add-member')" :trigger="{ variant: 'primary' }">
    <template #content>
      <div class="dept-member-picker">
        <OrgTree
          v-model:selected="selectedMembers"
          class="rounded border border-neutral-200"
          select-mode="multi"
          :disabled-member-ids="disabledMemberIds"
          :disabled-member-ids-loading="isDeptMembersPending"
        />
      </div>
    </template>
    <template #footer>
      <UiButton
        variant="primary" :disabled="!selectedUserIds.length" :loading="isPending" @click="() => mutate({
          dept_id: Number(props.deptId),
          user_ids: selectedUserIds,
        })"
      >
        {{ t('button.submit') }}
      </UiButton>
    </template>
  </ModalTrigger>
</template>

<style scoped>
.dept-member-picker {
  box-sizing: border-box;
  width: 100%;
  height: 60vh;
  height: min(60vh, 520px);
  min-height: 320px;
  padding: 16px;
  overflow-y: auto;
}

@media (max-width: 767.98px) {
  .dept-member-picker {
    height: calc(100vh - 220px);
    height: calc(100dvh - 220px);
    min-height: 360px;
  }
}
</style>
