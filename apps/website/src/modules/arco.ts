import type { UserModule } from '~/types'
import ArcoVue from '@arco-design/web-vue'

export const install: UserModule = ({ app }) => {
  app.use(ArcoVue, {})
}
