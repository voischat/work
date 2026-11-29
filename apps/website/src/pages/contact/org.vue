<script setup lang="ts">
import type { VipInfo } from '~/stores/auth'
import type { Corp } from '~/types'
import { watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useSelfInfoStore } from '~/stores/selfInfo'
import EditCorpModal from './components/EditCorpModal.vue'

definePage({
  alias: ['/'],
})

const router = useRouter()

const { data: corp, isSuccess } = useWeilaFetch<Corp>('corp/org/get-my-org')

const { data: vip } = useWeilaFetch<VipInfo>('corp/org/get-vip-membership')

watchEffect(() => {
  if (isSuccess.value && !corp.value)
    router.push('/create-org')
})

const selfInfoStore = useSelfInfoStore()
</script>

<template>
  <div p4>
    <UiEmpty v-if="!corp" />
    <div v-else w-full overflow-hidden rounded-lg duration-300 bg-base>
      <div class="border p-6 max-md:p-4">
        <header class="flex justify-between max-md:flex-col max-md:gap-3">
          <div flex>
            <UiImage
              height="70"
              width="70"
              :src="corp.avatar"
              class="mr-4 rounded object-cover size-20 max-md:mr-3 max-md:size-14"
            />

            <div space-y-4>
              <h1 dark:text-white flex gap-2>
                <div>
                  <div text-2xl font-semibold text-gray-800 flex="~ items-center" gap2>
                    <span> {{ corp.name || 'Organization' }} </span>
                  </div>
                </div>
              </h1>
              <div space-x-2>
                <CertificationTag v-if="selfInfoStore.isOwner" show-full-status />
                <UiTag>
                  {{ vip?.name }} <span v-if="vip?.level">({{ new Date(corp.vip_expired * 1000).toLocaleDateString() }})</span>
                </UiTag>
              </div>
            </div>
          </div>

          <UiSpace v-if="selfInfoStore.isOwner" class="max-md:w-full">
            <EditCorpModal />
            <UiButton variant="primary" @click="$router.push('/contact/legal')">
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
</template>

<style scoped>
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
