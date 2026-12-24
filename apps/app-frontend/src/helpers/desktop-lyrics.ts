import { invoke } from '@tauri-apps/api/core'
import { emitTo, listen, type UnlistenFn } from '@tauri-apps/api/event'
import { onBeforeUnmount, type Ref, watch } from 'vue'

import {
    type LyricsLabels,
    type LyricsOptions,
    type OverlayEvent,
    parseLyricsMessage,
    type Playback,
    type Track,
} from './lyrics'

export const voiceOrigin = 'https://vc.ysumc.net'

// Serialize teardown and creation across iframe refreshes and account changes.
let pending = Promise.resolve()

export function useDesktopLyrics(
    frame: Ref<HTMLIFrameElement | undefined>,
    active: () => boolean,
    labels: () => LyricsLabels,
    handleError: (error: unknown) => void,
) {
    let port: MessagePort | undefined
    let unlisten: UnlistenFn[] = []
    let track: Track | undefined
    let playback: Playback | undefined
    let options: LyricsOptions | undefined
    let ready = false
    let expanded = false
    let blur = 0
    let startup: ReturnType<typeof setTimeout> | undefined

    function send(data: OverlayEvent) {
        if (ready) void emitTo('desktop-lyrics', 'lyrics-update', data).catch(handleError)
    }

    function sendOptions() {
        if (options) send({ type: 'options', options, labels: labels() })
    }

    function windowState() {
        const current = port
        const enabled = !!options
        const args = { enabled, locked: options?.locked ?? false, expanded, blur }
        pending = pending
            .then(() => invoke<void>('desktop_lyrics', args))
            .catch((error) => {
                if (enabled && current === port && options) fallback()
                handleError(error)
            })
    }

    function closeWindow() {
        clearTimeout(startup)
        track = undefined
        playback = undefined
        ready = false
        expanded = false
        blur = 0
        if (!options) return
        options = undefined
        windowState()
    }

    function fallback() {
        port?.postMessage({ type: 'action', action: 'fallback' })
        closeWindow()
    }

    function disconnect() {
        closeWindow()
        port?.postMessage({ type: 'disconnect' })
        port?.close()
        port = undefined
        for (const off of unlisten) off()
        unlisten = []
    }

    type Action = string | { type: 'blur'; level: number }
    function onAction(action: Action) {
        if (!options || !ready) return
        if (typeof action !== 'string') {
            if (action?.type === 'blur' && [0, 1, 2].includes(action.level)) {
                blur = action.level
                if (!expanded) windowState()
            }
            return
        }
        if (action === 'expand' || action === 'collapse') {
            expanded = action === 'expand' && !options.locked
            windowState()
        } else if (['dual', 'translate', 'web', 'lock', 'close'].includes(action)) {
            port?.postMessage({ type: 'action', action })
        }
    }

    function updateState(data: Record<string, unknown>) {
        const { desktop, locked, dual, bilingual } = data
        if (
            typeof desktop !== 'boolean' ||
            typeof locked !== 'boolean' ||
            typeof dual !== 'boolean' ||
            typeof bilingual !== 'boolean'
        )
            return
        if (!desktop) return closeWindow()
        const previous = options
        options = { locked, dual, bilingual, canSwitch: true }
        if (locked) expanded = false
        if (!previous) startup = setTimeout(fallback, 8000)
        if (!previous || previous.locked !== locked) windowState()
        sendOptions()
    }

    async function connect() {
        disconnect()
        const target = frame.value?.contentWindow
        if (!active() || !target) return
        const { port1, port2 } = new MessageChannel()
        port = port1
        let accepted = false
        port1.onmessage = ({ data }) => {
            if (port !== port1 || !active()) return
            if (!accepted) {
                if (data?.type === 'ready' && data.version === 2) accepted = true
                return
            }
            if (data?.type === 'state') return updateState(data)
            if (!options) return
            const message = parseLyricsMessage(data)
            if (!message) return
            if (message.type === 'track') {
                if (track?.trackId !== message.trackId) playback = undefined
                track = message
            } else if (message.type === 'playback') {
                if (message.trackId !== track?.trackId) return
                playback = message
            } else {
                track = undefined
                playback = undefined
            }
            send(message)
        }
        try {
            const offReady = await listen('lyrics-ready', () => {
                if (port !== port1 || !options) return
                clearTimeout(startup)
                ready = true
                sendOptions()
                if (track) send(track)
                if (playback) send(playback)
            })
            if (port !== port1) return offReady()
            unlisten.push(offReady)
            const offAction = await listen<Action>('lyrics-action', ({ payload }) => {
                if (port === port1) onAction(payload)
            })
            if (port !== port1) return offAction()
            unlisten.push(offAction)
            target.postMessage(
                {
                    type: 'ysumcl.lyrics.connect',
                    version: 2,
                    previouslyEnabled: localStorage.getItem('ysumc.lyrics.enabled') === 'true',
                },
                voiceOrigin,
                [port2],
            )
        } catch (error) {
            if (port === port1) {
                disconnect()
                handleError(error)
            }
        }
    }

    watch(active, (open) => {
        if (!open) disconnect()
    })
    watch(labels, sendOptions)
    window.addEventListener('pagehide', disconnect)
    onBeforeUnmount(() => {
        window.removeEventListener('pagehide', disconnect)
        disconnect()
    })
    return connect
}
