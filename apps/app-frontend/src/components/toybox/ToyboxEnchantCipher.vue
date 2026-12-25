<script setup lang="ts">
import { CheckIcon, CopyIcon, RefreshCwIcon, SparklesIcon } from '@modrinth/assets'
import { Button, Card, defineMessages, useVIntl } from '@modrinth/ui'
import { computed, onUnmounted, ref } from 'vue'

import { decodeFromSga, encodeToSga } from '@/toybox/enchant-cipher'
import { pickBilingual } from '@/toybox/locale'

const { formatMessage, locale } = useVIntl()

const messages = defineMessages({
    title: { id: 'app.toybox.cipher.title', defaultMessage: 'Enchanting table cipher' },
    subtitle: {
        id: 'app.toybox.cipher.subtitle',
        defaultMessage: 'Convert text to and from Standard Galactic Alphabet runes.',
    },
    modeEncode: { id: 'app.toybox.cipher.mode-encode', defaultMessage: 'Encrypt' },
    modeDecode: { id: 'app.toybox.cipher.mode-decode', defaultMessage: 'Decrypt' },
    swap: { id: 'app.toybox.cipher.swap', defaultMessage: 'Swap' },
    inputPlaceholderEncode: {
        id: 'app.toybox.cipher.placeholder-encode',
        defaultMessage: 'Type secret message (English or Chinese)…',
    },
    inputPlaceholderDecode: {
        id: 'app.toybox.cipher.placeholder-decode',
        defaultMessage: 'Paste enchanting runes to decode…',
    },
    outputEmpty: {
        id: 'app.toybox.cipher.output-empty',
        defaultMessage: 'Runes will appear here…',
    },
    copy: { id: 'app.toybox.cipher.copy', defaultMessage: 'Copy result' },
    copied: { id: 'app.toybox.cipher.copied', defaultMessage: 'Copied!' },
})

const SAMPLE_PHRASES = [
    { 'zh-CN': '今晚下矿挖钻石', 'en-US': 'mine diamonds tonight' },
    { 'zh-CN': '小心身后苦力怕', 'en-US': 'watch out for creepers' },
    { 'zh-CN': 'Axolotl 永远的神', 'en-US': 'hello axolotl launcher' },
]

const mode = ref<'encode' | 'decode'>('encode')
const inputText = ref('')
const copied = ref(false)
let copiedTimer: ReturnType<typeof window.setTimeout> | undefined

const outputText = computed(() => {
    if (!inputText.value) return ''
    return mode.value === 'encode' ? encodeToSga(inputText.value) : decodeFromSga(inputText.value)
})

function toggleAndSwap() {
    const previousOutput = outputText.value
    mode.value = mode.value === 'encode' ? 'decode' : 'encode'
    if (previousOutput) {
        inputText.value = previousOutput
    }
}

function applySample(index: number) {
    mode.value = 'encode'
    inputText.value = pickBilingual(SAMPLE_PHRASES[index], locale.value)
}

async function copyOutput() {
    if (!outputText.value) return
    try {
        await navigator.clipboard.writeText(outputText.value)
        copied.value = true
        if (copiedTimer) window.clearTimeout(copiedTimer)
        copiedTimer = window.setTimeout(() => {
            copied.value = false
        }, 1800)
    } catch {
        // Clipboard unavailable in test/restricted context.
    }
}

onUnmounted(() => {
    if (copiedTimer) window.clearTimeout(copiedTimer)
})
</script>

<template>
    <Card class="!m-0 flex flex-col justify-between gap-4 !p-5">
        <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5">
                <div
                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-highlight text-brand"
                >
                    <SparklesIcon class="size-5" aria-hidden="true" />
                </div>
                <div>
                    <h2 class="m-0 text-lg font-bold text-[var(--color-text-primary)]">
                        {{ formatMessage(messages.title) }}
                    </h2>
                    <p class="m-0 text-xs text-[var(--color-text-tertiary)]">
                        {{ formatMessage(messages.subtitle) }}
                    </p>
                </div>
            </div>
            <div class="flex items-center gap-1">
                <Button
                    :type="mode === 'encode' ? 'colored' : 'base'"
                    :color="mode === 'encode' ? 'brand' : undefined"
                    size="xs"
                    @click="mode = 'encode'"
                >
                    {{ formatMessage(messages.modeEncode) }}
                </Button>
                <Button
                    :type="mode === 'decode' ? 'colored' : 'base'"
                    :color="mode === 'decode' ? 'brand' : undefined"
                    size="xs"
                    @click="mode = 'decode'"
                >
                    {{ formatMessage(messages.modeDecode) }}
                </Button>
            </div>
        </div>

        <div class="flex flex-col gap-3">
            <textarea
                v-model="inputText"
                rows="2"
                :placeholder="
                    mode === 'encode'
                        ? formatMessage(messages.inputPlaceholderEncode)
                        : formatMessage(messages.inputPlaceholderDecode)
                "
                class="w-full resize-none rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:border-brand focus:outline-none"
            />

            <div
                class="min-h-16 break-all rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 px-3 py-2.5 font-mono text-sm leading-relaxed"
                :class="
                    outputText
                        ? 'text-[var(--color-text-primary)]'
                        : 'text-[var(--color-text-tertiary)]'
                "
            >
                {{ outputText || formatMessage(messages.outputEmpty) }}
            </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5">
                <Button
                    v-for="(sample, idx) in SAMPLE_PHRASES"
                    :key="idx"
                    type="quiet"
                    size="xs"
                    @click="applySample(idx)"
                >
                    {{ pickBilingual(sample, locale) }}
                </Button>
            </div>
            <div class="flex items-center gap-2">
                <Button type="base" size="sm" @click="toggleAndSwap">
                    <RefreshCwIcon />
                    {{ formatMessage(messages.swap) }}
                </Button>
                <Button
                    type="colored"
                    color="brand"
                    size="sm"
                    :disabled="!outputText"
                    @click="copyOutput"
                >
                    <CheckIcon v-if="copied" />
                    <CopyIcon v-else />
                    {{ copied ? formatMessage(messages.copied) : formatMessage(messages.copy) }}
                </Button>
            </div>
        </div>
    </Card>
</template>
