import { invoke } from '@tauri-apps/api/core'
import { platform } from '@tauri-apps/plugin-os'
import { onBeforeUnmount, type Ref, ref, watch } from 'vue'

import { voiceOrigin } from '@/helpers/desktop-lyrics'
import type { VoiceStatus } from '@/helpers/voice-lobby'

import { parseRoster, type Roster } from './roster'
import { parseSettings } from './settings'

const preference = 'ysumc.voice.overlay'
const settingsKey = 'ysumc.voice.overlay.settings'
type Mode = 'off' | 'channel' | 'speakers'
let pending = Promise.resolve()

export function useVoiceOverlay(
    frame: Ref<HTMLIFrameElement | undefined>,
    active: () => boolean,
    handleError: (error: unknown) => void,
    onStatus: (status: VoiceStatus) => void,
) {
    const supported = platform() === 'windows'
    const saved = localStorage.getItem(preference)
    const mode = ref<Mode>(saved === 'channel' || saved === 'speakers' ? saved : 'off')
    const settings = ref(parseSettings(localStorage.getItem(settingsKey)))
    const unavailable = ref(false)
    let port: MessagePort | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let latest: Roster | null = null
    let loaded = false
    let hadCall = false

    function update(frame: Roster | null) {
        if (!frame && !latest) return
        latest = frame
        const { x, y } = settings.value
        const roster = frame && { ...frame, placement: { x, y } }
        pending = pending.then(() => invoke<void>('voice_overlay', { roster })).catch(handleError)
    }

    function closePort() {
        clearTimeout(timer)
        port?.postMessage({ type: 'disconnect' })
        port?.close()
        port = undefined
        unavailable.value = false
        update(null)
    }

    function disconnect() {
        closePort()
        hadCall = false
        onStatus('offline')
    }

    function connect() {
        // A change of overlay mode replaces the port, not the call.
        closePort()
        const target = frame.value?.contentWindow
        loaded = active() && !!target
        if (!loaded || !target) return disconnect()
        const showRoster = supported && mode.value !== 'off'
        const { port1, port2 } = new MessageChannel()
        port = port1
        const timeout = () => {
            if (port !== port1) return
            clearTimeout(timer)
            unavailable.value = showRoster
            // A suspended renderer can miss heartbeats while its audio stream is healthy.
            // Only an explicit leave or teardown should end a confirmed call.
            if (hadCall) onStatus('unknown')
            update(null)
            // Accept a late heartbeat, then renew just the status port if still silent.
            timer = setTimeout(connect, 30000)
        }
        timer = setTimeout(timeout, 12000)
        port1.onmessageerror = timeout
        port1.onmessage = ({ data }) => {
            if (port !== port1 || !active() || data?.type !== 'roster') return
            const { status } = data
            if (status !== 'connected' && status !== 'muted' && status !== 'offline') {
                timeout()
                return
            }
            clearTimeout(timer)
            timer = setTimeout(timeout, 15000)
            unavailable.value = false
            hadCall = status !== 'offline'
            onStatus(status)
            if (showRoster) update(hadCall ? parseRoster(data.frame) : null)
        }
        const { hideSelf, hideBot } = settings.value
        target.postMessage(
            showRoster
                ? {
                      type: 'ysumcl.overlay.connect',
                      version: 2,
                      mode: mode.value,
                      hideSelf,
                      hideBot,
                  }
                : { type: 'ysumcl.overlay.connect', version: 2, mode: 'off' },
            voiceOrigin,
            [port2],
        )
    }

    watch(mode, (value) => {
        localStorage.setItem(preference, value)
        if (loaded) connect()
    })
    watch(settings, (next, prev) => {
        localStorage.setItem(settingsKey, JSON.stringify(next))
        const { hideSelf, hideBot, x, y } = next
        if (
            supported &&
            mode.value !== 'off' &&
            (hideSelf !== prev.hideSelf || hideBot !== prev.hideBot)
        ) {
            port?.postMessage({ type: 'filters', hideSelf, hideBot })
        }
        if (latest && (x !== prev.x || y !== prev.y)) update(latest)
    })
    watch(active, (open) => {
        if (!open) {
            loaded = false
            disconnect()
        }
    })
    window.addEventListener('pagehide', disconnect)
    onBeforeUnmount(() => {
        window.removeEventListener('pagehide', disconnect)
        disconnect()
    })
    return { mode, settings, supported, unavailable, connect }
}
