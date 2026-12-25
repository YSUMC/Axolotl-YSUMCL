<script setup lang="ts">
import { CheckIcon, CopyIcon, RefreshCwIcon, SkullIcon } from '@modrinth/assets'
import { Button, Card, defineMessages, useVIntl } from '@modrinth/ui'
import { computed, onUnmounted, ref } from 'vue'

import { type ExcuseCategory, pickExcuse } from '@/toybox/excuses'
import { pickBilingual } from '@/toybox/locale'

const { formatMessage, locale } = useVIntl()

const messages = defineMessages({
    title: { id: 'app.toybox.excuses.title', defaultMessage: 'Minecraft excuse generator' },
    subtitle: {
        id: 'app.toybox.excuses.subtitle',
        defaultMessage: 'Blame solar flares, stealth creepers, or dorm power outages.',
    },
    catAll: { id: 'app.toybox.excuses.cat.all', defaultMessage: 'All' },
    catCrash: { id: 'app.toybox.excuses.cat.crash', defaultMessage: 'Server crash' },
    catDeath: { id: 'app.toybox.excuses.cat.death', defaultMessage: 'Bad death' },
    catBail: { id: 'app.toybox.excuses.cat.bail', defaultMessage: 'Logging off' },
    reroll: { id: 'app.toybox.excuses.reroll', defaultMessage: 'Another excuse' },
    copy: { id: 'app.toybox.excuses.copy', defaultMessage: 'Copy for chat' },
    copied: { id: 'app.toybox.excuses.copied', defaultMessage: 'Copied!' },
})

const categories: Array<{ id: ExcuseCategory; label: (typeof messages)[keyof typeof messages] }> = [
    { id: 'all', label: messages.catAll },
    { id: 'server-crash', label: messages.catCrash },
    { id: 'death', label: messages.catDeath },
    { id: 'bail', label: messages.catBail },
]

const category = ref<ExcuseCategory>('all')
const currentExcuse = ref(pickExcuse('all'))
const copied = ref(false)
let copiedTimer: ReturnType<typeof window.setTimeout> | undefined

const excuseText = computed(() => pickBilingual(currentExcuse.value.text, locale.value))

function selectCategory(next: ExcuseCategory) {
    category.value = next
    currentExcuse.value = pickExcuse(next, currentExcuse.value.id)
    copied.value = false
}

function reroll() {
    currentExcuse.value = pickExcuse(category.value, currentExcuse.value.id)
    copied.value = false
}

async function copyExcuse() {
    try {
        await navigator.clipboard.writeText(excuseText.value)
        copied.value = true
        if (copiedTimer) window.clearTimeout(copiedTimer)
        copiedTimer = window.setTimeout(() => {
            copied.value = false
        }, 1800)
    } catch {
        // Ignore clipboard errors in restricted environments.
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
                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-highlight-orange text-orange"
                >
                    <SkullIcon class="size-5" aria-hidden="true" />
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
        </div>

        <div class="flex flex-wrap gap-1.5">
            <Button
                v-for="cat in categories"
                :key="cat.id"
                :type="category === cat.id ? 'colored' : 'base'"
                :color="category === cat.id ? 'brand' : undefined"
                size="xs"
                @click="selectCategory(cat.id)"
            >
                {{ formatMessage(cat.label) }}
            </Button>
        </div>

        <blockquote
            class="m-0 flex min-h-24 items-center rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 px-4 py-3 text-base font-medium leading-relaxed text-[var(--color-text-primary)]"
        >
            “{{ excuseText }}”
        </blockquote>

        <div class="flex items-center justify-end gap-2">
            <Button type="base" size="sm" @click="reroll">
                <RefreshCwIcon />
                {{ formatMessage(messages.reroll) }}
            </Button>
            <Button type="colored" color="brand" size="sm" @click="copyExcuse">
                <CheckIcon v-if="copied" />
                <CopyIcon v-else />
                {{ copied ? formatMessage(messages.copied) : formatMessage(messages.copy) }}
            </Button>
        </div>
    </Card>
</template>
