<script setup lang="ts">
import type { Member } from '~/types/api'
import type { TableFilters } from '~/utils/tableModel'
import { WL_IDbSessionType } from '@vois/weila-sdk-core'
import { useDebounce } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { useWeilaStore } from '~/stores/weila'

const { t } = useI18n()
const router = useRouter()
const selfInfoStore = useSelfInfoStore()
const weilaStore = useWeilaStore()
const { core: weilaCore, userInfo } = storeToRefs(weilaStore)

async function initSdk() {
  if (weilaCore.value && userInfo.value)
    return weilaCore.value

  const loggedIn = await weilaStore.autoLogin()
  return loggedIn ? weilaCore.value : null
}

const curPage = shallowRef(0)
const pageSize = shallowRef(10)

const filterInput = shallowRef('')
const key = useDebounce(filterInput, 500)

watch(key, () => {
  curPage.value = 0
})

const filters = shallowRef<TableFilters>({})

const route = useRoute('/contact/dept-[dept_id]-[dept_name]')
const { data, refetch } = useWeilaFetch<{
  count: number
  members: Member[]
}>(
  () => `corp/address/get-dept-member-list?page=${curPage.value}&size=${pageSize.value}`,
  {
    body: () => ({
      dept_id: Number(route.params.dept_id),
      ...filters.value,
      key: key.value,
    }),
  },
)

const members = computed(() => {
  if (!data.value?.members)
    return []

  if (!filterInput.value)
    return data.value.members

  const searchTerm = filterInput.value.toLowerCase()

  return data.value.members
    .filter(member =>
      member.name.toLowerCase().includes(searchTerm)
      || member.phone.toLowerCase().includes(searchTerm)
      || member.user_num.toLowerCase().includes(searchTerm)
      || member.job_num.toLowerCase().includes(searchTerm),
    )
    .sort((a, b) => a.dept_id - b.dept_id)
})

const isEditMemberModalOpen = shallowRef(false)
const isResetPasswordModalOpen = shallowRef(false)
const isDeleteMemberModalOpen = shallowRef(false)

const selectedItem = shallowRef<Member | undefined>(undefined)
const startingSessionUserId = shallowRef<number>()

async function handleSendMessage(member: Member) {
  selectedItem.value = member

  if (selfInfoStore.isCurrentUser(member.user_id))
    return

  if (!member.user_id) {
    toast.error('成员缺少用户 ID')
    return
  }

  startingSessionUserId.value = member.user_id

  try {
    const core = weilaCore.value ?? await initSdk()

    if (!core) {
      toast.error('SDK 初始化失败，请重新登录后再试')
      return
    }

    const session = await core.weila_startNewSession(
      String(member.user_id),
      WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE,
      {
        sessionName: member.name,
        sessionAvatar: member.avatar,
      },
    )

    await router.push({
      path: '/workbench/message',
      query: {
        sessionId: session.sessionId,
        sessionType: String(WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE),
        sessionName: member.name,
        sessionAvatar: member.avatar || undefined,
      },
    })
  }
  catch (err) {
    console.error('[Dept] Failed to start session:', err)
    toast.error('发送消息失败')
  }
  finally {
    startingSessionUserId.value = undefined
  }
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
            <UiInput
              v-model="filterInput" :maxlength="20" show-word-limit
              :placeholder="`${t('name')}/${t('job-number')}/${t('weila-number')}/${t('phone-number')}`" clearable
            />
          </template>
        </TableToolbar>
      </template>
      <template #extra>
        <AddDeptMemberModal v-if="selfInfoStore.isOwner" :dept-id="Number(route.params.dept_id)" @success="refetch" />
      </template>

      <MemberTable
        v-model:page="curPage" :members :count="data?.count || 0"
        @filter-change="filters = $event"
      >
        <template #actions="{ record }">
          <TableActions>
            <UiButtonGroup>
              <UiButton @click="selectedItem = record; isEditMemberModalOpen = true">
                {{ t('edit') }}
              </UiButton>

              <UiDropdown
                v-if="!selfInfoStore.isCurrentUser(record.user_id) || record.type !== 255"
                :hide-on-select="false"
              >
                <template #trigger="{ props: triggerProps }">
                  <UiButton v-bind="triggerProps">
                    <template #icon>
                      <i class="i-carbon-chevron-down" />
                    </template>
                  </UiButton>
                </template>
                <template #content>
                  <div flex="~ col" p0>
                    <UiDoption
                      v-if="!selfInfoStore.isCurrentUser(record.user_id)"
                      :disabled="startingSessionUserId === record.user_id"
                      @click="handleSendMessage(record)"
                    >
                      {{ t('button.send-message') }}
                    </UiDoption>
                    <UiDoption v-if="record.type !== 255" @click="selectedItem = record; isResetPasswordModalOpen = true">
                      {{ t('reset-password.button') }}
                    </UiDoption>
                    <UiDoption v-if="record.type !== 255" @click="selectedItem = record; isDeleteMemberModalOpen = true">
                      {{ t('注销成员') }}
                    </UiDoption>
                  </div>
                </template>
              </UiDropdown>
            </UiButtonGroup>

            <template #mobile>
              <UiButton size="small" @click="selectedItem = record; isEditMemberModalOpen = true">
                {{ t('edit') }}
              </UiButton>
              <UiButton
                v-if="!selfInfoStore.isCurrentUser(record.user_id)"
                size="small" :loading="startingSessionUserId === record.user_id"
                @click="handleSendMessage(record)"
              >
                {{ t('button.send-message') }}
              </UiButton>
              <UiButton v-if="record.type !== 255" size="small" @click="selectedItem = record; isResetPasswordModalOpen = true">
                {{ t('button.reset') }}
              </UiButton>
              <UiButton v-if="record.type !== 255" size="small" intent="danger" @click="selectedItem = record; isDeleteMemberModalOpen = true">
                {{ t('button.delete') }}
              </UiButton>
            </template>
          </TableActions>
        </template>
      </MemberTable>

      <EditMemberModal v-model:open="isEditMemberModalOpen" :member="selectedItem" :dept-id="Number(route.params.dept_id)" />
      <ResetMemberPasswordModal v-model:open="isResetPasswordModalOpen" :member="selectedItem" />
      <DeleteMemberModal v-model:open="isDeleteMemberModalOpen" :member="selectedItem" />
    </UiCard>
  </UiPageHeader>
</template>

<style scoped>
:deep(.ui-card-title) {
  flex: 1;
  min-width: 0;
}

@media (max-width: 767.98px) {
  :deep(.ui-card-title) {
    flex: 1 0 100%;
  }
}
</style>
