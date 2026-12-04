// @vitest-environment jsdom
import type { VueWrapper } from '@vue/test-utils'
import type { Member } from '~/types/api'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useWeilaApi } from '~/composables/useWeilaApi'
import { i18n, loadLanguageAsync } from '~/modules/i18n'
import GroupMemberPage from './group-[group_id]-[group_name].vue'

const GROUP_ID = 80001546
const DELETE_URL = 'corp/group/delete-group-member'

function member(overrides: Partial<Member> & Pick<Member, 'user_id' | 'user_num' | 'name'>): Member {
  return {
    job_num: '',
    sex: 0,
    avatar: '',
    is_dept_admin: 0,
    dept_id: 0,
    phone: '',
    country_code: '86',
    state: 0,
    type: 2,
    tts: 1,
    loc_share: 1,
    track: 0,
    group_count: 1,
    created: 1794450163,
    grp_cnt: 1,
    grp_lmt: 500,
    product: '',
    imei: '',
    online_status: 0,
    ...overrides,
  }
}

const wangGang = member({ user_id: 1875433, user_num: '70001598', name: '王刚' })
const boGang = member({ user_id: 1875437, user_num: '70002373', name: '波刚' })

interface DeleteCall {
  url: string
  body: { group_id: number, user_id: number }
}

let deleteCalls: DeleteCall[]
let wrapper: VueWrapper | undefined

async function mountGroupPage() {
  deleteCalls = []
  const api = useWeilaApi()
  api.value.v2.fetch = vi.fn(async (url: string, options?: { body?: DeleteCall['body'] }) => {
    if (url.includes('get-group-member-list')) {
      return {
        count: 2,
        members: [wangGang, boGang],
      }
    }
    if (url.includes('get-group-all-member'))
      return [wangGang, boGang]
    if (url.includes(DELETE_URL)) {
      deleteCalls.push({ url, body: options?.body as DeleteCall['body'] })
      return {}
    }
    return []
  }) as never

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/contact/group-:group_id-:group_name', component: GroupMemberPage },
    ],
  })
  await router.push(`/contact/group-${GROUP_ID}-群聊1`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  const page = mount(GroupMemberPage, {
    attachTo: document.body,
    global: {
      plugins: [
        createPinia(),
        router,
        i18n,
        [
          VueQueryPlugin,
          { queryClient },
        ],
      ],
    },
  })
  wrapper = page

  await vi.waitFor(() => {
    expect(page.findAll('.data-table tbody tr')).toHaveLength(2)
  })

  return page
}

function rowOf(page: VueWrapper, name: string) {
  const row = page.findAll('.data-table tbody tr').find(candidate => candidate.text().includes(name))
  if (!row)
    throw new Error(`row ${name} not rendered`)
  return row
}

function deleteModal(): HTMLElement {
  const modal = [
    ...document.querySelectorAll<HTMLElement>('.ui-modal'),
  ]
    .find(candidate => candidate.textContent?.includes('删除'))
  if (!modal)
    throw new Error('delete modal not rendered')
  return modal
}

async function submitDelete() {
  const submit = [
    ...deleteModal().querySelectorAll('button'),
  ]
    .find(button => button.textContent?.trim() === '提交')
  if (!submit)
    throw new Error('submit button not rendered')
  submit.click()
  await flushPromises()
  await vi.waitFor(() => {
    expect(deleteCalls).toHaveLength(1)
  })
}

beforeAll(async () => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }),
  })
  if (!Element.prototype.getAnimations) {
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
  }
  await loadLanguageAsync('zh-CN')
})

describe('group member delete', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  it('deletes the member whose row delete button was clicked, without selecting a row first', async () => {
    const page = await mountGroupPage()

    await rowOf(page, '波刚').find('.ui-btn-intent-danger').trigger('click')
    await flushPromises()

    expect(deleteModal().textContent).toContain('70002373')

    await submitDelete()

    expect(deleteCalls).toEqual([
      {
        url: DELETE_URL,
        body: { group_id: GROUP_ID, user_id: 1875437 },
      },
    ])
  })

  it('deletes the clicked row after another row was selected, not the selected one', async () => {
    const page = await mountGroupPage()

    await rowOf(page, '王刚').find('td').trigger('click')
    await flushPromises()

    await rowOf(page, '波刚').find('.ui-btn-intent-danger').trigger('click')
    await flushPromises()

    expect(deleteModal().textContent).toContain('70002373')

    await submitDelete()

    expect(deleteCalls).toEqual([
      {
        url: DELETE_URL,
        body: { group_id: GROUP_ID, user_id: 1875437 },
      },
    ])
    expect(deleteCalls[0]?.body.user_id).not.toBe(wangGang.user_id)
  })
})
