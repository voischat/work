<script setup lang="ts">
import type { AppItem, AppListResponse } from '~/api/application'
import type { TableColumn } from '~/utils/tableModel'
import { useClipboard } from '@vueuse/core'
import { storeToRefs } from 'pinia'

import { ref as deepRef, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { useSelfInfoStore } from '~/stores/selfInfo'
import CreateApplicationModal from './components/CreateApplicationModal.vue'

definePage({
  path: '/workbench/application',
  name: '/workbench/application',
  meta: {
    name: 'submenu.application',
    roles: [255],
    vip: 'api',
  },
})

const { t } = useI18n()
const selfInfoStore = useSelfInfoStore()
const { isOwner } = storeToRefs(selfInfoStore)

const curPage = shallowRef(0)
const pageSize = shallowRef(10)

const { data, refetch, isLoading, isError } = useWeilaFetch<AppListResponse>(() => `corp/api/manage/get-app-list?page=${curPage.value}&size=${pageSize.value}`)

const columns: TableColumn<AppItem>[] = [
  {
    key: 'name',
    title: t('name'),
  },
  {
    key: 'app_id',
    title: t('application.app-id'),
  },
  {
    key: 'app_key',
    title: t('application.app-key'),
    width: 360,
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
]

const revealedAppId = shallowRef<string>()
const { copy } = useClipboard()

function toggleKey(app: AppItem) {
  revealedAppId.value = revealedAppId.value === app.app_id
    ? undefined
    : app.app_id
}

function maskedKey(key: string) {
  return key.length <= 8
    ? '••••••••'
    : `${key.slice(0, 4)}••••${key.slice(-4)}`
}

async function copyKey(key: string) {
  if (!key)
    return
  await copy(key)
  toast.success(t('button.copied'))
}

const selectedForDelete = deepRef<AppItem>()
const isDeleteModalOpen = shallowRef(false)

const { mutate: deleteApp, isPending: isDeletePending } = useWeilaMutation<unknown, { appid: string }>('corp/api/manage/delete-app', {
  onSuccess() {
    isDeleteModalOpen.value = false
    toast.success(t('message.success'))
    if ((data.value?.apps?.length ?? 0) === 1 && curPage.value > 0)
      curPage.value--
    refetch()
  },
})

function confirmDelete() {
  if (!selectedForDelete.value)
    return
  deleteApp({ appid: selectedForDelete.value.app_id })
}
</script>

<template>
  <UiPageHeader
    :title="$t($route.meta.name || '')"
    @back="$router.back"
  >
    <UiCard>
      <template #title>
        <CreateApplicationModal v-if="isOwner" @success="refetch" />
      </template>
      <template #extra>
        <UiLink
          v-if="isOwner"
          href="https://api.voischat.cn/common/work-exported-docs"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ t('application.api-docs') }}
        </UiLink>
      </template>

      <UiResult
        v-if="!isOwner"
        status="403"
        :subtitle="t('application.no-permission')"
      />
      <DataTable
        v-else
        v-model:page="curPage"
        :columns="columns"
        :data="data?.apps ?? []"
        :total="data?.count ?? 0"
        :loading="isLoading"
        :error="isError"
        size="large"
        @retry="refetch"
      >
        <template #cell-app_key="{ record }">
          <div flex items-center gap2>
            <span font-mono block w-56 break-all>
              {{ revealedAppId === record.app_id ? record.app_key : maskedKey(record.app_key) }}
            </span>
            <UiButton size="mini" @click="toggleKey(record)">
              <template #icon>
                <i :class="revealedAppId === record.app_id ? 'i-carbon-view-off' : 'i-carbon-view'" />
              </template>
            </UiButton>
            <UiButton size="mini" :disabled="!record.app_key" @click="copyKey(record.app_key)">
              {{ t('button.copy') }}
            </UiButton>
          </div>
        </template>
        <template #cell-created="{ record }">
          {{ new Date(record.created * 1000).toLocaleDateString() }}
        </template>
        <template #cell-actions="{ record }">
          <UiButton intent="danger" @click="selectedForDelete = record; isDeleteModalOpen = true">
            {{ t('button.delete') }}
          </UiButton>
        </template>
      </DataTable>

      <UiModal v-model="isDeleteModalOpen" :title="t('button.delete')">
        <p>{{ t('delete.modal.hint') }} {{ t('delete.modal.content') }}</p>
        <template #footer>
          <UiButton variant="primary" :loading="isDeletePending" @click="confirmDelete">
            {{ t('button.submit') }}
          </UiButton>
        </template>
      </UiModal>
    </UiCard>
  </UiPageHeader>
</template>
