import { EMOJI_TOKENS } from '@vois/shared'

const emojiIdMap = Object.fromEntries(
  Object.entries(import.meta.glob('~/assets/emoji/**/*.png', { eager: true }))
    .map(([path, loadEmoji]) => [path.match(/([\w-]*)\.png$/)?.[1], loadEmoji]),
) as Record<string, { default: string }>

export const emojiMap = Object.fromEntries(
  EMOJI_TOKENS.map((token, idx) => [token, emojiIdMap[`face${idx + 1}`]]),
)
