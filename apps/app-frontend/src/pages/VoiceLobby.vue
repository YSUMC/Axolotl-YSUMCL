<script setup lang="ts">
import { ExternalIcon, RefreshCwIcon, SpinnerIcon, XIcon } from '@modrinth/assets'
import { Button, commonMessages, injectNotificationManager, useVIntl } from '@modrinth/ui'
import { invoke } from '@tauri-apps/api/core'
import { openUrl } from '@tauri-apps/plugin-opener'
import { onBeforeMount, onBeforeUnmount, ref } from 'vue'

import HeadlessSelect from '@/components/ui/headless/HeadlessSelect.vue'
import VoiceOverlaySettings from '@/components/ui/VoiceOverlaySettings.vue'
import { useDesktopLyrics, voiceOrigin as origin } from '@/helpers/desktop-lyrics'
import type { LyricsLabels } from '@/helpers/lyrics'
import type { MinecraftAccount } from '@/helpers/minecraft-account'
import {
    lyricsMessages,
    voiceLobbyMessages as messages,
    type VoiceStatus,
} from '@/helpers/voice-lobby'
import { useVoiceOverlay } from '@/voice-overlay/use-voice-overlay'

const props = defineProps<{ account: MinecraftAccount }>()
const emit = defineEmits<{ close: []; voiceStatus: [status: VoiceStatus] }>()
const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const frame = ref<HTMLIFrameElement>()
const revision = ref(0)
const status = ref<'loading' | 'open' | 'failed'>('loading')
const {
    mode,
    settings,
    supported,
    unavailable,
    connect: connectOverlay,
} = useVoiceOverlay(
    frame,
    () => status.value === 'open',
    handleError,
    (value) => emit('voiceStatus', value),
)
const connectLyrics = useDesktopLyrics(
    frame,
    () => status.value === 'open',
    () =>
        Object.fromEntries(
            Object.entries(lyricsMessages).map(([key, message]) => [key, formatMessage(message)]),
        ) as LyricsLabels,
    handleError,
)
let port: MessagePort | undefined
let timer: ReturnType<typeof setTimeout> | undefined

function disconnect() {
    clearTimeout(timer)
    port?.close()
    port = undefined
}

function fail() {
    disconnect()
    status.value = 'failed'
}

function start() {
    disconnect()
    status.value = 'loading'
    revision.value++
    timer = setTimeout(fail, 20000)
}

function connect(event: Event) {
    if (status.value === 'open' && event.target === frame.value) {
        connectOverlay()
        return connectLyrics()
    }
    const target = frame.value?.contentWindow
    if (event.target !== frame.value || !target || port || status.value !== 'loading') return
    const { port1, port2 } = new MessageChannel()
    port = port1
    const { account_id: accountId, profile } = props.account
    let step = 'ready'
    port1.onmessageerror = () => {
        if (port1 === port) fail()
    }
    port1.onmessage = async ({ data }) => {
        if (port1 !== port || props.account.account_id !== accountId) return
        if (step === 'ready' && data?.type === 'ready') {
            step = 'challenge'
            port1.postMessage({
                type: 'profile',
                id: profile.id.replaceAll('-', ''),
                name: profile.name,
            })
        } else if (
            step === 'challenge' &&
            data?.type === 'challenge' &&
            typeof data.nonce === 'string' &&
            /^[a-f0-9]{30}$/.test(data.nonce)
        ) {
            step = 'verifying'
            const verified = await invoke<boolean>('voice_lobby', {
                accountId,
                nonce: data.nonce,
            }).catch(() => false)
            if (port1 !== port || props.account.account_id !== accountId) return
            if (!verified) return fail()
            step = 'authenticated'
            port1.postMessage({ type: 'verified' })
        } else if (step === 'authenticated' && data?.type === 'authenticated') {
            disconnect()
            status.value = 'open'
        } else {
            fail()
        }
    }
    // Only the exact HTTPS origin receives the port. The ticket and cookies
    // stay inside the iframe, and the game token stays in the native process.
    target.postMessage('ysumc.voice.connect', origin, [port2])
}

onBeforeMount(start)
onBeforeUnmount(disconnect)
</script>

<template>
    <main class="box-border flex h-[calc(100vh_-_var(--top-bar-height))] flex-col gap-4 p-4">
        <header class="flex flex-wrap items-center justify-between gap-3">
            <div>
                <h1 class="ysumc-heading m-0 text-2xl">{{ formatMessage(messages.title) }}</h1>
                <p v-if="status === 'open'" class="m-0 mt-1 text-sm text-secondary">
                    {{
                        formatMessage(
                            unavailable
                                ? messages.overlayUnavailable
                                : mode !== 'off' && supported
                                  ? messages.overlayHint
                                  : messages.keepAlive,
                        )
                    }}
                </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <div v-if="supported && status === 'open'" class="flex items-center gap-2">
                    <span class="shrink-0 text-sm text-secondary">{{
                        formatMessage(messages.overlay)
                    }}</span>
                    <div class="w-36">
                        <HeadlessSelect
                            v-model="mode"
                            :name="formatMessage(messages.overlay)"
                            :options="[
                                { value: 'off', label: formatMessage(messages.overlayOff) },
                                { value: 'channel', label: formatMessage(messages.channel) },
                                { value: 'speakers', label: formatMessage(messages.speakers) },
                            ]"
                        />
                    </div>
                    <VoiceOverlaySettings v-model="settings" />
                </div>
                <Button v-if="status === 'open'" @click="start">
                    <RefreshCwIcon /> {{ formatMessage(commonMessages.refreshButton) }}
                </Button>
                <Button @click="openUrl(origin + '/').catch(handleError)">
                    <ExternalIcon /> {{ formatMessage(commonMessages.openInBrowserButton) }}
                </Button>
                <Button @click="emit('close')">
                    <XIcon /> {{ formatMessage(messages.close) }}
                </Button>
            </div>
        </header>
        <div
            v-if="status === 'failed'"
            class="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-surface-2"
        >
            <p role="alert" class="m-0">{{ formatMessage(messages.unavailable) }}</p>
            <Button @click="start">{{ formatMessage(commonMessages.retryButton) }}</Button>
        </div>
        <template v-else>
            <div
                v-if="status === 'loading'"
                role="status"
                class="flex flex-1 items-center justify-center gap-2 bg-surface-2 text-secondary"
            >
                <SpinnerIcon class="size-5 animate-spin" aria-hidden="true" />
                {{ formatMessage(commonMessages.loadingLabel) }}
            </div>
            <iframe
                v-show="status === 'open'"
                :key="revision"
                ref="frame"
                :src="origin + '/auth/launcher/embed'"
                :title="formatMessage(messages.title)"
                allow="microphone 'src'; autoplay 'src'; fullscreen 'src'"
                sandbox="allow-scripts allow-same-origin allow-forms"
                referrerpolicy="no-referrer"
                class="min-h-0 w-full flex-1 border-0 bg-surface-2"
                @load="connect"
                @error="fail"
            />
        </template>
    </main>
</template>
