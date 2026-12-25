<script setup lang="ts">
import { RotateCounterClockwiseIcon, ShieldAlertIcon } from '@modrinth/assets'
import { Button, Card, defineMessages, TagItem, useVIntl } from '@modrinth/ui'
import { computed, ref, watch } from 'vue'

import { useToyboxPranks } from '@/store/toybox'
import { pickBilingual } from '@/toybox/locale'
import { getButtonTaunt, PRANK_CATALOG, type PrankId } from '@/toybox/pranks'

const { formatMessage, locale } = useVIntl()
const pranks = useToyboxPranks()

const messages = defineMessages({
    title: { id: 'app.toybox.red-button.title', defaultMessage: 'Do not press' },
    buttonLabel: { id: 'app.toybox.red-button.label', defaultMessage: 'DO NOT PRESS' },
    clickCount: { id: 'app.toybox.red-button.clicks', defaultMessage: 'Pressed {count} times' },
    stopAll: { id: 'app.toybox.red-button.stop-all', defaultMessage: 'Restore normal' },
    togglePickerShow: {
        id: 'app.toybox.red-button.picker-show',
        defaultMessage: 'Pick a specific prank',
    },
    togglePickerHide: {
        id: 'app.toybox.red-button.picker-hide',
        defaultMessage: 'Hide prank list',
    },
    runawayCaught: {
        id: 'app.toybox.red-button.runaway-caught',
        defaultMessage: 'You caught the runaway button!',
    },
    runawaySurrender: {
        id: 'app.toybox.red-button.runaway-stop',
        defaultMessage: 'Call it back',
    },
})

const RUNAWAY_TAUNTS = [
    { 'zh-CN': '略略略，点不到我！', 'en-US': 'Too slow, missed me!' },
    { 'zh-CN': '别追了，我长腿啦！', 'en-US': 'Stop chasing, I have legs now!' },
    { 'zh-CN': '再点我就要报警了！', 'en-US': 'Back off or I call the golems!' },
    { 'zh-CN': '走位！蛇皮走位！', 'en-US': 'Evasive maneuvers engaged!' },
]

const showSpecificPicker = ref(false)
const arenaRef = ref<HTMLElement | null>(null)
const runawayOffset = ref({ x: 0, y: 0 })
const dodgeCount = ref(0)
const caughtNotice = ref(false)

const tauntText = computed(() => pickBilingual(getButtonTaunt(pranks.clickCount), locale.value))
const runawayBubble = computed(() =>
    pickBilingual(RUNAWAY_TAUNTS[dodgeCount.value % RUNAWAY_TAUNTS.length], locale.value),
)

watch(
    () => pranks.runawayButton,
    (active) => {
        if (active) {
            caughtNotice.value = false
            dodgeCount.value = 0
            dodgeButton()
        } else {
            runawayOffset.value = { x: 0, y: 0 }
        }
    },
)

function dodgeButton() {
    if (!pranks.runawayButton) return
    const arena = arenaRef.value
    const maxX = arena ? Math.max(48, Math.floor((arena.clientWidth - 180) / 2)) : 90
    const maxY = 44
    const nextX = Math.round((Math.random() * 2 - 1) * maxX)
    const nextY = Math.round((Math.random() * 2 - 1) * maxY)
    runawayOffset.value = { x: nextX, y: nextY }
    dodgeCount.value += 1
}

function handleButtonPointerEnter() {
    if (pranks.runawayButton) {
        dodgeButton()
    }
}

async function handleMainButtonClick() {
    if (pranks.runawayButton) {
        pranks.catchRunawayButton()
        caughtNotice.value = true
        return
    }
    caughtNotice.value = false
    await pranks.triggerRandomPrank()
}

async function handleSpecificTrigger(id: PrankId) {
    caughtNotice.value = false
    await pranks.triggerPrank(id)
}
</script>

<template>
    <Card class="!m-0 flex flex-col justify-between gap-4 !p-5">
        <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5">
                <div
                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-highlight-red text-red"
                >
                    <ShieldAlertIcon class="size-5" aria-hidden="true" />
                </div>
                <div>
                    <h2 class="m-0 text-lg font-bold text-[var(--color-text-primary)]">
                        {{ formatMessage(messages.title) }}
                    </h2>
                    <p class="m-0 text-xs text-[var(--color-text-tertiary)]">
                        {{ formatMessage(messages.clickCount, { count: pranks.clickCount }) }}
                    </p>
                </div>
            </div>
            <Button
                v-if="pranks.hasActiveVisualPrank"
                type="outlined"
                color="red"
                size="sm"
                @click="pranks.stopAllPranks()"
            >
                <RotateCounterClockwiseIcon />
                {{ formatMessage(messages.stopAll) }}
            </Button>
        </div>

        <div
            ref="arenaRef"
            class="relative flex min-h-52 flex-col items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 px-4 py-6"
        >
            <div
                class="relative flex flex-col items-center transition-transform duration-150 ease-out"
                :style="
                    pranks.runawayButton
                        ? {
                              transform: `translate(${runawayOffset.x}px, ${runawayOffset.y}px)`,
                          }
                        : undefined
                "
                @mouseenter="handleButtonPointerEnter"
            >
                <span
                    v-if="pranks.runawayButton"
                    class="mb-2 whitespace-nowrap rounded-full border border-solid border-surface-5 bg-surface-4 px-2.5 py-1 text-xs font-semibold text-[var(--color-text-primary)] shadow"
                >
                    {{ runawayBubble }}
                </span>

                <button
                    type="button"
                    class="big-red-button relative flex size-32 cursor-pointer select-none items-center justify-center rounded-full border-4 border-solid border-white/35 text-center text-sm font-black uppercase tracking-wider text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-shadow"
                    @click="handleMainButtonClick"
                >
                    <span class="px-3 drop-shadow">
                        {{ formatMessage(messages.buttonLabel) }}
                    </span>
                </button>

                <div v-if="pranks.runawayButton" class="mt-1 flex gap-6" aria-hidden="true">
                    <span class="runaway-leg-left block h-4 w-2 rounded-b-full bg-surface-5" />
                    <span class="runaway-leg-right block h-4 w-2 rounded-b-full bg-surface-5" />
                </div>
            </div>

            <Button
                v-if="pranks.runawayButton"
                type="quiet"
                size="xs"
                class="mt-3"
                @click="pranks.catchRunawayButton()"
            >
                {{ formatMessage(messages.runawaySurrender) }}
            </Button>
        </div>

        <div class="flex flex-col gap-2">
            <p class="m-0 text-sm text-[var(--color-text-default)]">
                <span v-if="caughtNotice" class="font-semibold text-brand-green">
                    {{ formatMessage(messages.runawayCaught) }}
                </span>
                <span v-else>{{ tauntText }}</span>
            </p>

            <div
                v-if="pranks.lastTriggered"
                class="flex flex-wrap items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-xs"
            >
                <TagItem>{{ pickBilingual(pranks.lastTriggered.title, locale) }}</TagItem>
                <span class="text-[var(--color-text-tertiary)]">
                    {{ pickBilingual(pranks.lastTriggered.summary, locale) }}
                </span>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button type="quiet" size="sm" @click="showSpecificPicker = !showSpecificPicker">
                    {{
                        showSpecificPicker
                            ? formatMessage(messages.togglePickerHide)
                            : formatMessage(messages.togglePickerShow)
                    }}
                </Button>
            </div>

            <div v-if="showSpecificPicker" class="flex flex-wrap gap-1.5 pt-1">
                <Button
                    v-for="item in PRANK_CATALOG"
                    :key="item.id"
                    type="base"
                    size="xs"
                    @click="handleSpecificTrigger(item.id)"
                >
                    {{ pickBilingual(item.title, locale) }}
                </Button>
            </div>
        </div>
    </Card>
</template>

<style scoped>
.big-red-button {
    background: radial-gradient(circle at 35% 30%, #ff6b6b 0%, #dc2626 55%, #991b1b 100%);
    box-shadow:
        0 10px 0 #7f1d1d,
        0 14px 24px rgba(220, 38, 38, 0.35),
        inset 0 2px 6px rgba(255, 255, 255, 0.35);
    transition:
        transform 100ms ease,
        box-shadow 100ms ease,
        filter 120ms ease;
}

.big-red-button:hover {
    filter: brightness(1.06);
}

.big-red-button:active {
    transform: translateY(6px);
    box-shadow:
        0 4px 0 #7f1d1d,
        0 6px 12px rgba(220, 38, 38, 0.3),
        inset 0 2px 4px rgba(0, 0, 0, 0.25);
}

.runaway-leg-left {
    animation: toybox-leg-run 220ms infinite alternate ease-in-out;
}

.runaway-leg-right {
    animation: toybox-leg-run 220ms infinite alternate-reverse ease-in-out;
}

@keyframes toybox-leg-run {
    from {
        transform: rotate(-28deg);
    }
    to {
        transform: rotate(28deg);
    }
}
</style>
