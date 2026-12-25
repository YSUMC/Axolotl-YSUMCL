<script setup lang="ts">
import { CompassIcon, PlayIcon, PlusIcon, RefreshCwIcon, XIcon } from '@modrinth/assets'
import {
    Avatar,
    Button,
    Card,
    defineMessages,
    injectNotificationManager,
    StyledInput,
    TagItem,
    useVIntl,
} from '@modrinth/ui'
import { convertFileSrc } from '@tauri-apps/api/core'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { list as listInstances, run as runInstance } from '@/helpers/instance'
import type { GameInstance } from '@/helpers/types'

interface RouletteOption {
    id: string
    label: string
    subtitle: string
    iconUrl: string | null
    instancePath?: string
    custom?: boolean
}

const { formatMessage } = useVIntl()
const { handleError, addNotification } = injectNotificationManager()
const router = useRouter()

const messages = defineMessages({
    title: { id: 'app.toybox.roulette.title', defaultMessage: 'What to play today?' },
    subtitle: {
        id: 'app.toybox.roulette.subtitle',
        defaultMessage: 'Spin your installed instances or custom ideas.',
    },
    spinButton: { id: 'app.toybox.roulette.spin', defaultMessage: 'Spin the wheel' },
    spinning: { id: 'app.toybox.roulette.spinning', defaultMessage: 'Spinning…' },
    launchWinner: { id: 'app.toybox.roulette.launch', defaultMessage: 'Play this one!' },
    openInstance: { id: 'app.toybox.roulette.open', defaultMessage: 'Open instance' },
    customPlaceholder: {
        id: 'app.toybox.roulette.custom-placeholder',
        defaultMessage: 'Add custom option (e.g. Build a castle)',
    },
    addOption: { id: 'app.toybox.roulette.add', defaultMessage: 'Add' },
    emptyPool: {
        id: 'app.toybox.roulette.empty',
        defaultMessage: 'No instances found yet—add a couple custom ideas below to spin!',
    },
    winnerLabel: { id: 'app.toybox.roulette.winner', defaultMessage: 'Destiny chose' },
    customTag: { id: 'app.toybox.roulette.custom-tag', defaultMessage: 'Custom' },
    launchingTitle: { id: 'app.toybox.roulette.launching', defaultMessage: 'Launching {name}…' },
})

const instances = ref<GameInstance[]>([])
const customOptions = ref<string[]>([])
const newOptionText = ref('')
const spinning = ref(false)
const launching = ref(false)
const highlightIndex = ref<number | null>(null)
const winner = ref<RouletteOption | null>(null)

let spinTimeout: ReturnType<typeof window.setTimeout> | undefined

const options = computed<RouletteOption[]>(() => [
    ...instances.value.map((inst) => ({
        id: `inst:${inst.path}`,
        label: inst.name,
        subtitle: `${inst.loader} ${inst.game_version}`,
        iconUrl: inst.icon_path ? convertFileSrc(inst.icon_path) : null,
        instancePath: inst.path,
    })),
    ...customOptions.value.map((label, idx) => ({
        id: `custom:${idx}:${label}`,
        label,
        subtitle: formatMessage(messages.customTag),
        iconUrl: null,
        custom: true,
    })),
])

onMounted(async () => {
    try {
        instances.value = await listInstances()
    } catch {
        instances.value = []
    }
})

function addCustomOption() {
    const trimmed = newOptionText.value.trim()
    if (!trimmed) return
    if (!customOptions.value.includes(trimmed)) {
        customOptions.value = [...customOptions.value, trimmed]
    }
    newOptionText.value = ''
}

function removeCustomOption(label: string) {
    customOptions.value = customOptions.value.filter((item) => item !== label)
    if (winner.value?.custom && winner.value.label === label) {
        winner.value = null
    }
}

function spinWheel() {
    const pool = options.value
    if (spinning.value || pool.length === 0) return

    spinning.value = true
    winner.value = null

    if (pool.length === 1) {
        highlightIndex.value = 0
        winner.value = pool[0]
        spinning.value = false
        return
    }

    const totalSteps = 18 + Math.floor(Math.random() * 10)
    const targetIndex = Math.floor(Math.random() * pool.length)
    let currentStep = 0
    let cursor = Math.floor(Math.random() * pool.length)

    const tick = () => {
        currentStep += 1
        if (currentStep >= totalSteps) {
            highlightIndex.value = targetIndex
            winner.value = pool[targetIndex]
            spinning.value = false
            return
        }
        cursor = (cursor + 1) % pool.length
        highlightIndex.value = cursor
        const progress = currentStep / totalSteps
        const delay = 45 + Math.round(progress * progress * 220)
        spinTimeout = window.setTimeout(tick, delay)
    }

    tick()
}

async function launchWinner() {
    if (!winner.value?.instancePath || launching.value) return
    launching.value = true
    try {
        await runInstance(winner.value.instancePath)
        addNotification({
            title: formatMessage(messages.launchingTitle, { name: winner.value.label }),
            type: 'success',
        })
    } catch (error) {
        handleError(error)
    } finally {
        launching.value = false
    }
}

function openWinnerInstance() {
    if (!winner.value?.instancePath) return
    void router.push(`/instance/${encodeURIComponent(winner.value.instancePath)}`)
}

onUnmounted(() => {
    if (spinTimeout) window.clearTimeout(spinTimeout)
})
</script>

<template>
    <Card class="!m-0 flex flex-col justify-between gap-4 !p-5">
        <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5">
                <div
                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-highlight text-brand"
                >
                    <CompassIcon class="size-5" aria-hidden="true" />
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
            <Button
                type="colored"
                color="brand"
                size="sm"
                :disabled="spinning || options.length === 0"
                @click="spinWheel"
            >
                <RefreshCwIcon :class="{ 'animate-spin': spinning }" />
                {{
                    spinning ? formatMessage(messages.spinning) : formatMessage(messages.spinButton)
                }}
            </Button>
        </div>

        <div
            v-if="options.length > 0"
            class="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 p-3"
        >
            <div
                v-for="(item, index) in options"
                :key="item.id"
                class="flex items-center gap-2 rounded-lg border border-solid px-2.5 py-1.5 text-xs transition-all duration-100"
                :class="
                    highlightIndex === index
                        ? 'scale-[1.03] border-brand bg-brand-highlight font-semibold text-[var(--color-text-primary)]'
                        : 'border-surface-5 bg-surface-3 text-[var(--color-text-default)]'
                "
            >
                <Avatar v-if="item.iconUrl" :src="item.iconUrl" :alt="item.label" size="18px" />
                <span class="max-w-36 truncate">{{ item.label }}</span>
                <button
                    v-if="item.custom"
                    type="button"
                    class="flex size-4 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                    @click="removeCustomOption(item.label)"
                >
                    <XIcon class="size-3" />
                </button>
            </div>
        </div>
        <p
            v-else
            class="m-0 rounded-[var(--radius-lg)] border border-dashed border-surface-5 bg-surface-2 px-4 py-6 text-center text-sm text-[var(--color-text-tertiary)]"
        >
            {{ formatMessage(messages.emptyPool) }}
        </p>

        <div
            v-if="winner && !spinning"
            class="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-solid border-brand bg-brand-highlight px-4 py-3"
        >
            <div class="flex min-w-0 items-center gap-3">
                <Avatar
                    v-if="winner.iconUrl"
                    :src="winner.iconUrl"
                    :alt="winner.label"
                    size="36px"
                />
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                        <TagItem>{{ formatMessage(messages.winnerLabel) }}</TagItem>
                        <span class="text-xs text-[var(--color-text-tertiary)]">{{
                            winner.subtitle
                        }}</span>
                    </div>
                    <p
                        class="m-0 mt-0.5 truncate text-base font-bold text-[var(--color-text-primary)]"
                    >
                        {{ winner.label }}
                    </p>
                </div>
            </div>
            <div v-if="winner.instancePath" class="flex items-center gap-2">
                <Button type="base" size="sm" @click="openWinnerInstance">
                    {{ formatMessage(messages.openInstance) }}
                </Button>
                <Button
                    type="colored"
                    color="brand"
                    size="sm"
                    :disabled="launching"
                    @click="launchWinner"
                >
                    <PlayIcon />
                    {{ formatMessage(messages.launchWinner) }}
                </Button>
            </div>
        </div>

        <form class="flex items-center gap-2" @submit.prevent="addCustomOption">
            <StyledInput
                v-model="newOptionText"
                :placeholder="formatMessage(messages.customPlaceholder)"
                wrapper-class="flex-1"
            />
            <Button type="base" size="sm" :disabled="!newOptionText.trim()" @click="addCustomOption">
                <PlusIcon />
                {{ formatMessage(messages.addOption) }}
            </Button>
        </form>
    </Card>
</template>
