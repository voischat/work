<script setup lang="ts">
import type { Member } from '~/types/api'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useMemberList } from '~/composables/useMemberList'
import { useMemberSession } from '~/composables/useMemberSession'
import { useSelfInfoStore } from '~/stores/selfInfo'

const { t } = useI18n()
const route = useRoute('/contact/dept-[dept_id]-[dept_name]')
const selfInfoStore = useSelfInfoStore()

const { filterInput, curPage, filters, data, members, isLoading, isError, refetch } = useMemberList(
  () => 'corp/address/get-dept-member-list',
  () => ({
    dept_id: Number(route.params.dept_id),
  }),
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
  <UiPageHeader
    :title="$t('submenu.dept-manage')"
    @back="$router.back"
  >
    <template #breadcrumb>
      <UiBreadcrumb>
        <UiBreadcrumbItem>{{ $t('department-list') }}</UiBreadcrumbItem>
        <UiBreadcrumbItem>{{ route.params.dept_name }}</UiBreadcrumbItem>
      </UiBreadcrumb>
    </template>
    <UiCard>
      <template #title>
        <TableToolbar>
          <template #actions>
            <CreateMemberModal :dept-id="Number(route.params.dept_id)" />
            <AddDeviceModal :dept-id="Number(route.params.dept_id)" />
          </template>
          <template #search>
            <UiInputSearch
              v-model="filterInput" clearable
              :placeholder="`${t('name')}/${t('job-number')}/${t('weila-number')}/${t('phone-number')}`"
            />
          </template>
        </TableToolbar>
      </template>
      <template #extra>
        <AddDeptMemberModal v-if="selfInfoStore.isOwner" :dept-id="Number(route.params.dept_id)" @success="refetch" />
      </template>

      <MemberTable
        v-model:page="curPage" :members :count="data?.count || 0" :loading="isLoading" :error="isError"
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

      <EditMemberModal v-model:open="isEditMemberModalOpen" :member="selectedItem" :dept-id="Number(route.params.dept_id)" />
      <ResetMemberPasswordModal v-model:open="isResetPasswordModalOpen" :member="selectedItem" />
      <DeleteMemberModal v-model:open="isDeleteMemberModalOpen" :member="selectedItem" />
    </UiCard>
  </UiPageHeader>
</template>
