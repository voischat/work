<script setup lang="ts">
import { UseImage } from '@vueuse/components'
import { useFileDialog } from '@vueuse/core'

import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import TheCropper from '~/components/TheCropper.vue'
import { uploadFile } from '~/utils/upload'

const emits = defineEmits<{
  uploading: [percent: number]
}>()
const src = defineModel<string>('src', { default: '' })
const { t } = useI18n()

const compressedFile = shallowRef<Blob | null>(null)
const isCropperModalVisible = shallowRef(false)

const isSupported = shallowRef(true)
const { files, open, onChange } = useFileDialog({
  accept: 'image/*',
  reset: true,
})

const file = computed(() => files.value?.[0])

onChange(() => {
  isCropperModalVisible.value = true
})

async function upload(): Promise<boolean> {
  if (!compressedFile.value)
    return true

  try {
    const url = await uploadFile(compressedFile.value, {
      onProgress: percent => emits('uploading', percent),
    })

    src.value = url
    return true
  }
  catch (error) {
    console.error('upload avatar failed', error)
    return false
  }
}

async function onSave(file: File) {
  isCropperModalVisible.value = false

  src.value = URL.createObjectURL(file)
  compressedFile.value = file
}

defineExpose({
  upload,
})
</script>

<template>
  <div v-if="isSupported" cursor-pointer @click="() => open()">
    <UseImage v-if="src" :src="src" alt="upload avatar" class="mb-2 h-20 w-20 rounded object-cover">
      <template #loading>
        <div class="h-20 w-20 animate-pulse rounded bg-[var(--ui-color-fill-3)]" />
      </template>
      <template #error>
        <div class="h-20 w-20 flex items-center justify-center rounded bg-[var(--ui-color-fill-4)]">
          <i i-carbon-image class="text-3xl text-[var(--ui-color-text-3)]" />
        </div>
      </template>
    </UseImage>
    <div v-else class="avatar-upload-add">
      <span class="avatar-upload-plus">+</span>
    </div>
  </div>
  <div v-else>
    <div class="mb-2 h-20 w-20 flex items-center justify-center rounded bg-[var(--ui-color-fill-4)]">
      <i i-carbon-warning class="text-3xl text-[var(--ui-color-text-3)]" />
    </div>
    <p class="text-sm text-[var(--ui-color-text-3)]">
      {{ t('not-supported') }}
    </p>
  </div>

  <UiModal v-model="isCropperModalVisible" :footer="false" :title=" t('crop.avatar') ">
    <!-- @vue-expect-error type error -->
    <TheCropper v-if="file" :file="file" @save="onSave" />
    <div v-else>
      {{ t('no-data') }}
    </div>
  </UiModal>
</template>

<style scoped>
.avatar-upload-add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  background: var(--ui-color-fill-2);
  border-radius: var(--ui-radius-sm);
}

.avatar-upload-plus {
  color: var(--ui-color-text-3);
  font-size: 34px;
  font-weight: 300;
  line-height: 1;
  transform: translateY(-1px);
}
</style>
