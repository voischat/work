<script setup lang="ts">
import type { Member } from '~/types/api'
import { useI18n } from 'vue-i18n'

interface Props {
  member: Member
  selected?: boolean
  disabled?: boolean
  memberTitle?: (member: Member) => string
  showActions?: boolean
  showCheckbox?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  selected: false,
  disabled: false,
  memberTitle: (member: Member) => member.name,
  showActions: false,
  showCheckbox: false,
})

const emit = defineEmits<{
  select: [member: Member]
}>()

const { t } = useI18n()

function handleClick() {
  if (props.disabled)
    return
  emit('select', props.member)
}

function formatMemberMeta(member: Member) {
  return member.user_num || String(member.user_id)
}

function isMemberOnline(member: Member) {
  return (member.online_status ?? member.online) === 1
}

function getMemberTypeLabel(member: Member) {
  if (member.is_dept_admin)
    return t('dept-manager')

  if (member.type === 1)
    return t('device')

  return ''
}
</script>

<template>
  <button
    type="button"
    class="org-tree-member-item"
    :disabled="disabled"
    :class="{
      'org-tree-member-item--selected': selected,
      'org-tree-member-item--disabled': disabled,
      'org-tree-member-item--checkable': showCheckbox,
    }"
    :aria-pressed="showCheckbox ? selected : undefined"
    @click="handleClick"
  >
    <span
      v-if="showCheckbox"
      class="org-tree-member-item__check"
      :class="{ 'is-on': selected }"
      aria-hidden="true"
    >
      <i v-if="selected" class="i-carbon-checkmark" />
    </span>
    <a-avatar :image-url="member.avatar?.replace(/^https?:/, '')" :size="32">
      <i class="i-carbon-user" />
    </a-avatar>
    <span class="min-w-0 flex-1">
      <span class="org-tree-member-item__title">
        <span truncate>{{ props.memberTitle(member) }}</span>
        <a-tag :color="isMemberOnline(member) ? 'green' : 'gray'" size="small">
          {{ isMemberOnline(member) ? t('online') : t('offline') }}
        </a-tag>
        <a-tag v-if="getMemberTypeLabel(member)" color="blue" size="small">
          {{ getMemberTypeLabel(member) }}
        </a-tag>
      </span>
      <span class="org-tree-member-item__meta">
        {{ t('weila-number-with-value', { num: formatMemberMeta(member) }) }}
      </span>
    </span>
    <span class="org-tree-member-item__actions" @click.stop>
      <slot name="actions" :member="member" />
    </span>
  </button>
</template>

<style scoped>
.org-tree-member-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  padding: 9px 12px 9px 34px;
}

.org-tree-member-item--checkable {
  padding-left: 12px;
}

.org-tree-member-item__check {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 16px;
  height: 16px;
  border: 1px solid var(--ui-color-border-2);
  border-radius: 2px;
  color: #fff;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.org-tree-member-item__check.is-on {
  border-color: var(--ui-color-primary);
  background: var(--ui-color-primary);
}

.org-tree-member-item:hover {
  background: var(--ui-color-fill-2);
}

.org-tree-member-item--selected {
  background: rgba(var(--ui-color-primary-rgb), 0.12);
  color: var(--ui-color-primary);
}

.org-tree-member-item--selected:hover {
  background: rgba(var(--ui-color-primary-rgb), 0.12);
}

.org-tree-member-item--disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.org-tree-member-item--disabled:hover {
  background: transparent;
}

.org-tree-member-item__title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--ui-color-text-1);
}

.org-tree-member-item__meta {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ui-color-text-3);
}

.org-tree-member-item__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
  margin-left: auto;
  opacity: v-bind('showActions ? 1 : 0');
  transition: opacity 0.2s ease;
}

.org-tree-member-item:hover .org-tree-member-item__actions,
.org-tree-member-item--selected .org-tree-member-item__actions {
  opacity: 1;
}
</style>
