<script setup lang="ts">
import type { WeilaCore } from '@vois/weila-sdk-core'
import type { GroupModel } from '~/api/contact'
import type { Member } from '~/types/api'
import { WL_IDbSessionType } from '@vois/weila-sdk-core'
import { useDebounce } from '@vueuse/core'
import { computed, shallowRef, watch } from 'vue'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import CreateGroupModal from '../contact/components/CreateGroupModal.vue'

export interface SessionSelectPayload {
  sessionId: string
  sessionType: number
  sessionName?: string
  sessionAvatar?: string
  memberCount?: number
}

interface GroupListResponse {
  count: number
  groups: GroupModel[]
}

interface Props {
  visible: boolean
  core: WeilaCore | null
  activeType?: 'individual' | 'group'
  title?: string
  disabledUserIds?: number[]
  loading?: boolean
  loadingText?: string
}

const props = withDefaults(defineProps<Props>(), {
  activeType: 'individual',
  title: '发起对话',
  disabledUserIds: () => [],
  loading: false,
  loadingText: '转发中...',
})

const emit = defineEmits<{
  'update:visible': [visible: boolean]
  'select': [payload: SessionSelectPayload]
}>()

const localVisible = computed({
  get: () => props.visible,
  set: value => emit('update:visible', value),
})

const currentActiveType = shallowRef(props.activeType)

const groupPage = shallowRef(0)
const groupSearch = shallowRef('')
const debouncedGroupSearch = useDebounce(groupSearch, 300)
const groupQuerySize = computed(() => debouncedGroupSearch.value.trim()
  ? 100
  : 10)

const {
  data: groupData,
  isPending: isGroupsPending,
  refetch: refetchGroups,
} = useWeilaFetch<GroupListResponse>(
  () => `corp/group/get-my-manage-group-list?page=${groupPage.value}&size=${groupQuerySize.value}`,
  {},
  {
    enabled: computed(() => props.visible),
  },
)

const groups = computed(() => {
  const list = groupData.value?.groups ?? []
  const key = debouncedGroupSearch.value.trim().toLowerCase()
  return key
    ? list.filter(group => group.name.toLowerCase().includes(key))
    : list
})
const hasMoreGroups = computed(
  () => (groupData.value?.count ?? 0) > (groupPage.value + 1) * groupQuerySize.value,
)

watch(debouncedGroupSearch, () => {
  groupPage.value = 0
})

watch(
  () => props.visible,
  (visible) => {
    if (!visible)
      return

    currentActiveType.value = props.activeType
    groupPage.value = 0
    groupSearch.value = ''
  },
)

function goPrev() {
  if (currentActiveType.value === 'group')
    groupPage.value = Math.max(0, groupPage.value - 1)
}

function goNext() {
  if (currentActiveType.value === 'group' && hasMoreGroups.value)
    groupPage.value++
}

function handleSelectMember(member: Member) {
  if (!member.user_id)
    return

  emit('select', {
    sessionId: String(member.user_id),
    sessionType: WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE,
    sessionName: member.name,
    sessionAvatar: member.avatar || undefined,
  })
}

function handleSelectGroup(group: GroupModel) {
  emit('select', {
    sessionId: String(group.id),
    sessionType: WL_IDbSessionType.SESSION_CORP_GROUP_TYPE,
    sessionName: group.name,
    sessionAvatar: group.avatar || undefined,
    memberCount: group.user_count,
  })
}
</script>

<template>
  <UiModal
    v-model="localVisible"
    :title="title"
    :footer="false"
    width="480px"
  >
    <div class="relative flex min-h-80 max-h-[70vh] flex-col gap-3 overflow-hidden">
      <div
        v-if="loading"
        class="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-white/80 backdrop-blur-sm"
      >
        <UiSpin tip-size="24" />
        <span class="text-sm text-[var(--ui-color-text-3)]">{{ loadingText }}</span>
      </div>

      <UiTabs v-model:active-key="currentActiveType">
        <UiTabPane key="individual" title="个人对话">
          <OrgTree
            class="max-h-[52vh] overflow-y-auto rounded border border-[var(--ui-color-border-2)]"
            :disabled-member-ids="disabledUserIds"
            @select-member="handleSelectMember"
          />
        </UiTabPane>

        <UiTabPane key="group" title="群组对话">
          <div class="flex flex-col gap-3">
            <UiInput
              v-model="groupSearch"
              placeholder="搜索群组"
              clearable
            />

            <UiSpin
              :loading="isGroupsPending"
              class="min-h-48"
            >
              <UiList
                :bordered="false"
                size="small"
                class="max-h-80 overflow-y-auto"
              >
                <UiListItem
                  v-for="group in groups"
                  :key="group.id"
                  class="cursor-pointer hover:bg-[var(--ui-color-fill-1)]"
                  @click="handleSelectGroup(group)"
                >
                  <UiListItemMeta>
                    <template #avatar>
                      <UiAvatar
                        :src="group.avatar?.replace(/^https?:/, '')"
                      />
                    </template>
                    <template #title>
                      {{ group.name }}
                    </template>
                  </UiListItemMeta>
                </UiListItem>
              </UiList>

              <div v-if="groups.length === 0" class="py-6 text-center text-sm text-[var(--ui-color-text-4)]">
                {{ $t('chat.empty-groups') }}
              </div>

              <CreateGroupModal @success="refetchGroups">
                <template #trigger="{ open }">
                  <UiButton variant="outline" long class="mt-3" @click="open">
                    <template #icon>
                      <i class="i-carbon-add" />
                    </template>
                    {{ $t('group.create') }}
                  </UiButton>
                </template>
              </CreateGroupModal>
            </UiSpin>

            <div class="flex justify-end gap-2 pt-2 border-t border-[var(--ui-color-border-1)]">
              <UiButton
                size="mini"
                :disabled="groupPage <= 0"
                @click="goPrev"
              >
                {{ $t('chat.previous-page') }}
              </UiButton>
              <UiButton
                size="mini"
                :disabled="!hasMoreGroups"
                @click="goNext"
              >
                {{ $t('chat.next-page') }}
              </UiButton>
            </div>
          </div>
        </UiTabPane>
      </UiTabs>
    </div>
  </UiModal>
</template>
