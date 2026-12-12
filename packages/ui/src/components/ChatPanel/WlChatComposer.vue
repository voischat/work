<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Dropdown } from 'floating-vue'

import WLEmojiPicker from '../Emoji/WlEmojiPicker.vue'
import WlPttButton from '../PttButton/WlPttButton.vue'
import { useWeilaUiI18n } from '../../i18n'

export interface WlChatComposerProps {
  modelValue?: string
  pttStatus?: 'idle' | 'recording' | 'processing'
  disabled?: boolean
}

const props = withDefaults(defineProps<WlChatComposerProps>(), {
  modelValue: '',
  pttStatus: 'idle',
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  send: []
  'emoji-select': [emoji: string]
  'image-selected': [event: Event]
  'file-selected': [event: Event]
  'video-selected': [event: Event]
  'trigger-map-picker': []
  'ptt-start': []
  'ptt-stop': []
}>()

const { t } = useWeilaUiI18n()

const imageInputRef = useTemplateRef<HTMLInputElement>('imageInput')
const fileInputRef = useTemplateRef<HTMLInputElement>('fileInput')
const videoInputRef = useTemplateRef<HTMLInputElement>('videoInput')

function pickMap(hide: () => void) {
  emit('trigger-map-picker')
  hide()
}

function pickImage(hide: () => void) {
  triggerImagePicker()
  hide()
}

function pickFile(hide: () => void) {
  triggerFilePicker()
  hide()
}

function pickVideo(hide: () => void) {
  triggerVideoPicker()
  hide()
}

function triggerImagePicker() {
  if (props.disabled) return
  imageInputRef.value?.click()
}

function triggerFilePicker() {
  if (props.disabled) return
  fileInputRef.value?.click()
}

function triggerVideoPicker() {
  if (props.disabled) return
  videoInputRef.value?.click()
}
</script>

<template>
  <div class="wl-chat-composer mt-4">
    <Dropdown class="media-dropdown wl-chat-composer__plus" :distance="8" placement="top-start">
      <button
        class="wl-chat-composer__plus-button border-0 bg-transparent rounded-lg hover:bg-(--wl-fill-2) disabled:opacity-50"
        type="button"
        :disabled="disabled"
      >
        <span class="icon-[carbon--add] text-xl"></span>
      </button>
      <template #popper="{ hide }">
        <div class="py-1 min-w-36">
          <button
            type="button"
            class="w-full px-4 py-2 border-0 bg-transparent text-left hover:bg-(--wl-fill-1) flex items-center gap-2"
            @click="pickImage(hide)"
          >
            <span class="icon-[carbon--image]"></span> {{ t('chat.sendImage') }}
          </button>
          <button
            type="button"
            class="w-full px-4 py-2 border-0 bg-transparent text-left hover:bg-(--wl-fill-1) flex items-center gap-2"
            @click="pickFile(hide)"
          >
            <span class="icon-[carbon--document]"></span> {{ t('chat.sendFile') }}
          </button>
          <button
            type="button"
            class="w-full px-4 py-2 border-0 bg-transparent text-left hover:bg-(--wl-fill-1) flex items-center gap-2"
            @click="pickVideo(hide)"
          >
            <span class="icon-[carbon--video]"></span> {{ t('chat.sendVideo') }}
          </button>
          <button
            type="button"
            class="w-full px-4 py-2 border-0 bg-transparent text-left hover:bg-(--wl-fill-1) flex items-center gap-2"
            @click="pickMap(hide)"
          >
            <span class="icon-[carbon--location]"></span> {{ t('chat.sendLocation') }}
          </button>
        </div>
      </template>
    </Dropdown>

    <WLEmojiPicker class="wl-chat-composer__emoji" @select="emit('emoji-select', $event)" />
    <div class="wl-chat-composer__field">
      <input
        :value="modelValue"
        type="text"
        :placeholder="t('chat.inputPlaceholder')"
        class="wl-chat-composer__input min-w-0 pl-3 pr-12 py-2 border border-(--wl-border-strong) rounded-lg focus:outline-none focus:ring-2 focus:ring-(--wl-accent)"
        :disabled="disabled"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @keyup.enter="emit('send')"
      />
      <WlPttButton
        class="wl-chat-composer__ptt"
        :status="pttStatus"
        size="md"
        :disabled="disabled"
        @start="emit('ptt-start')"
        @stop="emit('ptt-stop')"
      />
    </div>
    <button
      type="button"
      class="wl-chat-composer__send-button wl-chat-composer__send"
      :disabled="disabled"
      :aria-label="t('chat.send')"
      :title="t('chat.send')"
      @click="emit('send')"
    >
      <span class="wl-chat-composer__send-icon icon-[carbon--send-alt]" aria-hidden="true"></span>
      <span class="wl-chat-composer__send-text">{{ t('chat.send') }}</span>
    </button>
    <input
      ref="imageInput"
      type="file"
      accept="image/*"
      class="hidden"
      @change="emit('image-selected', $event)"
    />
    <input ref="fileInput" type="file" class="hidden" @change="emit('file-selected', $event)" />
    <input
      ref="videoInput"
      type="file"
      accept="video/*"
      class="hidden"
      @change="emit('video-selected', $event)"
    />
  </div>
</template>

<style>
.media-dropdown .v-popper__arrow-inner,
.media-dropdown .v-popper__arrow-outer {
  display: none;
}
</style>

<style scoped>
.wl-chat-composer {
  display: grid;
  grid-template-areas: 'plus emoji input send';
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  gap: 0.5rem;
  align-items: center;
}

.wl-chat-composer__plus {
  grid-area: plus;
}

.wl-chat-composer__emoji {
  grid-area: emoji;
}

.wl-chat-composer__field {
  position: relative;
  display: flex;
  grid-area: input;
  align-items: center;
  min-width: 0;
}

.wl-chat-composer__input {
  width: 100%;
}

.wl-chat-composer__send {
  grid-area: send;
}

.wl-chat-composer__ptt {
  grid-area: ptt;
}

.wl-chat-composer__plus-button,
.wl-chat-composer :deep(.emoji-trigger) {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
}

.wl-chat-composer__plus-button .icon-[carbon--add],
.wl-chat-composer :deep(.emoji-trigger .icon-[carbon--face-neutral]) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  font-size: 18px;
  line-height: 1;
}

.wl-chat-composer__send-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  line-height: 1;
}

.wl-chat-composer :deep(.wl-chat-composer__ptt) {
  position: absolute;
  top: 2px;
  right: 4px;
  width: 36px;
  height: 36px;
  background: transparent;
}

.wl-chat-composer :deep(.wl-chat-composer__ptt .wl-ptt-button__icon) {
  width: 20px;
  height: 20px;
  font-size: 20px;
}

.wl-chat-composer__input {
  height: 40px;
}

.wl-chat-composer__send-button {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  height: 40px;
  padding: 0.5rem 1rem;
  border: 0;
  border-radius: 0.5rem;
  background-color: var(--wl-accent);
  color: var(--wl-on-accent);
  cursor: pointer;
  font: inherit;
  line-height: 1.5;
  white-space: nowrap;
}

.wl-chat-composer__send-button:hover:not(:disabled) {
  background-color: var(--wl-accent-hover);
}

.wl-chat-composer__send-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.wl-chat-composer__send-button:focus {
  outline: none;
}

.wl-chat-composer__send-icon {
  display: none;
}

@media (max-width: 767.98px) {
  .wl-chat-composer {
    gap: 0.25rem;
  }

  .wl-chat-composer__send-button {
    width: 40px;
    padding: 0;
  }

  .wl-chat-composer__send-text {
    display: none;
  }

  .wl-chat-composer__send-icon {
    display: inline-flex;
  }
}
</style>
