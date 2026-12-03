<script setup lang="ts">
import type { Member } from '~/types/api'
import type { TableColumn, TableFilters } from '~/utils/tableModel'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { TrackType } from '~/api/contact'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { useAppStore } from '~/stores/app'

const props = withDefaults(defineProps<{
  members: Member[]
  count: number
  deptFilter?: boolean
  loading?: boolean
  error?: boolean
}>(), {
  deptFilter: false,
  loading: false,
  error: false,
})

const emit = defineEmits<{
  (e: 'filterChange', filters: TableFilters): void
  (e: 'retry'): void
}>()

const page = defineModel<number>('page', { required: true })

const { t } = useI18n()
const { themeColor } = useAppStore()
const qc = useQueryClient()

const { data: depts } = useWeilaFetch<{
  id: number
  name: string
  user_count: number
}[]>('corp/address/get-my-manage-all-dept')

const columns = computed<TableColumn<Member>[]>(() => [
  {
    key: 'state',
    title: t('member.state'),
  },
  {
    key: 'avatar',
    title: t('avatar'),
    width: 80,
  },
  {
    key: 'online_status',
    title: t('member.online-status'),
    width: 100,
  },
  {
    key: 'name',
    title: t('name'),
  },
  {
    key: 'user_num',
    title: t('weila-number'),
  },
  {
    key: 'member_types',
    title: t('type'),
    filter: {
      options: [
        {
          label: t('user-type.member'),
          value: 0,
        },
        {
          label: t('user-type.device'),
          value: 1,
        },
        {
          label: t('manager'),
          value: 2,
        },
        {
          label: t('user-type.owner'),
          value: 255,
        },
      ],
      predicate: (values, member) => member.type === values[0],
    },
  },
  {
    key: 'grp_cnt',
    title: t('group-count'),
    mobileHide: true,
  },
  {
    key: 'job_num',
    title: t('job-number'),
    mobileHide: true,
  },
  {
    key: 'dept_ids',
    title: t('dept.name'),
    filter: props.deptFilter
      ? {
          multiple: true,
          options: (depts.value ?? []).map(dept => ({ label: dept.name, value: dept.id })),
          predicate: (values, member) => values.includes(member.dept_id),
        }
      : undefined,
  },
  {
    key: 'created',
    title: t('created'),
    mobileHide: true,
  },
  {
    key: 'phone',
    title: t('phone'),
    mobileHide: true,
  },
  {
    key: 'track',
    title: t('track'),
    mobileHide: true,
  },
  {
    key: 'loc_share',
    title: t('loc_share'),
    mobileHide: true,
  },
  {
    key: 'actions',
    title: t('controls'),
    fixedRight: true,
  },
])

function typeLabel(type: number): string {
  const labels: Record<number, string> = {
    0: t('user-type.member'),
    1: t('user-type.device'),
    2: t('manager'),
    255: t('user-type.owner'),
  }

  return labels[type] ?? ''
}

function trackLabel(track: number): string {
  const labels: Record<number, string> = {
    [TrackType.Close]: t('track-type.close'),
    [TrackType.High]: t('track-type.high'),
    [TrackType.Medium]: t('track-type.medium'),
    [TrackType.Low]: t('track-type.low'),
    [TrackType.Fast]: t('track-type.fast'),
  }

  return labels[track] ?? ''
}

function deptName(deptId: number): string {
  return depts.value?.find(dept => dept.id === deptId)?.name ?? ''
}

const { mutateAsync: changeMemberState } = useWeilaMutation<{ state: 0 | 1 }, {
  user_id: number
  state: 0 | 1
}>('corp/address/change-member-state')

const stateOverrides = shallowRef<Record<number, 0 | 1>>({})

function switchValue(record: Member): 0 | 1 {
  return stateOverrides.value[record.user_id] ?? (record.state ? 1 : 0)
}

async function toggleMemberState(record: Member, value: string | number | boolean) {
  const userId = record.user_id
  const next = (Number(value)
    ? 1
    : 0) as 0 | 1

  stateOverrides.value = { ...stateOverrides.value, [userId]: next }

  try {
    const { state } = await changeMemberState({
      user_id: userId,
      state: next,
    })

    if (state === next) {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: ['corp/address/get-member-list'],
        }),
        qc.invalidateQueries({
          queryKey: ['corp/address/get-dept-member-list'],
        }),
      ])
    }

    const rest = { ...stateOverrides.value }
    delete rest[userId]
    stateOverrides.value = rest
  }
  catch {
    const rest = { ...stateOverrides.value }
    delete rest[userId]
    stateOverrides.value = rest
  }
}
</script>

<template>
  <DataTable
    v-model:page="page"
    :columns="columns"
    :data="members"
    :total="count"
    :loading="loading"
    :error="error"
    size="large"
    @filter-change="filters => emit('filterChange', filters)"
    @retry="emit('retry')"
  >
    <template #cell-state="{ record }">
      <UiSwitch
        :model-value="switchValue(record)"
        :disabled="record.type === 255"
        :checked-value="0"
        :unchecked-value="1"
        :checked-color="themeColor"
        unchecked-color="#ddd"
        :aria-label="switchValue(record) === 1 ? t('member-state.paused') : t('member-state.enabled')"
        @change="value => toggleMemberState(record, value)"
      />
    </template>

    <template #cell-avatar="{ record }">
      <UiAvatar :src="record.avatar">
        <i class="i-carbon-user" />
      </UiAvatar>
    </template>

    <template #cell-online_status="{ record }">
      <UiTag :color="record.online_status === 1 ? 'green' : 'gray'">
        {{ record.online_status === 1 ? t('online') : t('offline') }}
      </UiTag>
    </template>

    <template #cell-member_types="{ record }">
      <UiTag :color="record.is_dept_admin ? 'orange' : ''">
        {{ typeLabel(record.type) }}
      </UiTag>
    </template>

    <template #cell-grp_cnt="{ record }">
      <UiTag :color="record.grp_cnt >= record.grp_lmt ? 'magenta' : 'gray'">
        {{ record.grp_cnt }} / {{ record.grp_lmt }}
      </UiTag>
    </template>

    <template #cell-dept_ids="{ record }">
      {{ deptName(record.dept_id) }}
    </template>

    <template #cell-created="{ record }">
      {{ new Date(record.created * 1000).toLocaleDateString() }}
    </template>

    <template #cell-track="{ record }">
      <UiTag>{{ trackLabel(record.track) }}</UiTag>
    </template>

    <template #cell-loc_share="{ record }">
      <UiTag v-if="record.loc_share" color="green">
        {{ t('open') }}
      </UiTag>
      <UiTag v-else color="gray">
        {{ t('close') }}
      </UiTag>
    </template>

    <template #cell-actions="{ record }">
      <slot name="actions" :record="record" />
    </template>
  </DataTable>
</template>
