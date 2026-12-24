<script setup lang="ts">
import { SettingsIcon } from '@modrinth/assets'
import { Button, commonMessages, PopoutMenu, Toggle, useVIntl } from '@modrinth/ui'
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { voiceLobbyMessages as messages } from '@/helpers/voice-lobby'
import { defaultPlacement, type OverlaySettings, placementStyle } from '@/voice-overlay/settings'

const settings = defineModel<OverlaySettings>({ required: true })
const { formatMessage } = useVIntl()
const open = ref(false)
const marker = ref<HTMLElement>()
const filters = ['hideSelf', 'hideBot'] as const
let grabX = 0
let grabY = 0

// The lobby stays mounted in the background, but its portalled menu must close.
watch(useRouter().currentRoute, () => {
    open.value = false
})

function move(x: number, y: number) {
    const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)))
    const next = { ...settings.value, x: clamp(x), y: clamp(y) }
    if (next.x !== settings.value.x || next.y !== settings.value.y) settings.value = next
}

function point(event: PointerEvent) {
    const screen = event.currentTarget as HTMLElement
    if (!marker.value || !event.isPrimary) return
    const bounds = marker.value.getBoundingClientRect()
    if (event.type === 'pointerdown') {
        if (event.button !== 0) return
        screen.setPointerCapture(event.pointerId)
        const grabbed = marker.value.contains(event.target as Node)
        grabX = grabbed ? event.clientX - bounds.left : bounds.width / 2
        grabY = grabbed ? event.clientY - bounds.top : bounds.height / 2
    } else if (!screen.hasPointerCapture(event.pointerId)) return

    const rect = screen.getBoundingClientRect()
    move(
        ((event.clientX - rect.left - grabX) * 100) / (rect.width - bounds.width),
        ((event.clientY - rect.top - grabY) * 100) / (rect.height - bounds.height),
    )
}
</script>

<template>
    <PopoutMenu
        v-model:open="open"
        :content-attrs="{ 'aria-label': formatMessage(messages.overlaySettings) }"
    >
        <template #trigger>
            <Button
                icon-only
                :label="formatMessage(messages.overlaySettings)"
                :title="formatMessage(messages.overlaySettings)"
            >
                <SettingsIcon />
            </Button>
        </template>
        <template #menu>
            <div class="flex w-64 flex-col gap-3 p-3 text-sm">
                <div v-for="key in filters" :key="key" class="flex items-center justify-between">
                    <label :for="'overlay-' + key" class="cursor-pointer">
                        {{ formatMessage(messages[key]) }}
                    </label>
                    <Toggle
                        :id="'overlay-' + key"
                        small
                        :model-value="settings[key]"
                        @update:model-value="settings = { ...settings, [key]: $event }"
                    />
                </div>
                <div
                    class="flex flex-col gap-2 border-0 border-t border-solid border-surface-4 pt-2"
                >
                    <div class="flex items-center justify-between">
                        <span>{{ formatMessage(messages.position) }}</span>
                        <Button
                            type="quiet"
                            size="sm"
                            @click="move(defaultPlacement.x, defaultPlacement.y)"
                        >
                            {{ formatMessage(commonMessages.resetButton) }}
                        </Button>
                    </div>
                    <button
                        type="button"
                        class="relative aspect-video w-full cursor-crosshair touch-none rounded-lg border-0 bg-surface-2 p-0 ring-1 ring-inset ring-surface-4 focus-visible:ring-brand"
                        :aria-label="formatMessage(messages.position)"
                        aria-describedby="overlay-position-hint"
                        @pointerdown="point"
                        @pointermove="point"
                        @keydown.left.prevent="move(settings.x - 1, settings.y)"
                        @keydown.right.prevent="move(settings.x + 1, settings.y)"
                        @keydown.up.prevent="move(settings.x, settings.y - 1)"
                        @keydown.down.prevent="move(settings.x, settings.y + 1)"
                    >
                        <span
                            ref="marker"
                            aria-hidden="true"
                            class="absolute flex cursor-grab flex-col gap-1 p-1.5 active:cursor-grabbing"
                            :class="settings.x > 50 && 'items-end'"
                            :style="placementStyle(settings)"
                        >
                            <span
                                v-for="i in 3"
                                :key="i"
                                class="flex items-center gap-1"
                                :class="[
                                    settings.x > 50 && 'flex-row-reverse',
                                    i === 2 ? 'text-brand' : 'text-secondary opacity-60',
                                ]"
                            >
                                <span class="size-1.5 rounded-full bg-current" />
                                <span
                                    class="h-1 rounded-full bg-current"
                                    :class="i === 3 ? 'w-3' : 'w-5'"
                                />
                            </span>
                        </span>
                    </button>
                    <span id="overlay-position-hint" class="text-xs text-secondary">
                        {{ formatMessage(messages.positionHint) }}
                    </span>
                </div>
            </div>
        </template>
    </PopoutMenu>
</template>
