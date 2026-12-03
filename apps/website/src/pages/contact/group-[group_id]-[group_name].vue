<script setup lang="ts">
import type { Member } from '~/types/api'
import type { TableColumn } from '~/utils/tableModel'
import { useQuery } from '@tanstack/vue-query'
import { computed, shallowRef } from 'vue'

import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { TrackType } from '~/api/contact'
import { useMemberSession } from '~/composables/useMemberSession'
import { useWeilaApi } from '~/composables/useWeilaApi'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useSelfInfoStore } from '~/stores/selfInfo'
import AddGroupMemberModal from './components/AddGroupMemberModal.vue'
import DeleteGroupMemberModal from './components/DeleteGroupMemberModal.vue'

const { t } = useI18n()
const route = useRoute('/contact/group-[group_id]-[group_name]')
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
const weilaApi = useWeilaApi()
const groupId = computed(() => Number(route.params.group_id))
const selfUserId = computed(() => Number(selfInfoStore.selfInfo?.user_id))

const columns = computed<TableColumn<Member>[]>(() => [
  {
    key: 'avatar',
    title: t('avatar'),
  },
  {
    key: 'online_status',
    title: t('member.online-status'),
    width: 100,
  },
  {
    key: 'name',
    title: t('name'),
  },
  {
    key: 'user_num',
    title: t('weila-number'),
  },
  {
    key: 'phone',
    title: t('phone-number'),
  },
  {
    key: 'dept_ids',
    title: t('dept.name'),
    filter: isDeptAdmin.value
      ? undefined
      : {
          multiple: true,
          options: (depts.value ?? []).map(dept => ({ label: dept.name, value: dept.id })),
          predicate: (values, member) => values.includes(member.dept_id),
        },
  },
  {
    key: 'loc_share',
    title: t('loc_share'),
  },
  {
    key: 'track',
    title: t('track'),
  },
  {
    key: 'actions',
    title: t('controls'),
  },
])

function trackLabel(track: number): string {
  const labels: Record<number, string> = {
    [TrackType.Close]: t('track-type.close'),
    [TrackType.High]: t('track-type.high'),
    [TrackType.Medium]: t('track-type.medium'),
    [TrackType.Low]: t('track-type.low'),
    [TrackType.Fast]: t('track-type.fast'),
  }

  return labels[track] ?? ''
}

function deptName(deptId: number): string {
  return depts.value?.find(dept => dept.id === deptId)?.name ?? ''
}

const { startingSessionUserId, startSession } = useMemberSession()

const { data, isLoading } = useWeilaFetch<{ count: number, members: Member[] }>(() => `corp/group/get-group-member-list?page=${curPage.value}&size=${pageSize.value}`, {
  body: () => ({
    group_id: groupId.value,
  }),
})

const { data: canSendGroupMessage } = useQuery<boolean>({
  enabled: computed(() => Boolean(selfUserId.value && groupId.value)),
  queryKey: ['corp/group/get-group-all-member/self-membership', groupId, selfUserId],
  queryFn: async () => {
    const members = await weilaApi.value.v2.fetch<Member[]>('corp/group/get-group-all-member', {
      body: { group_id: groupId.value },
    })

    return members.some(member => Number(member.user_id) === selfUserId.value)
  },
})

const isEditModalVisible = shallowRef(false)
const selectedItem = shallowRef<Member | undefined>(undefined)

function openGroupChat() {
  if (canSendGroupMessage.value !== true)
    return

  router.push({
    path: '/workbench/message',
    query: {
      sessionId: String(route.params.group_id),
      sessionType: '18',
      sessionName: String(route.params.group_name),
    },
  })
}

function openMember(member: Member) {
  selectedItem.value = member
  isEditModalVisible.value = true
}
</script>

<template>
  <UiPageHeader
    show-back
    :title="$t('submenu.group-manage')"
    @back="$router.back"
  >
    <template #breadcrumb>
      <UiBreadcrumb>
        <UiBreadcrumbItem>{{ $t('group-list') }}</UiBreadcrumbItem>
        <UiBreadcrumbItem>{{ route.params.group_name }}</UiBreadcrumbItem>
      </UiBreadcrumb>
    </template>
    <template #extra>
      <UiButton v-if="canSendGroupMessage || selfInfoStore.isOwner || selfInfoStore.isAdmin" variant="primary" @click="openGroupChat">
        {{ t('button.send-message') }}
      </UiButton>
    </template>
    <UiCard>
      <template #title>
        <UiSpace>
          <AddGroupMemberModal :group-id="groupId">
            <UiButton>
              <i i-ph-plus inline-block /> {{ t('button.add-group-member') }}
            </UiButton>
          </AddGroupMemberModal>
        </UiSpace>
      </template>

      <DataTable
        v-model:page="curPage"
        :columns="columns"
        :data="data?.members ?? []"
        :total="data?.count || 0"
        :loading="isLoading"
        fixed-layout
        @row-click="openMember"
      >
        <template #cell-avatar="{ record }">
          <UiAvatar :src="record.avatar?.replace(/^https?:/, '')">
            <i class="i-carbon-user" />
          </UiAvatar>
        </template>
        <template #cell-online_status="{ record }">
          <UiTag :color="record.online_status === 1 ? 'green' : 'gray'">
            {{ record.online_status === 1 ? t('online') : t('offline') }}
          </UiTag>
        </template>
        <template #cell-dept_ids="{ record }">
          {{ deptName(record.dept_id) }}
        </template>
        <template #cell-loc_share="{ record }">
          <UiTag v-if="record.loc_share" color="green">
            {{ t('open') }}
          </UiTag>
          <UiTag v-else color="gray">
            {{ t('close') }}
          </UiTag>
        </template>
        <template #cell-track="{ record }">
          <UiTag>{{ trackLabel(record.track) }}</UiTag>
        </template>
        <template #cell-actions="{ record }">
          <div flex gap2>
            <UiButton
              v-if="!selfInfoStore.isCurrentUser(record.user_id)"
              :disabled="startingSessionUserId === record.user_id"
              @click="startSession(record)"
            >
              {{ t('button.send-message') }}
            </UiButton>
            <DeleteGroupMemberModal
              :group-id="groupId" :member="selectedItem"
            >
              <UiButton intent="danger">
                {{ t('button.delete') }}
              </UiButton>
            </DeleteGroupMemberModal>
          </div>
        </template>
      </DataTable>

      <EditMemberModal v-model:open="isEditModalVisible" :member="selectedItem" />
    </UiCard>
  </UiPageHeader>
</template>
