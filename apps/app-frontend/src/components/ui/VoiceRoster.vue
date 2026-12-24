<script setup lang="ts">
import { computed } from 'vue'

import type { Roster } from '../../voice-overlay/roster'
import { defaultPlacement, type Placement, placementStyle } from '../../voice-overlay/settings'

const props = defineProps<Roster & { placement?: Placement }>()
const right = computed(() => (props.placement ?? defaultPlacement).x > 50)

const colors = ['blue', 'purple', 'green', 'orange', 'pink'] as const
function avatarColor(name: string) {
    const hash = Array.from(name).reduce((value, char) => (value * 31 + char.charCodeAt(0)) | 0, 0)
    return `var(--color-${colors[Math.abs(hash) % colors.length]}-800)`
}
</script>

<template>
    <div
        class="light-properties pointer-events-none absolute box-border flex w-max max-w-full flex-col gap-[9px] p-1 font-sans text-[13px] font-semibold leading-4 text-white"
        :class="right ? 'items-end' : 'items-start'"
        :style="placementStyle(placement ?? defaultPlacement)"
    >
        <div
            v-for="member in members"
            :key="member.id"
            class="flex w-full items-center gap-2 drop-shadow-sm transition-opacity ease-out motion-reduce:transition-none"
            :class="[
                right && 'flex-row-reverse',
                member.speaking ? 'opacity-100 duration-150' : 'opacity-50 duration-300',
            ]"
        >
            <span
                class="grid size-[29px] shrink-0 place-items-center rounded-full ring-2 transition-shadow duration-150"
                :class="member.speaking ? 'ring-[var(--color-blue-300)]' : 'ring-black/35'"
                :style="{ backgroundColor: avatarColor(member.name) }"
            >
                {{ Array.from(member.name)[0] }}
            </span>
            <span
                class="flex min-w-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 transition-colors duration-150"
                :class="[
                    right && 'flex-row-reverse',
                    member.speaking ? 'bg-[var(--color-blue-950)]' : 'bg-black/65',
                ]"
            >
                <bdi class="truncate">{{ member.name }}</bdi>
                <svg
                    v-if="member.muted || member.speaking"
                    class="size-4 shrink-0"
                    :class="
                        member.muted
                            ? 'text-[var(--color-red-300)]'
                            : 'text-[var(--color-blue-300)]'
                    "
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    aria-hidden="true"
                >
                    <path
                        v-if="member.muted"
                        d="M2 2l20 20M9 9v2a3 3 0 0 0 4.5 2.6M15 9V5a3 3 0 0 0-5.7-1.25M5 10v1a7 7 0 0 0 12 5M19 12v-2M12 18v4M9 22h6"
                    />
                    <g v-else class="voice-wave">
                        <path d="M3 6v12" />
                        <path d="M9 3v18" />
                        <path d="M15 4v16" />
                        <path d="M21 7v10" />
                    </g>
                </svg>
            </span>
        </div>
        <span v-if="extra" class="rounded-full bg-black/65 px-2 py-1">+{{ extra }}</span>
    </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .voice-wave path {
        transform-origin: center;
        animation: speak 720ms ease-in-out infinite;
    }

    .voice-wave path:nth-child(2) {
        animation-delay: -180ms;
    }

    .voice-wave path:nth-child(3) {
        animation-delay: -340ms;
    }

    .voice-wave path:nth-child(4) {
        animation-delay: -500ms;
    }
}

@keyframes speak {
    0%,
    100% {
        transform: scaleY(0.3);
    }
    30% {
        transform: scaleY(1);
    }
    60% {
        transform: scaleY(0.45);
    }
    80% {
        transform: scaleY(0.75);
    }
}
</style>
