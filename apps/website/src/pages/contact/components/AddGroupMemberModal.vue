<script setup lang="ts">
import type { OrgTreeSelectedItem } from '~/components/orgTreeSelection'
import type { Member } from '~/types/api'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, shallowRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { invalidateOrgData } from '~/utils/invalidateOrgData'

const props = defineProps<{
  groupId: number
}>()

const emits = defineEmits(['success'])

const qc = useQueryClient()
const { t } = useI18n()

const open = shallowRef(false)

const selectedMembers = shallowRef<OrgTreeSelectedItem[]>([])
const selectedUserIds = computed(() => selectedMembers.value.map(item => item.id))

const { data: groupMembers, refetch, isPending: isGroupMembersPending, isError: isGroupMembersError } = useWeilaFetch<Member[]>('corp/group/get-group-all-member', {
  body: () => ({ group_id: props.groupId }),
})

const disabledMemberIds = computed(() => groupMembers.value?.map(i => i.user_id))
const isMemberEnabled = (member: Member) => member.grp_cnt < member.grp_lmt
const memberTitle = (member: Member) => `${member.name} (${member.grp_cnt}/${member.grp_lmt})`

watchEffect(() => {
  if (open.value) {
    selectedMembers.value = []
    refetch()
  }
})

const { mutate, isPending } = useWeilaMutation('corp/group/add-group-members', {
  onSuccess() {
    toast.success(t('message.success'))
    open.value = false
    invalidateOrgData(qc)
    emits('success')
  },
})
</script>

<template>
  <ModalTrigger v-model:open="open" :trigger="{ variant: 'primary' }" :title=" t('button.add-group-member') ">
    <template #content>
      <div class="group-member-picker">
        <div v-if="isGroupMembersError" class="flex flex-col items-center justify-center gap-3 py-10 text-sm text-[var(--ui-color-text-3)]">
          <span>{{ t('load-error') }}</span>
          <UiButton size="small" @click="() => refetch()">
            {{ t('retry') }}
          </UiButton>
        </div>
        <OrgTree
          v-else
          v-model:selected="selectedMembers"
          class="rounded border border-[var(--ui-color-border-2)]"
          select-mode="multi"
          :disabled-member-ids="disabledMemberIds"
          :disabled-member-ids-loading="isGroupMembersPending"
          :is-member-enabled="isMemberEnabled"
          :member-title="memberTitle"
        />
      </div>
    </template>
    <template #footer>
      <UiButton
        variant="primary" :disabled="!selectedUserIds.length || isGroupMembersError" :loading="isPending" @click="() => mutate({
          group_id: Number(props.groupId),
          user_ids: selectedUserIds,
        })"
      >
        {{ t('button.submit') }}
      </UiButton>
    </template>
  </ModalTrigger>
</template>

<style scoped>
.group-member-picker {
  box-sizing: border-box;
  width: 100%;
  height: 60vh;
  height: min(60vh, 520px);
  min-height: 320px;
  padding: 16px;
  overflow-y: auto;
}

@media (max-width: 767.98px) {
  .group-member-picker {
    height: calc(100vh - 220px);
    height: calc(100dvh - 220px);
    min-height: 360px;
  }
}
</style>
