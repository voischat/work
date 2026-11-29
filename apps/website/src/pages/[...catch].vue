<script lang="ts" setup>
import { useRouter } from 'vue-router'

definePage({
  meta: {
    layout: 'page',
    requiresAuth: false,
  },
})

const router = useRouter()
function back() {
  router.back()
}
</script>

<template>
  <div class="content">
    <a-result class="result" status="404" subtitle="not found" />
    <div class="operation-row">
      <UiButton key="back" variant="primary" @click="back">
        {{ $t('back') }}
      </UiButton>
    </div>
  </div>
</template>

<style scoped lang="less">
  .content {
  position: absolute;
  top: 50%;
  left: 50%;
  margin-left: -95px;
  margin-top: -121px;
  text-align: center;
}
</style>
