<script setup lang="ts">
import { RotateCounterClockwiseIcon, ShieldAlertIcon, XIcon } from '@modrinth/assets'
import { Admonition, Button, defineMessages, NewModal, useVIntl } from '@modrinth/ui'
import { onMounted, onUnmounted, ref, watch } from 'vue'

import blueBallSprite from '@/assets/axolotl-balls/blueball.png?inline'
import cyanBallSprite from '@/assets/axolotl-balls/cyanball.png?inline'
import pinkBallSprite from '@/assets/axolotl-balls/pinkball.png?inline'
import redBallSprite from '@/assets/axolotl-balls/redball.png?inline'
import superBallSprite from '@/assets/axolotl-balls/superball.png?inline'
import yellowBallSprite from '@/assets/axolotl-balls/yellowball.png?inline'
import axolotlSprite from '@/assets/axolotl-run/axolotl.webp?inline'
import { useToyboxPranks } from '@/store/toybox'

const { formatMessage } = useVIntl()
const pranks = useToyboxPranks()

const messages = defineMessages({
    panicStop: {
        id: 'app.toybox.overlay.panic-stop',
        defaultMessage: 'Prank active — Restore normal (Esc)',
    },
    epilepsyTitle: {
        id: 'app.toybox.overlay.epilepsy.title',
        defaultMessage: 'Photosensitive epilepsy warning',
    },
    epilepsyHeader: {
        id: 'app.toybox.overlay.epilepsy.header',
        defaultMessage: 'Rapid flashing & intense color changes ahead',
    },
    epilepsyBody: {
        id: 'app.toybox.overlay.epilepsy.body',
        defaultMessage:
            'This prank rapidly cycles the entire launcher through high-saturation rainbow colors. If you have photosensitive epilepsy or discomfort with flashing visuals, cancel now. You can press Esc or click the top restore bar at any moment to stop immediately.',
    },
    epilepsyCancel: { id: 'app.toybox.overlay.epilepsy.cancel', defaultMessage: 'Cancel' },
    epilepsyConfirm: {
        id: 'app.toybox.overlay.epilepsy.confirm',
        defaultMessage: 'I understand, start color chaos',
    },
    creeperHiss: { id: 'app.toybox.overlay.creeper.hiss', defaultMessage: 'Ssssss… {seconds}' },
    youDiedTitle: { id: 'app.toybox.overlay.creeper.died', defaultMessage: 'You Died!' },
    youDiedReason: {
        id: 'app.toybox.overlay.creeper.reason',
        defaultMessage: 'Player was blown up by the Big Red Button',
    },
    respawnButton: { id: 'app.toybox.overlay.creeper.respawn', defaultMessage: 'Respawn' },
    fakeCrashHeading: {
        id: 'app.toybox.overlay.fake-crash.heading',
        defaultMessage: 'Your launcher ran into too much curiosity and needs a dramatic pause.',
    },
    fakeCrashDetail: {
        id: 'app.toybox.overlay.fake-crash.detail',
        defaultMessage:
            'Replacing all your diamonds with dirt blocks… 99% complete (Error code: BIG_RED_BUTTON_OVERFLOW)',
    },
    fakeCrashSafe: {
        id: 'app.toybox.overlay.fake-crash.safe',
        defaultMessage:
            '100% prank! Your worlds, mods, and diamonds are untouched. Click anywhere or press Esc to return.',
    },
})

const discoModal = ref<InstanceType<typeof NewModal> | null>(null)
const creeperSeconds = ref(3)
const creeperExploding = ref(false)
let creeperInterval: ReturnType<typeof window.setInterval> | undefined
let creeperBoomTimeout: ReturnType<typeof window.setTimeout> | undefined

// ── Axolotl Invasion physics ────────────────────────────────────────────────
interface SwimmingAxolotl {
    id: number
    sprite: string
    x: number
    y: number
    vx: number
    vy: number
    size: number
}

interface HeartBurst {
    id: number
    x: number
    y: number
}

const AXOLOTL_SPRITES = [
    axolotlSprite,
    pinkBallSprite,
    cyanBallSprite,
    blueBallSprite,
    yellowBallSprite,
    redBallSprite,
    superBallSprite,
]

const swimmers = ref<SwimmingAxolotl[]>([])
const hearts = ref<HeartBurst[]>([])
let swimFrameId: number | undefined
let heartSeq = 0

function startAxolotlInvasion() {
    const width = Math.max(window.innerWidth, 480)
    const height = Math.max(window.innerHeight, 360)
    swimmers.value = Array.from({ length: 16 }, (_, idx) => {
        const size = 46 + (idx % 4) * 10
        const speedX = (1.6 + Math.random() * 2.4) * (Math.random() < 0.5 ? 1 : -1)
        const speedY = (1.2 + Math.random() * 2.0) * (Math.random() < 0.5 ? 1 : -1)
        return {
            id: idx,
            sprite: AXOLOTL_SPRITES[idx % AXOLOTL_SPRITES.length],
            x: Math.random() * (width - size),
            y: 60 + Math.random() * Math.max(80, height - size - 80),
            vx: speedX,
            vy: speedY,
            size,
        }
    })

    const step = () => {
        if (!pranks.axolotlInvasion) return
        const maxW = window.innerWidth
        const maxH = window.innerHeight
        for (const item of swimmers.value) {
            item.x += item.vx
            item.y += item.vy
            if (item.x <= 0) {
                item.x = 0
                item.vx = Math.abs(item.vx)
            } else if (item.x + item.size >= maxW) {
                item.x = maxW - item.size
                item.vx = -Math.abs(item.vx)
            }
            if (item.y <= 0) {
                item.y = 0
                item.vy = Math.abs(item.vy)
            } else if (item.y + item.size >= maxH) {
                item.y = maxH - item.size
                item.vy = -Math.abs(item.vy)
            }
        }
        swimFrameId = window.requestAnimationFrame(step)
    }
    swimFrameId = window.requestAnimationFrame(step)
}

function stopAxolotlInvasion() {
    if (swimFrameId !== undefined) {
        window.cancelAnimationFrame(swimFrameId)
        swimFrameId = undefined
    }
    swimmers.value = []
    hearts.value = []
}

function petSwimmer(swimmer: SwimmingAxolotl) {
    swimmer.vx = Math.max(-7, Math.min(7, swimmer.vx * -1.25))
    swimmer.vy = Math.max(-6, Math.min(6, (Math.random() - 0.5) * 6))
    const id = ++heartSeq
    hearts.value = [
        ...hearts.value.slice(-14),
        { id, x: swimmer.x + swimmer.size / 2, y: swimmer.y },
    ]
    window.setTimeout(() => {
        hearts.value = hearts.value.filter((item) => item.id !== id)
    }, 800)
}

// ── Synthesized Creeper sounds (gracefully silent if audio blocked) ─────────
function playNoiseBurst(durationSec: number, lowpassHz: number, gainPeak: number) {
    try {
        const AudioCtor = window.AudioContext
        if (!AudioCtor) return
        const ctx = new AudioCtor()
        const sampleCount = Math.floor(ctx.sampleRate * durationSec)
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < sampleCount; i++) {
            data[i] = Math.random() * 2 - 1
        }
        const source = ctx.createBufferSource()
        source.buffer = buffer
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = lowpassHz
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(gainPeak, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec)
        source.connect(filter)
        filter.connect(gain)
        gain.connect(ctx.destination)
        source.start()
        window.setTimeout(() => void ctx.close().catch(() => {}), durationSec * 1000 + 100)
    } catch {
        // Ignore audio errors.
    }
}

function clearCreeperTimers() {
    if (creeperInterval) {
        window.clearInterval(creeperInterval)
        creeperInterval = undefined
    }
    if (creeperBoomTimeout) {
        window.clearTimeout(creeperBoomTimeout)
        creeperBoomTimeout = undefined
    }
    creeperExploding.value = false
    document.body.classList.remove('toybox-creeper-shake')
}

// ── Body class synchronization ──────────────────────────────────────────────
function syncBodyClasses() {
    document.body.classList.toggle('toybox-spin', pranks.spinning)
    document.body.classList.toggle('toybox-disco', pranks.disco)
    document.body.classList.toggle('toybox-dinnerbone', pranks.dinnerbone)
}

watch(
    () => [pranks.spinning, pranks.disco, pranks.dinnerbone],
    () => syncBodyClasses(),
    { immediate: true },
)

watch(
    () => pranks.discoWarningOpen,
    (open) => {
        if (open) {
            discoModal.value?.show()
        } else {
            discoModal.value?.hide()
        }
    },
)

watch(
    () => pranks.axolotlInvasion,
    (active) => {
        if (active) startAxolotlInvasion()
        else stopAxolotlInvasion()
    },
)

watch(
    () => pranks.creeperPhase,
    (phase) => {
        clearCreeperTimers()
        if (phase !== 'countdown') return
        creeperSeconds.value = 3
        playNoiseBurst(0.9, 3200, 0.08)

        creeperInterval = window.setInterval(() => {
            creeperSeconds.value -= 1
            if (creeperSeconds.value <= 0) {
                if (creeperInterval) window.clearInterval(creeperInterval)
                creeperInterval = undefined
                creeperExploding.value = true
                document.body.classList.add('toybox-creeper-shake')
                playNoiseBurst(0.65, 380, 0.25)
                creeperBoomTimeout = window.setTimeout(() => {
                    creeperExploding.value = false
                    document.body.classList.remove('toybox-creeper-shake')
                    if (pranks.creeperPhase === 'countdown') {
                        pranks.setCreeperPhase('exploded')
                    }
                }, 420)
            }
        }, 850)
    },
)

function handleGlobalEsc(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    if (pranks.discoWarningOpen) {
        pranks.cancelDiscoMode()
        return
    }
    if (pranks.hasActiveVisualPrank) {
        event.preventDefault()
        event.stopPropagation()
        pranks.stopAllPranks()
    }
}

onMounted(() => {
    window.addEventListener('keydown', handleGlobalEsc, true)
})

onUnmounted(() => {
    window.removeEventListener('keydown', handleGlobalEsc, true)
    clearCreeperTimers()
    stopAxolotlInvasion()
    document.body.classList.remove('toybox-spin', 'toybox-disco', 'toybox-dinnerbone')
})
</script>

<template>
    <Teleport to="body">
        <!-- Always-upright emergency restore pill -->
        <div
            v-if="pranks.hasActiveVisualPrank"
            class="fixed left-1/2 top-3 z-[400] -translate-x-1/2"
        >
            <button
                type="button"
                class="flex cursor-pointer items-center gap-2 rounded-full border border-solid border-white/35 bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-xl transition-transform hover:scale-105 hover:bg-red-500"
                @click="pranks.stopAllPranks()"
            >
                <RotateCounterClockwiseIcon class="size-4" />
                <span>{{ formatMessage(messages.panicStop) }}</span>
            </button>
        </div>

        <!-- Axolotl Invasion layer -->
        <div
            v-if="pranks.axolotlInvasion"
            class="pointer-events-none fixed inset-0 z-[320] overflow-hidden"
        >
            <button
                v-for="item in swimmers"
                :key="item.id"
                type="button"
                class="pointer-events-auto absolute cursor-pointer border-0 bg-transparent p-0"
                :style="{
                    width: `${item.size}px`,
                    height: `${item.size}px`,
                    transform: `translate(${item.x}px, ${item.y}px) scaleX(${item.vx < 0 ? -1 : 1})`,
                }"
                @click="petSwimmer(item)"
            >
                <img
                    :src="item.sprite"
                    alt=""
                    class="size-full object-contain drop-shadow-md"
                    draggable="false"
                />
            </button>
            <span
                v-for="heart in hearts"
                :key="heart.id"
                class="toybox-heart-float fixed text-xl"
                :style="{ left: `${heart.x}px`, top: `${heart.y}px` }"
            >
                ❤️
            </span>
        </div>

        <!-- Creeper Ambush Countdown -->
        <div
            v-if="pranks.creeperPhase === 'countdown'"
            class="pointer-events-none fixed inset-0 z-[360] flex flex-col items-center justify-center"
            :class="creeperExploding ? 'bg-white/90' : 'bg-black/35'"
        >
            <div
                class="creeper-swell flex flex-col items-center gap-3 rounded-2xl border-2 border-solid border-green bg-black/75 px-8 py-6 text-center shadow-2xl"
            >
                <svg
                    viewBox="0 0 8 8"
                    class="size-28 rounded-md shadow-lg"
                    shape-rendering="crispEdges"
                    aria-hidden="true"
                >
                    <rect width="8" height="8" fill="#4aa832" />
                    <rect x="0" y="0" width="2" height="2" fill="#3a8a26" />
                    <rect x="6" y="1" width="2" height="2" fill="#5ec243" />
                    <rect x="1" y="2" width="2" height="2" fill="#111111" />
                    <rect x="5" y="2" width="2" height="2" fill="#111111" />
                    <rect x="3" y="4" width="2" height="2" fill="#111111" />
                    <rect x="2" y="5" width="4" height="2" fill="#111111" />
                    <rect x="2" y="6" width="1" height="2" fill="#111111" />
                    <rect x="5" y="6" width="1" height="2" fill="#111111" />
                </svg>
                <span class="font-minecraft text-2xl font-bold text-white drop-shadow">
                    {{
                        formatMessage(messages.creeperHiss, {
                            seconds: Math.max(1, creeperSeconds),
                        })
                    }}
                </span>
            </div>
        </div>

        <!-- Classic Minecraft You Died screen -->
        <div
            v-if="pranks.creeperPhase === 'exploded'"
            class="fixed inset-0 z-[370] flex flex-col items-center justify-center gap-5 bg-[#450a0acc] px-6 text-center backdrop-blur-[2px]"
        >
            <h2 class="font-minecraft m-0 text-5xl font-bold text-white drop-shadow-lg">
                {{ formatMessage(messages.youDiedTitle) }}
            </h2>
            <p class="m-0 text-base text-red-100">
                {{ formatMessage(messages.youDiedReason) }}
            </p>
            <button
                type="button"
                class="mt-2 min-w-52 cursor-pointer border-2 border-solid border-neutral-300 bg-neutral-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-neutral-500"
                @click="pranks.setCreeperPhase('idle')"
            >
                {{ formatMessage(messages.respawnButton) }}
            </button>
        </div>

        <!-- Fake BSOD / Crash prank screen -->
        <div
            v-if="pranks.fakeCrash"
            class="fixed inset-0 z-[380] flex cursor-pointer flex-col justify-center bg-[#0066cc] px-12 py-10 text-white"
            @click="pranks.dismissFakeCrash()"
        >
            <div class="mx-auto flex max-w-2xl flex-col gap-5">
                <div class="text-7xl font-light leading-none">:(</div>
                <h2 class="m-0 text-2xl font-semibold leading-snug text-white">
                    {{ formatMessage(messages.fakeCrashHeading) }}
                </h2>
                <p class="m-0 font-mono text-sm leading-relaxed text-blue-100">
                    {{ formatMessage(messages.fakeCrashDetail) }}
                </p>
                <div class="h-2 w-full overflow-hidden rounded-full bg-white/25">
                    <div class="h-full w-[99%] rounded-full bg-white" />
                </div>
                <div class="flex items-center justify-between gap-4 pt-4">
                    <p class="m-0 text-xs text-blue-100">
                        {{ formatMessage(messages.fakeCrashSafe) }}
                    </p>
                    <button
                        type="button"
                        class="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-solid border-white/50 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
                        @click.stop="pranks.dismissFakeCrash()"
                    >
                        <XIcon class="size-3.5" />
                        Esc
                    </button>
                </div>
            </div>
        </div>
    </Teleport>

    <!-- Photosensitive Epilepsy Warning Modal (required before disco color chaos) -->
    <NewModal
        ref="discoModal"
        :header="formatMessage(messages.epilepsyTitle)"
        fade="warning"
        max-width="32rem"
        :on-hide="() => pranks.cancelDiscoMode()"
    >
        <div class="flex flex-col gap-4">
            <Admonition type="warning" :header="formatMessage(messages.epilepsyHeader)">
                {{ formatMessage(messages.epilepsyBody) }}
            </Admonition>
        </div>
        <template #actions>
            <div class="flex items-center justify-end gap-2">
                <Button type="base" @click="pranks.cancelDiscoMode()">
                    {{ formatMessage(messages.epilepsyCancel) }}
                </Button>
                <Button type="colored" color="red" @click="pranks.confirmDiscoMode()">
                    <ShieldAlertIcon />
                    {{ formatMessage(messages.epilepsyConfirm) }}
                </Button>
            </div>
        </template>
    </NewModal>
</template>

<style scoped>
.creeper-swell {
    animation: toybox-creeper-pulse 320ms infinite alternate ease-in-out;
}

.toybox-heart-float {
    animation: toybox-heart-rise 800ms ease-out forwards;
}

@keyframes toybox-creeper-pulse {
    from {
        transform: scale(1);
        filter: brightness(1);
    }
    to {
        transform: scale(1.12);
        filter: brightness(1.6);
    }
}

@keyframes toybox-heart-rise {
    0% {
        opacity: 1;
        transform: translate(-50%, 0) scale(0.8);
    }
    100% {
        opacity: 0;
        transform: translate(-50%, -48px) scale(1.3);
    }
}
</style>

<style>
/* Global launcher-wide prank transforms — pivot aligned to exact viewport center (50vw, 50vh) */
body.toybox-spin .app-grid-layout,
body.toybox-dinnerbone .app-grid-layout,
body.toybox-creeper-shake .app-grid-layout {
    transform-origin: 50vw 50vh;
}

body.toybox-spin .app-contents,
body.toybox-dinnerbone .app-contents,
body.toybox-creeper-shake .app-contents {
    transform-origin: calc(50vw - var(--left-bar-width)) calc(50vh - var(--top-bar-height));
}

body.toybox-spin .app-grid-layout,
body.toybox-spin .app-contents {
    animation: toybox-launcher-spin 3.2s linear infinite;
}

body.toybox-dinnerbone .app-grid-layout,
body.toybox-dinnerbone .app-contents {
    transform: rotate(180deg);
    transition: transform 450ms cubic-bezier(0.22, 1, 0.36, 1);
}

body.toybox-disco .app-grid-layout,
body.toybox-disco .app-contents {
    animation: toybox-launcher-disco 0.65s linear infinite;
}

body.toybox-creeper-shake .app-grid-layout,
body.toybox-creeper-shake .app-contents {
    animation: toybox-creeper-quake 90ms linear infinite;
}

@keyframes toybox-launcher-spin {
    from {
        transform: rotate(0deg);
    }
    to {
        transform: rotate(360deg);
    }
}

@keyframes toybox-launcher-disco {
    0% {
        filter: hue-rotate(0deg) saturate(2.1) contrast(1.08);
    }
    25% {
        filter: hue-rotate(90deg) saturate(2.4) brightness(1.12);
    }
    50% {
        filter: hue-rotate(180deg) saturate(2.2) contrast(1.1);
    }
    75% {
        filter: hue-rotate(270deg) saturate(2.5) brightness(1.08);
    }
    100% {
        filter: hue-rotate(360deg) saturate(2.1) contrast(1.08);
    }
}

@keyframes toybox-creeper-quake {
    0% {
        transform: translate(0, 0);
    }
    25% {
        transform: translate(-10px, 8px);
    }
    50% {
        transform: translate(10px, -6px);
    }
    75% {
        transform: translate(-8px, -10px);
    }
    100% {
        transform: translate(8px, 6px);
    }
}
</style>
