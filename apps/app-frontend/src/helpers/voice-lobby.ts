import { defineMessages } from '@modrinth/ui'
import { type Ref, shallowRef, watch } from 'vue'
import { type RouteLocationNormalizedLoaded, useRouter } from 'vue-router'

import type { MinecraftAccount } from './minecraft-account'

export const lyricsMessages = defineMessages({
    web: { id: 'ysumc.voice-lobby.lyrics.web', defaultMessage: 'Web' },
    desktop: { id: 'ysumc.voice-lobby.lyrics.desktop', defaultMessage: 'Desktop' },
    settings: { id: 'ysumc.voice-lobby.lyrics.settings', defaultMessage: 'Lyric settings' },
    lock: { id: 'ysumc.voice-lobby.lyrics.lock', defaultMessage: 'Lock and click through' },
    close: { id: 'ysumc.voice-lobby.lyrics.close', defaultMessage: 'Close lyrics' },
    bigger: { id: 'ysumc.voice-lobby.lyrics.bigger', defaultMessage: 'Increase font size' },
    smaller: { id: 'ysumc.voice-lobby.lyrics.smaller', defaultMessage: 'Decrease font size' },
    font: { id: 'ysumc.voice-lobby.lyrics.font', defaultMessage: 'Font' },
    sans: { id: 'ysumc.voice-lobby.lyrics.sans', defaultMessage: 'Sans' },
    serif: { id: 'ysumc.voice-lobby.lyrics.serif', defaultMessage: 'Serif' },
    rounded: { id: 'ysumc.voice-lobby.lyrics.rounded', defaultMessage: 'Round' },
    color: { id: 'ysumc.voice-lobby.lyrics.color', defaultMessage: 'Color' },
    opacity: { id: 'ysumc.voice-lobby.lyrics.opacity', defaultMessage: 'Opacity' },
    blur: { id: 'ysumc.voice-lobby.lyrics.blur', defaultMessage: 'Background blur' },
    off: { id: 'ysumc.voice-lobby.lyrics.off', defaultMessage: 'Off' },
    light: { id: 'ysumc.voice-lobby.lyrics.light', defaultMessage: 'Light' },
    strong: { id: 'ysumc.voice-lobby.lyrics.strong', defaultMessage: 'Strong' },
    shadow: { id: 'ysumc.voice-lobby.lyrics.shadow', defaultMessage: 'Text shadow' },
    stroke: { id: 'ysumc.voice-lobby.lyrics.stroke', defaultMessage: 'Outline' },
    bilingual: { id: 'ysumc.voice-lobby.lyrics.bilingual', defaultMessage: 'Show translation' },
    size: { id: 'ysumc.voice-lobby.lyrics.size', defaultMessage: 'Font size' },
    dual: { id: 'ysumc.voice-lobby.lyrics.dual', defaultMessage: 'Two lines' },
    single: { id: 'ysumc.voice-lobby.lyrics.single', defaultMessage: 'One line' },
    drag: { id: 'ysumc.voice-lobby.lyrics.drag', defaultMessage: 'Drag to move lyrics' },
    reset: { id: 'ysumc.voice-lobby.lyrics.reset', defaultMessage: 'Reset' },
    idle: { id: 'ysumc.voice-lobby.lyrics.idle', defaultMessage: 'Waiting for music' },
})

export const voiceLobbyMessages = defineMessages({
    overlay: { id: 'ysumc.voice-lobby.overlay', defaultMessage: 'Voice overlay' },
    overlayOff: { id: 'ysumc.voice-lobby.overlay.off', defaultMessage: 'Off' },
    channel: { id: 'ysumc.voice-lobby.overlay.channel', defaultMessage: 'Channel peers' },
    speakers: { id: 'ysumc.voice-lobby.overlay.speakers', defaultMessage: 'Speakers only' },
    overlaySettings: {
        id: 'ysumc.voice-lobby.overlay.settings',
        defaultMessage: 'Overlay settings',
    },
    hideSelf: { id: 'ysumc.voice-lobby.overlay.hide-self', defaultMessage: 'Hide myself' },
    hideBot: { id: 'ysumc.voice-lobby.overlay.hide-bot', defaultMessage: 'Hide music bot' },
    position: { id: 'ysumc.voice-lobby.overlay.position', defaultMessage: 'Overlay position' },
    positionHint: {
        id: 'ysumc.voice-lobby.overlay.position-hint',
        defaultMessage: 'Click, drag or use the arrow keys to move the overlay.',
    },
    overlayHint: {
        id: 'ysumc.voice-lobby.overlay.hint',
        defaultMessage: 'The voice overlay stays on your primary display when you switch apps.',
    },
    overlayUnavailable: {
        id: 'ysumc.voice-lobby.overlay.unavailable',
        defaultMessage: 'Overlay unavailable. Refresh the lobby to reconnect.',
    },
    title: { id: 'app.navigation.voice-lobby', defaultMessage: 'Voice lobby' },
    connected: { id: 'ysumc.voice-lobby.connected', defaultMessage: 'Voice lobby · Connected' },
    muted: { id: 'ysumc.voice-lobby.muted', defaultMessage: 'Voice lobby · Microphone muted' },
    unknown: {
        id: 'ysumc.voice-lobby.unknown',
        defaultMessage: 'Voice lobby · Connection status unavailable',
    },
    background: {
        id: 'ysumc.voice-lobby.background',
        defaultMessage: 'Voice lobby is open in the background',
    },
    keepAlive: {
        id: 'ysumc.voice-lobby.keep-alive',
        defaultMessage: 'Voice chat stays connected when you switch pages.',
    },
    close: { id: 'ysumc.voice-lobby.close', defaultMessage: 'Close lobby' },
    unavailable: {
        id: 'ysumc.voice-lobby.unavailable',
        defaultMessage: 'Could not open the voice lobby. Try again or open it in your browser.',
    },
})

export type VoiceStatus = 'offline' | 'connected' | 'muted' | 'unknown'

// Keep the named outlet at the same DOM location. Moving a live iframe
// (including via KeepAlive) reloads its document and drops the call.
export function useVoiceLobby(
    account: Readonly<Ref<MinecraftAccount | null>>,
    enabled: Readonly<Ref<boolean>>,
) {
    const router = useRouter()
    const voiceRoute = shallowRef<RouteLocationNormalizedLoaded>()
    const voiceStatus = shallowRef<VoiceStatus>('offline')

    function closeVoiceLobby() {
        voiceStatus.value = 'offline'
        voiceRoute.value = undefined
        if (router.currentRoute.value.name === 'VoiceLobby') void router.replace('/')
    }

    watch(
        [router.currentRoute, () => account.value?.account_id, enabled],
        ([route, id, visible], [, previousId]) => {
            // Removing the only entry point must also release a background microphone.
            if (!visible || (previousId && previousId !== id)) {
                closeVoiceLobby()
            } else if (id && route.name === 'VoiceLobby') {
                voiceRoute.value = route
            }
        },
        { immediate: true, flush: 'sync' },
    )

    return { voiceRoute, voiceStatus, closeVoiceLobby }
}
