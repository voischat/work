<script setup lang="ts">
import type { Member } from '~/types/api'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSelfInfoStore } from '~/stores/selfInfo'

const props = defineProps<{
  record: Member
  startingUserId?: number
}>()

const emit = defineEmits<{
  edit: []
  send: []
  reset: []
  delete: []
}>()

const { t } = useI18n()
const selfInfoStore = useSelfInfoStore()

const isSelf = computed(() => selfInfoStore.isCurrentUser(props.record.user_id))
const canManage = computed(() => props.record.type !== 255)
</script>

<template>
  <TableActions>
    <UiButtonGroup>
      <UiButton @click="emit('edit')">
        {{ t('edit') }}
      </UiButton>

      <UiDropdown v-if="!isSelf || canManage" :hide-on-select="false">
        <template #trigger="{ props: triggerProps }">
          <UiButton v-bind="triggerProps">
            <template #icon>
              <i class="i-carbon-chevron-down" />
            </template>
          </UiButton>
        </template>
        <template #content>
          <div flex="~ col" p0>
            <UiDoption
              v-if="!isSelf"
              :disabled="startingUserId === record.user_id"
              @click="emit('send')"
            >
              {{ t('button.send-message') }}
            </UiDoption>
            <UiDoption v-if="canManage" @click="emit('reset')">
              {{ t('reset-password.button') }}
            </UiDoption>
            <UiDoption v-if="canManage" type="warning" @click="emit('delete')">
              {{ t('注销成员') }}
            </UiDoption>
          </div>
        </template>
      </UiDropdown>
    </UiButtonGroup>

    <template #mobile>
      <UiButton size="small" @click="emit('edit')">
        {{ t('edit') }}
      </UiButton>
      <UiButton
        v-if="!isSelf"
        size="small" :loading="startingUserId === record.user_id"
        @click="emit('send')"
      >
        {{ t('button.send-message') }}
      </UiButton>
      <UiButton v-if="canManage" size="small" @click="emit('reset')">
        {{ t('button.reset') }}
      </UiButton>
      <UiButton v-if="canManage" size="small" intent="danger" @click="emit('delete')">
        {{ t('button.delete') }}
      </UiButton>
    </template>
  </TableActions>
</template>
