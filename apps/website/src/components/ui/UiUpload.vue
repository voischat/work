<script setup lang="ts">
import { FileInput, FileInputTrigger } from '@ui-sdk/vue/file-input'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiImagePreview from './UiImagePreview.vue'

interface UploadFile {
  uid: string
  url?: string
}

interface CustomRequestOptions {
  file: File
  onSuccess?: (body?: unknown) => void
  onError?: (error?: unknown) => void
  onProgress?: (event: unknown) => void
}

const props = withDefaults(defineProps<{
  multiple?: boolean
  limit?: number
  fileList?: UploadFile[]
  defaultFileList?: UploadFile[]
  listType?: 'picture-card' | 'text'
  imagePreview?: boolean
  customRequest?: (options: CustomRequestOptions) => unknown
}>(), {
  multiple: false,
  limit: undefined,
  fileList: undefined,
  defaultFileList: () => [],
  listType: 'text',
  imagePreview: false,
  customRequest: undefined,
})

const emit = defineEmits<{
  remove: [file: UploadFile]
}>()

const pending = shallowRef<File[]>([])
const previewVisible = shallowRef(false)
const previewSrc = shallowRef('')
const { locale } = useI18n()

const uploadLabel = computed(() => locale.value.startsWith('zh')
  ? '上传'
  : 'Upload')

const listTypeClass = computed(() => ({
  'picture-card': 'ui-upload-picture-card',
  'text': 'ui-upload-text',
} as Record<string, string>)[props.listType] ?? 'ui-upload-text')

const files = computed(() => props.fileList ?? props.defaultFileList)
const canAdd = computed(() => files.value.length < (props.limit ?? Number.POSITIVE_INFINITY))

function onFiles(selected: File[]) {
  const capacity = props.limit == null
    ? selected.length
    : Math.max(0, props.limit - files.value.length)
  for (const file of selected.slice(0, capacity)) {
    props.customRequest?.({
      file,
      onSuccess: () => {},
      onError: () => {},
      onProgress: () => {},
    })
  }
  pending.value = []
}

function preview(file: UploadFile) {
  if (!props.imagePreview || !file.url)
    return
  previewSrc.value = file.url
  previewVisible.value = true
}
</script>

<template>
  <div class="ui-upload" :class="listTypeClass">
    <div v-for="file in files" :key="file.uid" class="ui-upload-file">
      <img v-if="listType === 'picture-card' && file.url" class="ui-upload-image" :src="file.url" alt="" @click="preview(file)">
      <span v-else class="ui-upload-name">{{ file.url }}</span>
      <button type="button" class="ui-upload-remove" @click.stop="emit('remove', file)">
        <i class="i-carbon-close" />
      </button>
    </div>
    <FileInput
      v-if="canAdd"
      :value="pending"
      :multiple="multiple"
      :max-files="limit == null ? undefined : Math.max(1, limit - files.length)"
      accept="image/*"
      class="ui-upload-picker"
      @value-change="onFiles"
    >
      <FileInputTrigger class="ui-upload-add">
        <i class="i-carbon-add" />
        <span v-if="listType !== 'picture-card'">{{ uploadLabel }}</span>
      </FileInputTrigger>
    </FileInput>
    <UiImagePreview v-model="previewVisible" :src="previewSrc" />
  </div>
</template>
