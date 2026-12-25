<script setup lang="ts">
import { SparklesIcon } from '@modrinth/assets'
import { Button, Card, defineMessages, TagItem, useVIntl } from '@modrinth/ui'
import { computed, onUnmounted, ref } from 'vue'

import {
    type DailyLuckRecord,
    getDailyLuckDateKey,
    loadStoredDailyLuck,
    type LuckTier,
    resolveDailyLuckDisplay,
    rollDailyLuck,
    saveStoredDailyLuck,
} from '@/toybox/daily-luck'
import { pickBilingual } from '@/toybox/locale'

const { formatMessage, locale } = useVIntl()

const messages = defineMessages({
    title: { id: 'app.toybox.daily-luck.title', defaultMessage: 'Daily luck' },
    rollButton: { id: 'app.toybox.daily-luck.roll', defaultMessage: 'Check today’s luck' },
    rolling: { id: 'app.toybox.daily-luck.rolling', defaultMessage: 'Consulting the axolotls…' },
    lockedButton: { id: 'app.toybox.daily-luck.locked', defaultMessage: 'Checked today' },
    lockedHint: {
        id: 'app.toybox.daily-luck.locked-hint',
        defaultMessage:
            'Today’s roll is locked until midnight. Want better luck? Go boop the axolotl for karma!',
    },
    unrolledPrompt: {
        id: 'app.toybox.daily-luck.prompt',
        defaultMessage: 'Draw a random luck score from 0 to 100 for today.',
    },
    goodForLabel: { id: 'app.toybox.daily-luck.good-for', defaultMessage: 'Good for' },
    avoidForLabel: { id: 'app.toybox.daily-luck.avoid-for', defaultMessage: 'Avoid' },
    easterEggBadge: { id: 'app.toybox.daily-luck.easter-egg', defaultMessage: 'Special number' },
    tierCursed: { id: 'app.toybox.daily-luck.tier.cursed', defaultMessage: 'Bedrock bottom' },
    tierUnlucky: { id: 'app.toybox.daily-luck.tier.unlucky', defaultMessage: 'Creeper magnet' },
    tierLow: { id: 'app.toybox.daily-luck.tier.low', defaultMessage: 'Bumpy road' },
    tierNeutral: { id: 'app.toybox.daily-luck.tier.neutral', defaultMessage: 'Vanilla steady' },
    tierGood: { id: 'app.toybox.daily-luck.tier.good', defaultMessage: 'Emerald luck' },
    tierGreat: { id: 'app.toybox.daily-luck.tier.great', defaultMessage: 'Golden apple aura' },
    tierBlessed: { id: 'app.toybox.daily-luck.tier.blessed', defaultMessage: 'Chosen one' },
    tierMythic: { id: 'app.toybox.daily-luck.tier.mythic', defaultMessage: 'Mythic blue axolotl' },
})

const tierMessageMap: Record<LuckTier, (typeof messages)[keyof typeof messages]> = {
    cursed: messages.tierCursed,
    unlucky: messages.tierUnlucky,
    low: messages.tierLow,
    neutral: messages.tierNeutral,
    good: messages.tierGood,
    great: messages.tierGreat,
    blessed: messages.tierBlessed,
    mythic: messages.tierMythic,
}

const todayKey = getDailyLuckDateKey()
const record = ref<DailyLuckRecord | null>(loadStoredDailyLuck(todayKey))
const rolling = ref(false)
const animatedScore = ref<number | null>(null)
const showLockedNudge = ref(false)

let rollInterval: ReturnType<typeof window.setInterval> | undefined
let rollTimeout: ReturnType<typeof window.setTimeout> | undefined

const display = computed(() => (record.value ? resolveDailyLuckDisplay(record.value) : null))

const scoreColorClass = computed(() => {
    const score = display.value?.score ?? 50
    if (score === 0) return 'text-red'
    if (score < 40) return 'text-orange'
    if (score < 80) return 'text-brand-green'
    return 'text-brand'
})

const barColorClass = computed(() => {
    const score = display.value?.score ?? 50
    if (score === 0) return 'bg-red'
    if (score < 40) return 'bg-orange'
    if (score < 80) return 'bg-brand-green'
    return 'bg-brand'
})

function handleRoll() {
    if (rolling.value) return
    const currentDay = getDailyLuckDateKey()
    if (record.value && record.value.date === currentDay) {
        showLockedNudge.value = true
        return
    }

    rolling.value = true
    showLockedNudge.value = false
    const finalRecord = rollDailyLuck(currentDay)
    animatedScore.value = Math.floor(Math.random() * 101)

    rollInterval = window.setInterval(() => {
        animatedScore.value = Math.floor(Math.random() * 101)
    }, 45)

    rollTimeout = window.setTimeout(() => {
        if (rollInterval) window.clearInterval(rollInterval)
        rollInterval = undefined
        rolling.value = false
        animatedScore.value = null
        record.value = finalRecord
        saveStoredDailyLuck(finalRecord)
    }, 620)
}

onUnmounted(() => {
    if (rollInterval) window.clearInterval(rollInterval)
    if (rollTimeout) window.clearTimeout(rollTimeout)
})
</script>

<template>
    <Card
        class="!m-0 flex flex-col justify-between gap-4 !p-5"
        :class="display?.isEasterEgg ? 'border-brand' : ''"
    >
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
                    <p class="m-0 text-xs tabular-nums text-[var(--color-text-tertiary)]">
                        {{ todayKey }}
                    </p>
                </div>
            </div>
            <div class="flex flex-wrap items-center justify-end gap-1.5">
                <TagItem v-if="display?.isEasterEgg">
                    {{ formatMessage(messages.easterEggBadge) }}
                </TagItem>
                <TagItem v-if="display">
                    {{ formatMessage(tierMessageMap[display.tier]) }}
                </TagItem>
            </div>
        </div>

        <div
            v-if="rolling || display"
            class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 p-4"
        >
            <div class="flex items-baseline justify-between gap-4">
                <div class="flex items-baseline gap-1.5">
                    <span
                        class="text-5xl font-extrabold leading-none tabular-nums"
                        :class="rolling ? 'text-[var(--color-text-primary)]' : scoreColorClass"
                    >
                        {{ rolling ? animatedScore : display?.score }}
                    </span>
                    <span class="text-sm font-semibold text-[var(--color-text-tertiary)]"
                        >/ 100</span
                    >
                </div>
                <div class="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-4">
                    <div
                        class="h-full rounded-full transition-all duration-300"
                        :class="rolling ? 'bg-brand' : barColorClass"
                        :style="{
                            width: `${rolling ? (animatedScore ?? 0) : (display?.score ?? 0)}%`,
                        }"
                    />
                </div>
            </div>

            <p
                v-if="display && !rolling"
                class="m-0 text-sm leading-relaxed text-[var(--color-text-default)]"
            >
                {{ pickBilingual(display.commentary, locale) }}
            </p>
            <p v-else class="m-0 text-sm text-[var(--color-text-tertiary)]">
                {{ formatMessage(messages.rolling) }}
            </p>

            <div
                v-if="display && !rolling"
                class="grid grid-cols-2 gap-2 pt-1 max-[560px]:grid-cols-1"
            >
                <div class="rounded-lg bg-surface-3 px-3 py-2 text-xs">
                    <span class="font-semibold text-brand-green">
                        {{ formatMessage(messages.goodForLabel) }}:
                    </span>
                    <span class="ml-1 text-[var(--color-text-primary)]">
                        {{ pickBilingual(display.goodFor, locale) }}
                    </span>
                </div>
                <div class="rounded-lg bg-surface-3 px-3 py-2 text-xs">
                    <span class="font-semibold text-red">
                        {{ formatMessage(messages.avoidForLabel) }}:
                    </span>
                    <span class="ml-1 text-[var(--color-text-primary)]">
                        {{ pickBilingual(display.avoidFor, locale) }}
                    </span>
                </div>
            </div>
        </div>

        <div
            v-else
            class="flex flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-dashed border-surface-5 bg-surface-2 px-4 py-7 text-center"
        >
            <span class="text-4xl font-extrabold tabular-nums text-[var(--color-text-tertiary)]">
                ? ?
            </span>
            <p class="m-0 text-sm text-[var(--color-text-tertiary)]">
                {{ formatMessage(messages.unrolledPrompt) }}
            </p>
        </div>

        <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between gap-3">
                <Button
                    :type="display ? 'base' : 'colored'"
                    :color="display ? undefined : 'brand'"
                    :disabled="rolling"
                    @click="handleRoll"
                >
                    <SparklesIcon />
                    {{
                        rolling
                            ? formatMessage(messages.rolling)
                            : display
                              ? formatMessage(messages.lockedButton)
                              : formatMessage(messages.rollButton)
                    }}
                </Button>
            </div>
            <p v-if="showLockedNudge" class="m-0 text-xs text-[var(--color-text-tertiary)]">
                {{ formatMessage(messages.lockedHint) }}
            </p>
        </div>
    </Card>
</template>
