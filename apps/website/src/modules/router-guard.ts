import type { UserModule } from '~/types'
import { until } from '@vueuse/core'
import { toast } from '~/components/ui/toast'
import { i18n } from '~/modules/i18n'
import { useAuthStore } from '~/stores/auth'
import { isPathVipGated, mayBeVipGated } from '~/utils/vipGate'

const VIP_QUERY_TIMEOUT = 3000

export const install: UserModule = ({ app, router }) => {
  router.beforeEach(async (to, _, next) => {
    const requiresAuth = to.meta.requiresAuth ?? true

    if (requiresAuth && !localStorage.getItem('token')) {
      next({ name: '/login/', replace: true })
      return
    }

    if (!requiresAuth) {
      next()
      return
    }

    const authStore = app.runWithContext(() => useAuthStore())
    const flag = to.meta.vip

    if (flag)
      await until(() => authStore.vip !== undefined).toBeTruthy({ timeout: VIP_QUERY_TIMEOUT })

    if (flag && authStore.vip === undefined) {
      toast.warning(i18n.global.t('tooltips.vip-load-failed'))
      next()
      return
    }

    if (mayBeVipGated(to.path, flag) && isPathVipGated(to.path, authStore.vip, flag)) {
      toast.warning(
        i18n.global.t(
          authStore.vip === undefined
            ? 'tooltips.vip-load-failed'
            : 'tooltips.vip-unsupported',
        ),
      )
      next({ path: '/home', replace: true })
      return
    }

    next()
  })
}
