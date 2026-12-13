import type { Preview } from '@storybook/vue3-vite'
import 'floating-vue/dist/style.css'
import '../src/style.css'
import 'virtual:uno.css'

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: 'todo',
    },
  },
}

export default preview
