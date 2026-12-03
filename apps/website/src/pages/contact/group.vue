<script setup lang="ts">
import type { GroupModel } from '~/api/contact'
import type { TableColumn } from '~/utils/tableModel'
import { useQueryClient } from '@tanstack/vue-query'
import { useMediaQuery } from '@vueuse/core'
import { computed, ref as deepRef, shallowRef, watch } from 'vue'

import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { fetchWeilaQuery, useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { $inspect } from '~/utils/inspect'
import { invalidateOrgData } from '~/utils/invalidateOrgData'
import CreateGroupModal from './components/CreateGroupModal.vue'
import EditGroupModal from './components/EditGroupModal.vue'

interface GroupListResponse {
  groups: GroupModel[]
  count: number
}

definePage({
  meta: {
    name: 'submenu.group-manage',
  },
})

const { t } = useI18n()

const router = useRouter()

const curPage = shallowRef(0)
const pageSize = shallowRef(10)

const { data: depts } = useWeilaFetch<{
  id: number
  name: string
  user_count: number
}[]>('corp/address/get-my-manage-all-dept')

const selfInfoStore = useSelfInfoStore()
const isDeptAdmin = computed(() => selfInfoStore.isDeptAdmin)

const { data, refetch, isLoading, isError } = useWeilaFetch<GroupListResponse>(() => `corp/group/get-my-manage-group-list?page=${curPage.value}&size=${pageSize.value}`)
const selfUserId = computed(() => Number(selfInfoStore.selfInfo?.user_id))
const groupMembership = shallowRef<Record<number, boolean>>({})
const membershipPending = new Set<number>()

const columns = computed<TableColumn<GroupModel>[]>(() => [
  {
    key: 'avatar',
    title: t('avatar'),
  },
  {
    key: 'name',
    title: t('name'),
  },
  {
    key: 'id',
    title: t('group-id'),
    mobileHide: true,
  },
  {
    key: 'user_count',
    title: t('user-count'),
  },
  {
    key: 'burst_mode',
    title: t('burst-mode'),
  },
  {
    key: 'dept_ids',
    title: t('dept.name'),
    filter: isDeptAdmin.value
      ? undefined
      : {
          multiple: true,
          options: (depts.value ?? []).map(dept => ({ label: dept.name, value: dept.id })),
          predicate: (values, group) => values.includes(group.dept_id),
        },
  },
  {
    key: 'created',
    title: t('created'),
    mobileHide: true,
  },
  {
    key: 'actions',
    title: t('controls'),
  },
])

function burstLabel(mode: number): string {
  const labels: Record<number, string> = {
    0: t('burst-mode-0'),
    1: t('burst-mode-1'),
    2: t('burst-mode-2'),
  }

  return labels[mode] ?? ''
}

function deptName(deptId: number): string {
  return depts.value?.find(dept => dept.id === deptId)?.name ?? ''
}

async function ensureGroupMembership(groupId: number): Promise<void> {
  if (selfInfoStore.isOwner || selfInfoStore.isAdmin)
    return
  if (groupId in groupMembership.value || membershipPending.has(groupId))
    return

  membershipPending.add(groupId)
  try {
    const members = await fetchWeilaQuery<{ user_id: number }[]>('corp/group/get-group-all-member', {
      body: { group_id: groupId },
    })
    groupMembership.value = {
      ...groupMembership.value,
      [groupId]: members.some(member => Number(member.user_id) === selfUserId.value),
    }
  }
  catch (error) {
    console.error(`获取群组 ${groupId} 成员失败:`, error)
  }
  finally {
    membershipPending.delete(groupId)
  }
}

const isMobile = useMediaQuery('(max-width: 767.98px)')

watch([
  isMobile,
  () => data.value?.groups,
], ([mobile, groups]) => {
  if (!mobile)
    return
  for (const group of groups ?? [])
    ensureGroupMembership(group.id)
}, { immediate: true })

const selectedGroup = deepRef<any>(undefined)
const isDeleteGroupModalOpen = shallowRef(false)
const qc = useQueryClient()

const checkedGroupIds = deepRef<number[]>([])

const { mutate: deleteGroup, isPending: isDeleteGroupPending } = useWeilaMutation<{
  group_id: number
}>('corp/group/delete-group', {
  onSuccess: () => {
    isDeleteGroupModalOpen.value = false
    toast.success(t('message.success'))
    invalidateOrgData(qc)
  },
})

$inspect(checkedGroupIds)

function openGroup(group: GroupModel) {
  router.push(`/contact/group-${group.id}-${group.name}`)
}

function canSendGroupMessage(group: GroupModel) {
  return selfInfoStore.isOwner
    || selfInfoStore.isAdmin
    || groupMembership.value[group.id] === true
}

function openGroupChat(group: GroupModel) {
  if (!canSendGroupMessage(group))
    return

  router.push({
    path: '/workbench/message',
    query: {
      sessionId: String(group.id),
      sessionType: '18',
      sessionName: group.name,
      sessionAvatar: group.avatar || undefined,
    },
  })
}
</script>

<template>
  <UiPageHeader
    :title="$t($route.meta.name || '')"
    @back="$router.back"
  >
    <UiCard>
      <template #title>
        <UiSpace>
          <CreateGroupModal />
        </UiSpace>
      </template>

      <DataTable
        v-model:page="curPage"
        :columns="columns"
        :data="data?.groups ?? []"
        :total="data?.count || 0"
        :loading="isLoading"
        :error="isError"
        fixed-layout
        @row-click="openGroup"
        @retry="refetch"
      >
        <template #cell-avatar="{ record }">
          <UiAvatar :src="record.avatar?.replace(/^https?:/, '')">
            <i class="i-carbon-user" />
          </UiAvatar>
        </template>
        <template #cell-burst_mode="{ record }">
          <UiTag>{{ burstLabel(record.burst_mode) }}</UiTag>
        </template>
        <template #cell-dept_ids="{ record }">
          {{ deptName(record.dept_id) }}
        </template>
        <template #cell-created="{ record }">
          {{ new Date(record.created * 1000).toLocaleDateString() }}
        </template>
        <template #cell-actions="{ record }">
          <div flex gap2>
            <EditGroupModal :group="selectedGroup" @success="refetch">
              <UiButton @click="() => selectedGroup = record">
                {{ t('button.edit') }}
              </UiButton>
            </EditGroupModal>
            <UiDropdown :hide-on-select="false">
              <template #trigger="{ props: triggerProps }">
                <UiButton v-bind="triggerProps" @click="ensureGroupMembership(record.id)">
                  <template #icon>
                    <i class="i-carbon-chevron-down" />
                  </template>
                </UiButton>
              </template>
              <template #content>
                <div flex="~ col" p0>
                  <UiDoption v-if="canSendGroupMessage(record)" @click="openGroupChat(record)">
                    {{ t('button.send-message') }}
                  </UiDoption>
                  <UiDoption type="warning" @click="selectedGroup = record; isDeleteGroupModalOpen = true">
                    {{ t('button.delete') }}
                  </UiDoption>
                </div>
              </template>
            </UiDropdown>
          </div>
        </template>
        <template #card-actions="{ record }">
          <EditGroupModal :group="selectedGroup" @success="refetch">
            <UiButton size="small" @click="() => selectedGroup = record">
              {{ t('button.edit') }}
            </UiButton>
          </EditGroupModal>
          <UiButton v-if="canSendGroupMessage(record)" size="small" @click="openGroupChat(record)">
            {{ t('button.send-message') }}
          </UiButton>
          <UiButton size="small" intent="danger" @click="selectedGroup = record; isDeleteGroupModalOpen = true">
            {{ t('button.delete') }}
          </UiButton>
        </template>
      </DataTable>
      <UiModal v-model="isDeleteGroupModalOpen" :title="t('delete.modal.title')">
        <p>{{ t('delete.modal.hint') }} {{ t('delete.modal.content') }}</p>
        <template #footer>
          <UiButton variant="primary" :loading="isDeleteGroupPending" @click="deleteGroup({ group_id: selectedGroup?.id })">
            {{ t('button.submit') }}
          </UiButton>
        </template>
      </UiModal>
    </UiCard>
  </UiPageHeader>
</template>
