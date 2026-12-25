import type { BilingualText } from './daily-luck.ts'

export function pickBilingual(text: BilingualText, locale: string): string {
    return locale.toLowerCase().startsWith('zh') ? text['zh-CN'] : text['en-US']
}
