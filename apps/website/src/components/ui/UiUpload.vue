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
  <div class="ui-upload" :class="[`ui-upload-${listType}`]">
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

<style>
.ui-upload {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-start;
}

.ui-upload-file {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  overflow: hidden;
  background: var(--ui-color-fill-2);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-sm);
}

.ui-upload-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  cursor: zoom-in;
}

.ui-upload-name {
  padding: 0 8px;
  overflow: hidden;
  color: var(--ui-color-text-2);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-upload-remove {
  position: absolute;
  top: 2px;
  right: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  color: #fff;
  font-size: 10px;
  background: rgb(0 0 0 / 45%);
  border: 0;
  border-radius: var(--ui-radius-circle);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.ui-upload-file:hover .ui-upload-remove {
  opacity: 1;
}

.ui-upload-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  color: var(--ui-color-text-3);
  font-family: inherit;
  font-size: 12px;
  background: var(--ui-color-fill-2);
  border: 1px dashed var(--ui-color-border-3);
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-upload-add:hover {
  color: var(--ui-color-primary);
  border-color: var(--ui-color-primary);
}

.ui-upload-picker {
  display: contents;
}

.ui-upload-input {
  display: none;
}

.ui-upload-text .ui-upload-file {
  width: auto;
  height: 32px;
}
</style>
