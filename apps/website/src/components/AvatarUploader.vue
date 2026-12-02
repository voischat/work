<script setup lang="ts">
import { UseImage } from '@vueuse/components'
import { useFileDialog } from '@vueuse/core'

import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import TheCropper from '~/components/TheCropper.vue'
import { useWeilaApi } from '~/composables/useWeilaApi'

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

const weilaApi = useWeilaApi()

async function upload(): Promise<boolean> {
  if (!compressedFile.value)
    return true

  const formData = new FormData()
  formData.append('file', compressedFile.value)

  try {
    const url = await weilaApi.value.v2.request.post<string>('common/upload-file', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent: any) => {
        if (progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          emits('uploading', percent)
        }
      },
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
        <div class="h-20 w-20 animate-pulse rounded bg-gray-200" />
      </template>
      <template #error>
        <div class="h-20 w-20 flex items-center justify-center rounded bg-gray-300">
          <i i-carbon-image class="text-3xl text-gray-500" />
        </div>
      </template>
    </UseImage>
    <div v-else class="avatar-upload-add">
      <span class="avatar-upload-plus">+</span>
    </div>
  </div>
  <div v-else>
    <div class="mb-2 h-20 w-20 flex items-center justify-center rounded bg-gray-300">
      <i i-carbon-warning class="text-3xl text-gray-500" />
    </div>
    <p class="text-sm text-gray-500">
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
  background: rgb(0 0 0 / 5%);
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
