import type { Meta, StoryObj } from '@storybook/vue3'
import WlPttButton from '../components/PttButton/WlPttButton.vue'

const meta: Meta<typeof WlPttButton> = {
  title: 'Components/WlPttButton',
  component: WlPttButton,
  tags: ['autodocs'],
  decorators: [
    () => ({
      template:
        '<div class="p-6 bg-(--wl-well) flex items-center justify-center min-h-[120px] gap-8"><story /></div>',
    }),
  ],
  argTypes: {
    status: {
      control: 'select',
      options: ['idle', 'recording', 'processing'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
    disabled: { control: 'boolean' },
  },
}

export default meta
type Story = StoryObj<typeof WlPttButton>

export const Idle: Story = {
  args: {
    status: 'idle',
    size: 'md',
    disabled: false,
  },
}

export const Recording: Story = {
  args: {
    status: 'recording',
    size: 'md',
    disabled: false,
  },
}

export const Processing: Story = {
  args: {
    status: 'processing',
    size: 'md',
    disabled: false,
  },
}

export const Disabled: Story = {
  args: {
    status: 'idle',
    size: 'md',
    disabled: true,
  },
}

export const SmallSize: Story = {
  args: {
    status: 'idle',
    size: 'sm',
    disabled: false,
  },
}

export const LargeSize: Story = {
  args: {
    status: 'idle',
    size: 'lg',
    disabled: false,
  },
}

export const AllStates: Story = {
  render: () => ({
    components: { WlPttButton },
    template: `
      <div class="flex flex-col gap-6">
        <div class="flex items-center gap-4">
          <span class="text-sm text-(--wl-control-icon) w-20">Idle</span>
          <WlPttButton status="idle" />
        </div>
        <div class="flex items-center gap-4">
          <span class="text-sm text-(--wl-control-icon) w-20">Recording</span>
          <WlPttButton status="recording" />
        </div>
        <div class="flex items-center gap-4">
          <span class="text-sm text-(--wl-control-icon) w-20">Processing</span>
          <WlPttButton status="processing" />
        </div>
        <div class="flex items-center gap-4">
          <span class="text-sm text-(--wl-control-icon) w-20">Disabled</span>
          <WlPttButton status="idle" disabled />
        </div>
      </div>
    `,
  }),
}

export const AllSizes: Story = {
  render: () => ({
    components: { WlPttButton },
    template: `
      <div class="flex items-end gap-6">
        <div class="flex flex-col items-center gap-2">
          <WlPttButton size="sm" />
          <span class="text-xs text-(--wl-control-icon)">sm (32px)</span>
        </div>
        <div class="flex flex-col items-center gap-2">
          <WlPttButton size="md" />
          <span class="text-xs text-(--wl-control-icon)">md (48px)</span>
        </div>
        <div class="flex flex-col items-center gap-2">
          <WlPttButton size="lg" />
          <span class="text-xs text-(--wl-control-icon)">lg (64px)</span>
        </div>
      </div>
    `,
  }),
}
