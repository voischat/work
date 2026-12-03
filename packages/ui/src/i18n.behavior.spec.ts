import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import WlStatusIndicator from './components/WlStatusIndicator.vue'
import { createWeilaUi, provideWeilaUiI18n, useWeilaUiI18n } from './i18n'
import { formatMsgTime, formatTimeAgo } from './utils/time'

const TIME_BUCKETS = ['刚刚', '分钟前', '小时前', '天前']

function timeBucketRank(label: string) {
  return TIME_BUCKETS.findIndex((bucket) => label.includes(bucket))
}

function dateDetailRank(label: string) {
  if (label.startsWith('昨天')) return 1
  if (/^\d{4}-\d{2}-\d{2}/.test(label)) return 3
  if (/^\d{2}-\d{2}/.test(label)) return 2
  return 0
}

describe('weila ui i18n', () => {
  it('renders zh-CN by default without installing the plugin', () => {
    const wrapper = mount(WlStatusIndicator, {
      props: { status: 'connected' },
    })

    expect(wrapper.text()).toContain('已连接')
  })

  it('renders configured English messages through the plugin', () => {
    const wrapper = mount(WlStatusIndicator, {
      props: { status: 'connected' },
      global: {
        plugins: [createWeilaUi({ locale: 'en' })],
      },
    })

    expect(wrapper.text()).toContain('Connected')
  })

  it('allows custom messages to override built-in messages', () => {
    const wrapper = mount(WlStatusIndicator, {
      props: { status: 'connected' },
      global: {
        plugins: [
          createWeilaUi({
            locale: 'en',
            messages: {
              en: {
                status: {
                  connected: 'Online',
                },
              },
            },
          }),
        ],
      },
    })

    expect(wrapper.text()).toContain('Online')
  })

  it('falls back to zh-CN when a configured locale misses a key', () => {
    const wrapper = mount(WlStatusIndicator, {
      props: { status: 'idle' },
      global: {
        plugins: [
          createWeilaUi({
            locale: 'custom',
            messages: {
              custom: {
                status: {
                  connected: 'Custom connected',
                },
              },
            },
          }),
        ],
      },
    })

    expect(wrapper.text()).toContain('未连接')
  })

  it('supports local provider overrides', () => {
    const LocalProvider = defineComponent({
      components: { WlStatusIndicator },
      setup() {
        provideWeilaUiI18n({
          locale: 'en',
          messages: {
            en: {
              status: {
                error: 'Offline',
              },
            },
          },
        })
      },
      template: '<WlStatusIndicator status="error" />',
    })

    const wrapper = mount(LocalProvider)

    expect(wrapper.text()).toContain('Offline')
  })

  it('formats relative and message times with the shipped messages', () => {
    const nowSeconds = Math.floor(Date.now() / 1000)
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(9, 5, 0, 0)

    expect(formatTimeAgo(nowSeconds - 30)).toBe('刚刚')
    expect(formatTimeAgo(nowSeconds - 5 * 60)).toBe('5分钟前')
    expect(formatTimeAgo(nowSeconds - 2 * 60 * 60)).toBe('2小时前')
    expect(formatMsgTime(Math.floor(yesterday.getTime() / 1000))).toBe('昨天 09:05')
  })

  it('interpolates params from useWeilaUiI18n', () => {
    const Consumer = defineComponent({
      setup() {
        const { t } = useWeilaUiI18n()
        return { text: t('time.minutesAgo', { minutes: 3 }) }
      },
      template: '<span>{{ text }}</span>',
    })

    const wrapper = mount(Consumer, {
      global: {
        plugins: [createWeilaUi({ locale: 'en' })],
      },
    })

    expect(wrapper.text()).toBe('3m ago')
  })
})

describe('relative time buckets', () => {
  const NOW = new Date(2026, 5, 15, 12, 0, 0)
  const NOW_SECONDS = Math.floor(NOW.getTime() / 1000)

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['just now', 0, '刚刚'],
    ['just now before a minute', 59, '刚刚'],
    ['one minute', 60, '1分钟前'],
    ['the last minute of the minutes bucket', 59 * 60 + 59, '59分钟前'],
    ['one hour', 60 * 60, '1小时前'],
    ['the last hour of the hours bucket', 23 * 60 * 60 + 59 * 60 + 59, '23小时前'],
    ['one day', 24 * 60 * 60, '1天前'],
    ['the last day of the days bucket', 6 * 24 * 60 * 60, '6天前'],
  ])('labels %s with the shipped message', (_bucket, secondsAgo, expected) => {
    expect(formatTimeAgo(NOW_SECONDS - secondsAgo)).toBe(expected)
  })

  it('moves to a coarser bucket as the age grows', () => {
    const ages = [0, 59, 60, 120, 3599, 3600, 7200, 86399, 86400, 2 * 86400, 6 * 86400]
    const ranks = ages.map((secondsAgo) => timeBucketRank(formatTimeAgo(NOW_SECONDS - secondsAgo)))

    expect(ranks[0]).toBe(0)
    expect(ranks.at(-1)).toBe(3)
    for (let index = 1; index < ranks.length; index++) {
      expect(ranks[index]).toBeGreaterThanOrEqual(ranks[index - 1])
    }
  })
})

describe('message time buckets', () => {
  const NOW = new Date(2026, 5, 15, 12, 0, 0)

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['today', new Date(2026, 5, 15, 9, 5), '09:05'],
    ['the first minute of today', new Date(2026, 5, 15, 0, 0), '00:00'],
    ['the last minute of yesterday', new Date(2026, 5, 14, 23, 59), '昨天 23:59'],
    ['the first minute of two days ago', new Date(2026, 5, 13, 0, 0), '06-13 00:00'],
    ['another day this year', new Date(2026, 1, 3, 8, 7), '02-03 08:07'],
    ['the same day last year', new Date(2025, 5, 15, 9, 5), '2025-06-15 09:05'],
  ])('formats %s with the shipped message', (_bucket, date, expected) => {
    expect(formatMsgTime(Math.floor(date.getTime() / 1000))).toBe(expected)
  })

  it('adds date detail monotonically as the day recedes', () => {
    const dates = [
      new Date(2026, 5, 15, 9, 5),
      new Date(2026, 5, 14, 9, 5),
      new Date(2026, 5, 13, 9, 5),
      new Date(2025, 5, 15, 9, 5),
    ]
    const ranks = dates.map((date) =>
      dateDetailRank(formatMsgTime(Math.floor(date.getTime() / 1000))),
    )

    expect(ranks).toEqual([0, 1, 2, 3])
  })
})
