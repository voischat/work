<script setup lang="ts">
import { Toolbar, ToolbarButton, ToolbarSeparator } from '@ui-sdk/vue/toolbar'
import { computedAsync } from '@vueuse/core'
import imageCompression from 'browser-image-compression'
import Cropper from 'cropperjs'
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { readImageFile } from '~/utils/file'

const props = defineProps<{
  file: Blob | File
}>()

const emits = defineEmits<{
  save: [file: Blob]
}>()

const { t } = useI18n()

const imgRef = useTemplateRef<HTMLImageElement>('imgRef')
const cropper = shallowRef<Cropper | undefined>(undefined)
const state = shallowRef<'init' | 'idle' | 'cropping' | 'error'>('init')
const isLoading = computed(() => state.value === 'cropping')
const fileName = computed(() =>
  props.file instanceof File
    ? props.file.name
    : '',
)

const src = computedAsync<string>(async () => {
  return props.file
    ? await readImageFile(props.file)
    : ''
})

const aspectRatio = 1

function onImageLoad() {
  nextTick(() => {
    cropper.value = new Cropper(imgRef.value!, {
      aspectRatio,
    })

    state.value = 'idle'
  })
}

function save() {
  if (!cropper.value) {
    toast.error('cropper not ready')
    return
  }

  state.value = 'cropping'

  cropper.value?.getCroppedCanvas({
    maxWidth: 320,
    maxHeight: 320,
  }).toBlob(async (blob) => {
    if (!blob) {
      toast.error('no data')
      return
    }

    imageCompression(blob as File, {
      maxSizeMB: 1,
      maxWidthOrHeight: 320,
      useWebWorker: true,
      initialQuality: 0.6,
    })
      .then((compressedFile) => {
        state.value = 'idle'
        emits('save', compressedFile)
      })
      .catch((error) => {
        state.value = 'error'
        console.error(error)

        toast.error(error)
      })
  })
}
</script>

<template>
  <div relative h800px w-full>
    <img ref="imgRef" :src="src" block h-full w-full object-contain @load="onImageLoad">
    <Toolbar
      class="absolute bottom-4 left-1/2 -translate-x-1/2 max-w-[610px] w-fit flex rounded-md p-[10px] shadow-[0_2px_10px] bg-base"
      aria-label="Image actions"
    >
      <span class="my-auto ml-0.5 mr-[10px] inline-flex h-[25px] items-center truncate rounded px-[5px] text-[13px] leading-none text-primary">
        {{ fileName }}
      </span>
      <ToolbarSeparator class="mx-[10px] w-[1px] bg-[var(--ui-color-border-2)]" />
      <ToolbarButton>
        <template #render="{ props: toolbarProps }">
          <UiButton v-bind="toolbarProps" class="ml-auto" variant="primary" rounded :loading="isLoading" @click="save">
            {{ t('button.save') }}
          </UiButton>
        </template>
      </ToolbarButton>
    </Toolbar>
  </div>
</template>
