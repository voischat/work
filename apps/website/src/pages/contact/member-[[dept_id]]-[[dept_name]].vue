<script setup lang="ts">
import type { Member } from '~/types/api'
import type { TableFilters } from '~/utils/tableModel'
import { WL_IDbSessionType } from '@vois/weila-sdk-core'
import { useDebounce } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { useWeilaStore } from '~/stores/weila'

definePage({
  alias: 'member',
  meta: {
    name: 'submenu.member-manage',
    roles: [255, 1],
  },
})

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

const filterInput = shallowRef('')
const key = useDebounce(filterInput, 500)

const curPage = shallowRef(0)
const pageSize = shallowRef(10)

watch(key, () => {
  curPage.value = 0
})

const filters = shallowRef<TableFilters>({})

const { data } = useWeilaFetch<{
  count: number
  members: Member[]
}>(() => `corp/address/get-member-list?page=${curPage.value}&size=${pageSize.value}`, {
  body: () => ({
    ...filters.value,
    key: key.value,
  }),
})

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
    console.error('[Member] Failed to start session:', err)
    toast.error('发送消息失败')
  }
  finally {
    startingSessionUserId.value = undefined
  }
}
</script>

<template>
  <UiPageHeader :show-back="false" :title="$t($route.meta.name || '')">
    <UiCard>
      <template #title>
        <div class="member-toolbar">
          <div class="member-toolbar-actions">
            <CreateMemberModal />
            <AddDeviceModal />
          </div>
          <UiInput
            v-model="filterInput" :maxlength="20" show-word-limit
            :placeholder="`${t('name')}/${t('job-number')}/${t('weila-number')}/${t('phone-number')}`" clearable
            class="member-search"
          />
        </div>
      </template>

      <MemberTable
        v-model:page="curPage" :members :count="data?.count || 0" dept-filter
        @filter-change="filters = $event"
      >
        <template #actions="{ record }">
          <div class="member-actions-desktop">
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
                    <UiDoption v-if="record.type !== 255" type="warning" @click="selectedItem = record; isDeleteMemberModalOpen = true">
                      {{ t('注销成员') }}
                    </UiDoption>
                  </div>
                </template>
              </UiDropdown>
            </UiButtonGroup>
          </div>
          <div class="member-actions-mobile">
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
          </div>
        </template>
      </MemberTable>

      <EditMemberModal v-model:open="isEditMemberModalOpen" :member="selectedItem" />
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

.member-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
}

.member-toolbar-actions {
  display: flex;
  flex: none;
  gap: 8px;
}

.member-search {
  flex: 1;
  min-width: 0;
}

.member-actions-desktop {
  display: block;
}

.member-actions-mobile {
  display: none;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 767.98px) {
  .member-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .member-toolbar-actions {
    width: 100%;
  }

  .member-toolbar-actions > :deep(*) {
    flex: 1;
  }

  .member-toolbar-actions :deep(.ui-btn) {
    width: 100%;
  }

  .member-search {
    flex: none;
    width: 100%;
    height: 36px;
  }

  .member-actions-desktop {
    display: none;
  }

  .member-actions-mobile {
    display: flex;
    flex-wrap: wrap;
  }

  .member-actions-mobile :deep(.ui-btn) {
    flex: none;
    padding: 0 8px;
  }

  .member-actions-mobile :deep(.ui-btn-label) {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}
</style>
