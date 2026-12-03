<script setup lang="ts">
import type { Member } from '~/types/api'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMemberList } from '~/composables/useMemberList'
import { useMemberSession } from '~/composables/useMemberSession'

definePage({
  alias: 'member',
  meta: {
    name: 'submenu.member-manage',
    roles: [255, 1],
  },
})

const { t } = useI18n()

const { filterInput, curPage, filters, data, members, isLoading, isError, refetch } = useMemberList(
  () => 'corp/address/get-member-list',
  () => ({}),
)

const { startingSessionUserId, startSession } = useMemberSession()

const isEditMemberModalOpen = shallowRef(false)
const isResetPasswordModalOpen = shallowRef(false)
const isDeleteMemberModalOpen = shallowRef(false)
const selectedItem = shallowRef<Member | undefined>(undefined)

function openEdit(member: Member) {
  selectedItem.value = member
  isEditMemberModalOpen.value = true
}

function openReset(member: Member) {
  selectedItem.value = member
  isResetPasswordModalOpen.value = true
}

function openDelete(member: Member) {
  selectedItem.value = member
  isDeleteMemberModalOpen.value = true
}
</script>

<template>
  <UiPageHeader :title="$t($route.meta.name || '')" @back="$router.back">
    <UiCard>
      <template #title>
        <TableToolbar>
          <template #actions>
            <CreateMemberModal />
            <AddDeviceModal />
          </template>
          <template #search>
            <UiInputSearch
              v-model="filterInput" clearable
              :placeholder="`${t('name')}/${t('job-number')}/${t('weila-number')}/${t('phone-number')}`"
            />
          </template>
        </TableToolbar>
      </template>

      <MemberTable
        v-model:page="curPage" :members :count="data?.count || 0" dept-filter :loading="isLoading" :error="isError"
        @retry="refetch"
        @filter-change="filters = $event"
      >
        <template #actions="{ record }">
          <MemberRowActions
            :record="record" :starting-user-id="startingSessionUserId"
            @edit="openEdit(record)"
            @send="startSession(record)"
            @reset="openReset(record)"
            @delete="openDelete(record)"
          />
        </template>
      </MemberTable>

      <EditMemberModal v-model:open="isEditMemberModalOpen" :member="selectedItem" />
      <ResetMemberPasswordModal v-model:open="isResetPasswordModalOpen" :member="selectedItem" />
      <DeleteMemberModal v-model:open="isDeleteMemberModalOpen" :member="selectedItem" />
    </UiCard>
  </UiPageHeader>
</template>
