<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
import { useToggleLocales } from '~/composables/useToggleLocales'
import { isDev } from '~/shared'

const { t } = useI18n()
const { toggle: toggleLocales } = useToggleLocales()
</script>

<template>
  <footer flex="~ col center" p4 gap2 text-center>
    <p v-if="isDev">
      <UiTooltip :content="t('settings.language')">
        <template #trigger="{ props: triggerProps }">
          <UiButton v-bind="triggerProps" class="nav-btn" variant="outline" shape="circle" @click="toggleLocales">
            <template #icon>
              <i class="i-carbon-translate" />
            </template>
          </UiButton>
        </template>
      </UiTooltip>
    </p>
    <p>
      <span m0 border-0 p0 text-center text-12px class="ff">Copyright © 2025-2026 Voistech All Rights Reserved.&nbsp;</span>
      <span m0 border-0 p0 text-center text-12px class="ff">
        <a href="http://beian.miit.gov.cn">粤ICP备05000494号</a>
      </span>
    </p>
    <a href="https://szcert.ebs.org.cn/f304db7f-36b3-427e-88fe-9ae1ab58a192">
      <img size-8 src="https://szcert.ebs.org.cn/Images/govIcon.gif" title="深圳市市场监督管理局企业主体身份公示" alt="深圳市市场监督管理局企业主体身份公示">
    </a>
  </footer>
</template>

<style scoped>
.ff {
  font-family:
    Microsoft YaHei,
    微软雅黑,
    Arial,
    Helvetica Neue,
    Helvetica,
    Arial,
    sans-serif;
}
</style>
