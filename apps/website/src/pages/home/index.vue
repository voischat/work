<script setup lang="ts">
import type { VipInfo } from '~/stores/auth'
import type { Corp } from '~/types'
import { watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useSelfInfoStore } from '~/stores/selfInfo'
import EditCorpModal from '../contact/components/EditCorpModal.vue'

definePage({
  meta: {
    name: 'corp-info',
  },
})

const router = useRouter()

const { data: corp, isSuccess, isLoading, isError, refetch } = useWeilaFetch<Corp>('corp/org/get-my-org')

const { data: vip } = useWeilaFetch<VipInfo>('corp/org/get-vip-membership')

watchEffect(() => {
  if (isSuccess.value && !corp.value)
    router.push('/create-org')
})

const selfInfoStore = useSelfInfoStore()
</script>

<template>
  <UiPageHeader :show-back="false" :title="$t('corp-info')">
    <div>
      <UiSkeleton v-if="isLoading" :animation="true" class="w-full overflow-hidden rounded-lg bg-base">
        <div class="border p-6 max-md:p-4">
          <div class="flex items-center gap-4">
            <div class="h-[70px] w-[70px] flex-none rounded-xl bg-[var(--ui-color-fill-2)] max-md:h-[56px] max-md:w-[56px]" />
            <div class="min-w-0 flex-1">
              <UiSkeletonLine :rows="1" :widths="['45%']" />
              <UiSkeletonLine :rows="1" :widths="['28%']" />
            </div>
          </div>
        </div>
        <div class="org-stats" my4 gap-2>
          <div v-for="index in 4" :key="index" class="border rounded-lg p4">
            <UiSkeletonLine :rows="1" :widths="['42%']" />
            <UiSkeletonLine :rows="1" :widths="['68%']" />
          </div>
        </div>
      </UiSkeleton>
      <UiResult v-else-if="isError" status="error" :subtitle="$t('load-error')">
        <UiButton @click="() => refetch()">
          {{ $t('retry') }}
        </UiButton>
      </UiResult>
      <UiEmpty v-else-if="!corp" />
      <div v-else w-full overflow-hidden rounded-lg duration-300 bg-base>
        <div class="border p-6 max-md:p-4">
          <header class="org-header">
            <div class="org-identity">
              <UiImage :src="corp.avatar" class="org-avatar" />
              <div class="org-meta">
                <h1 class="org-name">
                  {{ corp.name || 'Organization' }}
                </h1>
                <div class="org-badges">
                  <CertificationTag v-if="selfInfoStore.isOwner" />
                  <UiTag>
                    {{ vip?.name }} <span v-if="vip?.level">({{ new Date(corp.vip_expired * 1000).toLocaleDateString() }})</span>
                  </UiTag>
                </div>
              </div>
            </div>

            <UiSpace v-if="selfInfoStore.isOwner" class="org-actions">
              <EditCorpModal />
              <UiButton variant="primary" @click="$router.push('/home/legal')">
                {{ $t('org.auth') }}
              </UiButton>
            </UiSpace>
          </header>
        </div>
        <div class="org-stats" my4 gap-2>
          <RouterLink to="/contact/member" border rounded-lg p4>
            <UiStatistic :title="$t('member-count') " :value="corp.member_cnt" show-group-separator />
          </RouterLink>
          <RouterLink to="/contact/dept" border rounded-lg p4>
            <UiStatistic :title="$t('dept-count') " :value="corp.dept_cnt" show-group-separator />
          </RouterLink>
          <RouterLink to="/contact/group" border rounded-lg p4>
            <UiStatistic :title="$t('group-count')" :value="corp.group_cnt" show-group-separator />
          </RouterLink>
          <RouterLink to="/contact/member" border rounded-lg p4>
            <UiStatistic :title="$t('device-count')" :value="corp.device_cnt" show-group-separator />
          </RouterLink>
        </div>
      </div>
    </div>
  </UiPageHeader>
</template>

<style scoped>
.org-header {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
}

.org-identity {
  display: flex;
  gap: 16px;
  align-items: center;
  min-width: 0;
}

.org-avatar {
  flex: none;
  width: 70px;
  height: 70px;
  overflow: hidden;
  border-radius: 12px;
}

.org-avatar :deep(.ui-image-inner) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.org-meta {
  min-width: 0;
}

.org-name {
  margin: 0;
  color: var(--ui-color-text-1);
  font-size: 24px;
  font-weight: 600;
  line-height: 32px;
  overflow-wrap: anywhere;
}

.org-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 8px;
}

.org-actions {
  flex: none;
}

@media (max-width: 767.98px) {
  .org-header {
    flex-direction: column;
    gap: 12px;
  }

  .org-identity {
    width: 100%;
    gap: 12px;
  }

  .org-avatar {
    width: 56px;
    height: 56px;
    border-radius: 10px;
  }

  .org-name {
    font-size: 18px;
    line-height: 26px;
  }

  .org-badges {
    gap: 6px;
    margin-top: 4px;
  }

  .org-actions {
    display: flex;
    width: 100%;
    gap: 8px;
  }

  .org-actions > :deep(*) {
    flex: 1;
  }
}

.org-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (min-width: 768px) {
  .org-stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
