import type { UserModule } from '~/types'
import { until } from '@vueuse/core'
import { toast } from '~/components/ui/toast'
import { i18n } from '~/modules/i18n'
import { useAuthStore } from '~/stores/auth'
import { isPathVipGated } from '~/utils/vipGate'

const VIP_QUERY_TIMEOUT = 8000

export const install: UserModule = ({ app, router }) => {
  router.beforeEach(async (to, _, next) => {
    const requiresAuth = to.meta.requiresAuth ?? true

    if (requiresAuth && !localStorage.getItem('token')) {
      next({ name: '/login/', replace: true })
    }
    else if (!requiresAuth || to.path === '/contact/org') {
      next()
    }
    else {
      const authStore = app.runWithContext(() => useAuthStore())
      await until(() => authStore.vip !== undefined).toBeTruthy({ timeout: VIP_QUERY_TIMEOUT })
      if (isPathVipGated(to.path, authStore.vip, to.meta.vip)) {
        toast.warning(
          i18n.global.t(
            authStore.vip === undefined
              ? 'tooltips.vip-load-failed'
              : 'tooltips.vip-unsupported',
          ),
        )
        next({ path: '/contact/org', replace: true })
        return
      }
      next()
    }
  })
}
