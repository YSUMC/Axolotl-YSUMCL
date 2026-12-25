<script setup lang="ts">
import { HeartIcon, SparklesIcon } from '@modrinth/assets'
import { Button, Card, defineMessages, TagItem, useVIntl } from '@modrinth/ui'
import { computed, onUnmounted, ref, watch } from 'vue'

import pinkBallSprite from '@/assets/axolotl-balls/pinkball.png?inline'
import superBallSprite from '@/assets/axolotl-balls/superball.png?inline'
import { pickBilingual } from '@/toybox/locale'

const KARMA_STORAGE_KEY = 'axolotl-toybox-karma-count'

const { formatMessage, locale } = useVIntl()

const messages = defineMessages({
    title: { id: 'app.toybox.wooden-fish.title', defaultMessage: 'Boop the Axolotl' },
    subtitle: {
        id: 'app.toybox.wooden-fish.subtitle',
        defaultMessage: 'Tap to stack virtual karma & mining luck.',
    },
    karmaCount: { id: 'app.toybox.wooden-fish.karma', defaultMessage: 'Karma: {count}' },
    autoOn: { id: 'app.toybox.wooden-fish.auto-on', defaultMessage: 'Auto-boop: ON' },
    autoOff: { id: 'app.toybox.wooden-fish.auto-off', defaultMessage: 'Auto-boop' },
    soundOn: { id: 'app.toybox.wooden-fish.sound-on', defaultMessage: 'Sound: ON' },
    soundOff: { id: 'app.toybox.wooden-fish.sound-off', defaultMessage: 'Muted' },
    tapHint: {
        id: 'app.toybox.wooden-fish.tap-hint',
        defaultMessage: 'Click the axolotl to accumulate karma',
    },
})

const POPUP_LINES = [
    { 'zh-CN': '功德 +1', 'en-US': 'Karma +1' },
    { 'zh-CN': '挖矿欧气 +1', 'en-US': 'Mining Luck +1' },
    { 'zh-CN': '附魔玄学 +1', 'en-US': 'Enchant Aura +1' },
    { 'zh-CN': 'TPS 祝福 +1', 'en-US': 'TPS Blessing +1' },
    { 'zh-CN': '美西螈很开心 +1', 'en-US': 'Happy Axolotl +1' },
]

const RANKS = [
    { min: 0, label: { 'zh-CN': '初入池塘', 'en-US': 'Pond Novice' } },
    { min: 20, label: { 'zh-CN': '红石居士', 'en-US': 'Redstone Monk' } },
    { min: 66, label: { 'zh-CN': '附魔禅师', 'en-US': 'Enchanting Sage' } },
    { min: 150, label: { 'zh-CN': '蓝螈尊者', 'en-US': 'Blue Axolotl Master' } },
    { min: 500, label: { 'zh-CN': '赛博功德圆满', 'en-US': 'Cyber Enlightenment' } },
]

interface FloatingPopup {
    id: number
    text: string
    xOffset: number
}

function readKarma(): number {
    if (typeof localStorage === 'undefined') return 0
    const raw = localStorage.getItem(KARMA_STORAGE_KEY)
    const parsed = raw ? Number.parseInt(raw, 10) : 0
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

const karma = ref(readKarma())
const autoMode = ref(false)
const soundEnabled = ref(true)
const squished = ref(false)
const popups = ref<FloatingPopup[]>([])

let popupSeq = 0
let squishTimeout: ReturnType<typeof window.setTimeout> | undefined
let autoInterval: ReturnType<typeof window.setInterval> | undefined
let audioContext: AudioContext | null = null

const currentRank = computed(() => {
    let matched = RANKS[0]
    for (const rank of RANKS) {
        if (karma.value >= rank.min) matched = rank
    }
    return pickBilingual(matched.label, locale.value)
})

const activeSprite = computed(() => (karma.value >= 150 ? superBallSprite : pinkBallSprite))

function playWoodenFishTone() {
    if (!soundEnabled.value || typeof window === 'undefined') return
    try {
        const AudioCtor = window.AudioContext
        if (!AudioCtor) return
        if (!audioContext) {
            audioContext = new AudioCtor()
        }
        if (audioContext.state === 'suspended') {
            void audioContext.resume()
        }
        const now = audioContext.currentTime
        const osc = audioContext.createOscillator()
        const gain = audioContext.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(640, now)
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.08)
        gain.gain.setValueAtTime(0.14, now)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
        osc.connect(gain)
        gain.connect(audioContext.destination)
        osc.start(now)
        osc.stop(now + 0.11)
    } catch {
        // Silently skip audio if blocked by webview policy.
    }
}

function boop() {
    karma.value += 1
    try {
        localStorage.setItem(KARMA_STORAGE_KEY, String(karma.value))
    } catch {
        // Ignore storage errors.
    }

    squished.value = true
    if (squishTimeout) window.clearTimeout(squishTimeout)
    squishTimeout = window.setTimeout(() => {
        squished.value = false
    }, 110)

    playWoodenFishTone()

    const line = POPUP_LINES[karma.value % POPUP_LINES.length]
    const id = ++popupSeq
    popups.value = [
        ...popups.value.slice(-7),
        {
            id,
            text: pickBilingual(line, locale.value),
            xOffset: Math.round((Math.random() * 2 - 1) * 44),
        },
    ]
    window.setTimeout(() => {
        popups.value = popups.value.filter((item) => item.id !== id)
    }, 850)
}

watch(autoMode, (enabled) => {
    if (autoInterval) {
        window.clearInterval(autoInterval)
        autoInterval = undefined
    }
    if (enabled) {
        autoInterval = window.setInterval(boop, 420)
    }
})

onUnmounted(() => {
    if (autoInterval) window.clearInterval(autoInterval)
    if (squishTimeout) window.clearTimeout(squishTimeout)
    if (audioContext) {
        void audioContext.close().catch(() => {})
        audioContext = null
    }
})
</script>

<template>
    <Card class="!m-0 flex flex-col justify-between gap-4 !p-5">
        <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5">
                <div
                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-highlight text-brand"
                >
                    <HeartIcon class="size-5" aria-hidden="true" />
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
            <TagItem>{{ currentRank }}</TagItem>
        </div>

        <div
            class="relative flex min-h-44 flex-col items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 px-4 py-5"
        >
            <div class="pointer-events-none absolute inset-0 overflow-hidden">
                <span
                    v-for="popup in popups"
                    :key="popup.id"
                    class="karma-popup absolute top-1/2 whitespace-nowrap text-sm font-bold text-brand"
                    :style="{ left: `calc(50% + ${popup.xOffset}px)` }"
                >
                    {{ popup.text }}
                </span>
            </div>

            <button
                type="button"
                class="flex cursor-pointer select-none flex-col items-center rounded-2xl border-0 bg-transparent p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                @click="boop"
            >
                <img
                    :src="activeSprite"
                    alt=""
                    class="size-24 object-contain transition-transform duration-100"
                    :class="squished ? 'scale-x-110 scale-y-90' : 'hover:scale-105'"
                    draggable="false"
                />
            </button>
            <span class="mt-1 text-xs text-[var(--color-text-tertiary)]">
                {{ formatMessage(messages.tapHint) }}
            </span>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-sm font-bold tabular-nums text-[var(--color-text-primary)]">
                {{ formatMessage(messages.karmaCount, { count: karma }) }}
            </span>
            <div class="flex items-center gap-2">
                <Button type="base" size="sm" @click="soundEnabled = !soundEnabled">
                    {{
                        soundEnabled
                            ? formatMessage(messages.soundOn)
                            : formatMessage(messages.soundOff)
                    }}
                </Button>
                <Button
                    :type="autoMode ? 'colored' : 'base'"
                    :color="autoMode ? 'brand' : undefined"
                    size="sm"
                    @click="autoMode = !autoMode"
                >
                    <SparklesIcon />
                    {{
                        autoMode ? formatMessage(messages.autoOn) : formatMessage(messages.autoOff)
                    }}
                </Button>
            </div>
        </div>
    </Card>
</template>

<style scoped>
.karma-popup {
    animation: toybox-karma-rise 850ms ease-out forwards;
}

@keyframes toybox-karma-rise {
    0% {
        opacity: 0;
        transform: translate(-50%, -10px) scale(0.85);
    }
    20% {
        opacity: 1;
    }
    100% {
        opacity: 0;
        transform: translate(-50%, -76px) scale(1.08);
    }
}
</style>
