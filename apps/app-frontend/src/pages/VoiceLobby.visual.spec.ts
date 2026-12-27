import { afterEach, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { defineComponent, h, nextTick, type Ref, ref } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

import {
    keepVoiceInLightweight,
    protectLightweightDraft,
    useLightweightMode,
} from '@/composables/useLightweightMode'
import type { MinecraftAccount } from '@/helpers/minecraft-account'
import { useVoiceLobby, type VoiceStatus } from '@/helpers/voice-lobby'
import { homeRoutes } from '@/routes/home'
import { mountThemed, waitFor } from '@/test/visual-harness'

const { invoke, openUrl, listen, emitTo } = vi.hoisted(() => ({
    listen: vi.fn().mockResolvedValue(() => {}),
    emitTo: vi.fn().mockResolvedValue(undefined),
    invoke: vi.fn().mockResolvedValue(true),
    openUrl: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('@tauri-apps/api/event', () => ({ listen, emitTo }))
vi.mock('@tauri-apps/api/core', () => ({ invoke }))
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl }))
vi.mock('@tauri-apps/plugin-os', () => ({ platform: () => 'windows' }))
vi.mock('@modrinth/ui', async () => ({
    Button: (await import('../../../../packages/ui/src/components/base/buttons/Button.vue'))
        .default,
    PopoutMenu: (await import('../../../../packages/ui/src/components/base/PopoutMenu.vue'))
        .default,
    Toggle: (await import('../../../../packages/ui/src/components/base/Toggle.vue')).default,
    commonMessages: {
        loadingLabel: { defaultMessage: 'Loading' },
        openInBrowserButton: { defaultMessage: 'Open in browser' },
        refreshButton: { defaultMessage: 'Refresh' },
        resetButton: { defaultMessage: 'Reset' },
        retryButton: { defaultMessage: 'Retry' },
    },
    defineMessages: (messages: unknown) => messages,
    useVIntl: () => ({
        formatMessage: (message: { defaultMessage: string }) => message.defaultMessage,
    }),
    injectNotificationManager: () => ({ handleError: vi.fn() }),
}))

const nonce = 'a'.repeat(30)
let unmount: (() => void) | undefined
afterEach(() => {
    unmount?.()
    vi.useRealTimers()
    unmount = undefined
    localStorage.removeItem('ysumc.lyrics.enabled')
    localStorage.removeItem('ysumc.voice.overlay')
    localStorage.removeItem('ysumc.voice.overlay.settings')
    keepVoiceInLightweight.value = true
    localStorage.removeItem('ysumc.voice.lightweight')
    localStorage.removeItem('ysumc.lyrics.style')
    vi.restoreAllMocks()
    vi.clearAllMocks()
})

async function openLobby(testLightweight = false) {
    // Keep the tests offline while exercising a real iframe and MessageChannel.
    const src = vi.spyOn(HTMLIFrameElement.prototype, 'src', 'set').mockImplementation(() => {})
    const postMessage = vi.fn()
    vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockReturnValue({
        postMessage,
    } as unknown as Window)
    const account = ref<MinecraftAccount | null>({
        account_id: 'player',
        account_type: 'yggdrasil',
        active: true,
        profile: {
            id: '01234567-89ab-cdef-0123-456789abcdef',
            name: 'Player',
            skins: [],
            capes: [],
        },
    })
    const editor = defineComponent({
        setup() {
            const draft = ref('')
            protectLightweightDraft(() => !!draft.value)
            return () =>
                h('input', {
                    id: 'draft',
                    value: draft.value,
                    onInput: (event: Event) =>
                        (draft.value = (event.target as HTMLInputElement).value),
                })
        },
    })
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: { render: () => h('div', 'Instances') } },
            { path: '/edit', component: editor },
            ...homeRoutes.filter((route) => route.name === 'VoiceLobby'),
        ],
    })
    await router.push('/voice-lobby')
    const enabled = ref(true)
    let status!: Ref<VoiceStatus>
    const host = defineComponent({
        setup() {
            const { voiceRoute, closeVoiceLobby, voiceStatus } = useVoiceLobby(account, enabled)
            status = voiceStatus
            const { active: lightweight, unloadPage } = testLightweight
                ? useLightweightMode(status, closeVoiceLobby, vi.fn())
                : { active: ref(false), unloadPage: ref(false) }
            return () =>
                h('div', [
                    voiceRoute.value && account.value
                        ? h(
                              'div',
                              {
                                  key: account.value.account_id,
                                  style: {
                                      display:
                                          !lightweight.value &&
                                          router.currentRoute.value.name === 'VoiceLobby'
                                              ? ''
                                              : 'none',
                                  },
                              },
                              [
                                  h(RouterView, {
                                      route: voiceRoute.value,
                                      name: 'voice',
                                      account: account.value,
                                      onVoiceStatus: (value: VoiceStatus) => (status.value = value),
                                      onClose: closeVoiceLobby,
                                  }),
                              ],
                          )
                        : null,
                    unloadPage.value ? null : h(RouterView),
                ])
        },
    })
    const wrapper = await mountThemed(host, {}, 'dark', {
        global: { plugins: [router], directives: { tooltip: {} } },
    })
    unmount = () => wrapper.unmount()
    const click = async (label: string) => {
        const button = wrapper.findAll('button').find((button) => button.text() === label)
        expect(button).toBeDefined()
        await button!.trigger('click')
    }
    const handshake = async () => {
        await wrapper.get('iframe').trigger('load')
        expect(src).toHaveBeenLastCalledWith('https://vc.ysumc.net/auth/launcher/embed')
        expect(postMessage).toHaveBeenLastCalledWith(
            'ysumc.voice.connect',
            'https://vc.ysumc.net',
            [expect.any(MessagePort)],
        )
        const port: MessagePort = postMessage.mock.lastCall![2][0]
        const receive = vi.fn()
        port.onmessage = ({ data }) => receive(data)
        port.postMessage({ type: 'ready' })
        await waitFor(() => receive.mock.calls.length > 0)
        expect(receive).toHaveBeenCalledWith({
            type: 'profile',
            id: '0123456789abcdef0123456789abcdef',
            name: 'Player',
        })
        return { port, receive }
    }
    return { router, account, wrapper, click, handshake, postMessage, status, enabled }
}

it('authenticates once, preserves the iframe across navigation and removes it on close', async () => {
    const { router, wrapper, click, handshake, postMessage } = await openLobby()
    const frame = wrapper.get('iframe').element
    expect(wrapper.get('[role="status"]').text()).toBe('Loading')
    expect(frame.allow).toContain("microphone 'src'")
    expect(frame.allow).toContain("fullscreen 'src'")
    const { port, receive } = await handshake()
    port.postMessage({ type: 'challenge', nonce })
    await waitFor(() => receive.mock.calls.length === 2)
    expect(invoke).toHaveBeenCalledWith('voice_lobby', { accountId: 'player', nonce })
    expect(receive).toHaveBeenLastCalledWith({ type: 'verified' })
    port.postMessage({ type: 'authenticated' })
    await waitFor(() => wrapper.text().includes('Refresh'))
    await router.push('/')
    expect(wrapper.get('iframe').isVisible()).toBe(false)
    expect(frame.isConnected).toBe(true)
    await router.push('/voice-lobby')
    expect(wrapper.get('iframe').isVisible()).toBe(true)
    expect(wrapper.get('iframe').element).toBe(frame)
    expect(postMessage).toHaveBeenCalledTimes(1)
    await click('Open in browser')
    expect(openUrl).toHaveBeenCalledWith('https://vc.ysumc.net/')
    await click('Refresh')
    expect(wrapper.get('iframe').element).not.toBe(frame)
    await click('Close lobby')
    await waitFor(() => router.currentRoute.value.path === '/')
    expect(wrapper.find('iframe').exists()).toBe(false)
})

it('unloads a background lobby when disabled and rejects stale links until enabled', async () => {
    const { router, wrapper, enabled, status } = await openLobby()
    const frame = wrapper.get('iframe').element
    status.value = 'connected'
    await router.push('/edit')
    enabled.value = false
    await nextTick()
    expect(frame.isConnected).toBe(false)
    expect(status.value).toBe('offline')
    expect(router.currentRoute.value.path).toBe('/edit')
    await router.push('/voice-lobby')
    await waitFor(() => router.currentRoute.value.path === '/')
    expect(wrapper.find('iframe').exists()).toBe(false)
    enabled.value = true
    await router.push('/voice-lobby')
    await waitFor(() => wrapper.find('iframe').exists())
    enabled.value = false
    await waitFor(() => router.currentRoute.value.path === '/')
    expect(wrapper.find('iframe').exists()).toBe(false)
})

async function openLightweightLobby() {
    const lobby = await openLobby(true)
    const { wrapper, handshake, postMessage } = lobby
    const { port, receive } = await handshake()
    port.postMessage({ type: 'challenge', nonce })
    await waitFor(() => receive.mock.calls.length === 2)
    port.postMessage({ type: 'authenticated' })
    await waitFor(() => wrapper.text().includes('Refresh'))
    const frame = wrapper.get('iframe')
    await frame.trigger('load')
    await waitFor(() => postMessage.mock.calls.length === 3)
    const [request, , [voice]] = postMessage.mock.calls.find(
        ([msg]) => msg.type === 'ysumcl.overlay.connect',
    )!
    const retention = () =>
        invoke.mock.calls
            .filter(([cmd]) => cmd === 'lightweight_mode_keep_main')
            .map(([, payload]) => payload.keep)
    const changeMode = listen.mock.calls.find(
        ([event]) => event === 'lightweight-mode-retained',
    )![1]
    return { ...lobby, request, voice: voice as MessagePort, retention, changeMode, frame }
}

it('keeps a muted call without a roster while unloading and restoring the current page', async () => {
    const {
        wrapper,
        router,
        postMessage,
        status,
        click,
        request,
        voice,
        retention,
        changeMode,
        frame,
    } = await openLightweightLobby()
    expect(request.mode).toBe('off')
    expect(retention()).toEqual([])
    voice.postMessage({ type: 'roster', status: 'muted', frame: null })
    await waitFor(() => status.value === 'muted')
    expect(retention()).toEqual([true])
    keepVoiceInLightweight.value = false
    expect(localStorage.getItem('ysumc.voice.lightweight')).toBe('false')
    expect(retention()).toEqual([true, false])
    keepVoiceInLightweight.value = true
    expect(retention()).toEqual([true, false, true])

    await router.push('/')
    await waitFor(() => wrapper.text().includes('Instances'))
    changeMode({ payload: true })
    await waitFor(() => !wrapper.text().includes('Instances'))
    voice.postMessage({ type: 'roster', status: 'connected', frame: null })
    await waitFor(() => status.value === 'connected')
    expect(retention()).toHaveLength(3)
    changeMode({ payload: false })
    await waitFor(() => wrapper.text().includes('Instances'))
    await router.push('/voice-lobby')
    changeMode({ payload: true })
    await waitFor(() => !frame.isVisible())
    changeMode({ payload: false })
    await waitFor(() => frame.isVisible())
    expect(wrapper.get('iframe').element).toBe(frame.element)
    expect(postMessage).toHaveBeenCalledTimes(3)
    await click('Close lobby')
    await waitFor(() => retention().length === 4)
    expect(retention()).toEqual([true, false, true, false])
})

it('retains a draft independently of voice and respects disabled background calls', async () => {
    keepVoiceInLightweight.value = false
    const { router, wrapper, status, voice, retention, changeMode } = await openLightweightLobby()
    voice.postMessage({ type: 'roster', status: 'connected', frame: null })
    await waitFor(() => status.value === 'connected')
    expect(retention()).toEqual([])
    await router.push('/edit')
    const input = wrapper.get<HTMLInputElement>('#draft')
    await input.setValue('unsaved')
    expect(retention()).toEqual([true])
    changeMode({ payload: true })
    await nextTick()
    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(status.value).toBe('offline')
    changeMode({ payload: false })
    await nextTick()
    expect(wrapper.get('#draft').element).toBe(input.element)
    expect(input.element.value).toBe('unsaved')
    await input.setValue('')
    expect(retention()).toEqual([true, false])
    await input.setValue('another draft')
    await router.push('/')
    expect(retention()).toEqual([true, false, true, false])
})

it('does not discard the draft if the call ends while the window is hidden', async () => {
    const { router, wrapper, status, voice, retention, changeMode } = await openLightweightLobby()
    voice.postMessage({ type: 'roster', status: 'muted', frame: null })
    await waitFor(() => status.value === 'muted')
    await router.push('/edit')
    const input = wrapper.get<HTMLInputElement>('#draft')
    await input.setValue('unsaved')
    changeMode({ payload: true })
    await nextTick()
    voice.postMessage({ type: 'roster', status: 'offline', frame: null })
    await waitFor(() => status.value === 'offline')
    expect(retention()).toEqual([true])
    expect(wrapper.get('#draft').element).toBe(input.element)
    expect(input.element.value).toBe('unsaved')
    await input.setValue('')
    expect(retention()).toEqual([true, false])
    expect(wrapper.find('#draft').exists()).toBe(false)
})

it('keeps confirmed calls through missing heartbeats and renews the status port without reloading', async () => {
    localStorage.setItem('ysumc.voice.overlay', 'channel')
    const { wrapper, status, voice, retention, changeMode, frame, postMessage } =
        await openLightweightLobby()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const roster = { members: [{ id: 1, name: 'Alex', speaking: true, muted: false }], extra: 0 }
    voice.postMessage({ type: 'roster', status: 'connected', frame: roster })
    await waitFor(() => status.value === 'connected')
    changeMode({ payload: true })
    vi.advanceTimersByTime(15001)
    await waitFor(() => status.value === 'unknown')
    expect(invoke).toHaveBeenCalledWith('voice_overlay', { roster: null })
    vi.advanceTimersByTime(12000)
    expect(retention()).toEqual([true])
    voice.postMessage({ type: 'roster', status: 'muted', frame: null })
    await waitFor(() => status.value === 'muted')
    expect(postMessage).toHaveBeenCalledTimes(3)
    vi.advanceTimersByTime(45001)
    expect(status.value).toBe('unknown')
    expect(postMessage).toHaveBeenCalledTimes(4)
    const [request, , [renewed]] = postMessage.mock.lastCall!
    expect(request.type).toBe('ysumcl.overlay.connect')
    renewed.postMessage({ type: 'roster', status: 'connected', frame: roster })
    await waitFor(() => status.value === 'connected')
    expect(wrapper.get('iframe').element).toBe(frame.element)
    expect(retention()).toEqual([true])
    renewed.postMessage({ type: 'roster', status: 'offline', frame: null })
    await waitFor(() => status.value === 'offline')
    expect(retention()).toEqual([true, false])
})

it('rejects invalid challenges before native verification and supports retry', async () => {
    const { wrapper, click, handshake } = await openLobby()
    const { port } = await handshake()
    port.postMessage({ type: 'challenge', nonce: 'invalid' })
    await waitFor(() => wrapper.find('[role="alert"]').exists())
    expect(invoke).not.toHaveBeenCalled()
    await click('Retry')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    const retry = await handshake()
    invoke.mockResolvedValueOnce(false)
    retry.port.postMessage({ type: 'challenge', nonce })
    await waitFor(() => wrapper.find('[role="alert"]').exists())
    expect(retry.receive).toHaveBeenCalledTimes(1)
})

it('reports microphone status without a roster, clearing stale status on disconnect', async () => {
    const { wrapper, handshake, router, postMessage, click, status } = await openLobby()
    const { port, receive } = await handshake()
    port.postMessage({ type: 'challenge', nonce })
    await waitFor(() => receive.mock.calls.length === 2)
    port.postMessage({ type: 'authenticated' })
    await waitFor(() => wrapper.text().includes('Voice overlay'))
    await wrapper.get('iframe').trigger('load')
    await waitFor(() => postMessage.mock.calls.length === 3)
    const [request, , [statusPort]] = postMessage.mock.calls.find(
        ([msg]) => msg.type === 'ysumcl.overlay.connect',
    )!
    expect(request).toEqual({ type: 'ysumcl.overlay.connect', version: 2, mode: 'off' })
    statusPort.postMessage({ type: 'roster', frame: null, status: 'connected' })
    await waitFor(() => status.value === 'connected')
    await router.push('/')
    statusPort.postMessage({ type: 'roster', frame: { members: [], extra: 0 }, status: 'muted' })
    await waitFor(() => status.value === 'muted')
    expect(invoke.mock.calls.some(([cmd]) => cmd === 'voice_overlay')).toBe(false)
    statusPort.postMessage({ type: 'roster', frame: null, status: 'invalid' })
    await waitFor(() => status.value === 'unknown')
    statusPort.postMessage({ type: 'roster', frame: null, status: 'offline' })
    await waitFor(() => status.value === 'offline')
    await router.push('/voice-lobby')
    const select = wrapper.getComponent({ name: 'HeadlessSelect' })
    expect(select.props('modelValue')).toBe('off')
    select.vm.$emit('update:modelValue', 'channel')
    await waitFor(() => postMessage.mock.calls.length === 4)
    expect(wrapper.text()).toContain('stays on your primary display when you switch apps')
    expect(postMessage).toHaveBeenLastCalledWith(
        {
            type: 'ysumcl.overlay.connect',
            version: 2,
            mode: 'channel',
            hideSelf: false,
            hideBot: false,
        },
        'https://vc.ysumc.net',
        [expect.any(MessagePort)],
    )
    const roster = { members: [{ id: 5, name: 'Alex', speaking: true, muted: false }], extra: 0 }
    const channel = postMessage.mock.lastCall![2][0] as MessagePort
    await router.push('/')
    channel.postMessage({ type: 'roster', frame: roster, status: 'muted' })
    await waitFor(() => invoke.mock.calls.some(([cmd]) => cmd === 'voice_overlay'))
    expect(status.value).toBe('muted')
    expect(invoke).toHaveBeenLastCalledWith('voice_overlay', {
        roster: { ...roster, placement: { x: 2, y: 50 } },
    })
    await router.push('/voice-lobby')
    select.vm.$emit('update:modelValue', 'speakers')
    await waitFor(() => postMessage.mock.calls.length === 5)
    expect(postMessage.mock.lastCall![0].mode).toBe('speakers')
    expect(status.value).toBe('muted')
    expect(invoke).toHaveBeenLastCalledWith('voice_overlay', { roster: null })
    const speakers = postMessage.mock.lastCall![2][0] as MessagePort
    speakers.postMessage({ type: 'roster', frame: roster, status: 'connected' })
    await waitFor(() => invoke.mock.lastCall?.[1]?.roster?.members.length === 1)
    await click('Close lobby')
    await waitFor(() => invoke.mock.lastCall?.[1]?.roster === null)
    expect(status.value).toBe('offline')
    expect(localStorage.getItem('ysumc.voice.overlay')).toBe('speakers')
})

it('applies filters over the existing channel and moves the overlay locally without reloading', async () => {
    const key = 'ysumc.voice.overlay.settings'
    localStorage.setItem('ysumc.voice.overlay', 'speakers')
    localStorage.setItem(key, JSON.stringify({ hideSelf: true, hideBot: false, x: 30, y: 70 }))
    const { wrapper, router, handshake, postMessage } = await openLobby()
    const { port, receive } = await handshake()
    port.postMessage({ type: 'challenge', nonce })
    await waitFor(() => receive.mock.calls.length === 2)
    port.postMessage({ type: 'authenticated' })
    await waitFor(() => wrapper.text().includes('Voice overlay'))
    const frame = wrapper.get('iframe')
    await frame.trigger('load')
    await waitFor(() => postMessage.mock.calls.length === 3)
    const [request, , [channel]] = postMessage.mock.calls.find(
        ([msg]) => msg.type === 'ysumcl.overlay.connect',
    )!
    expect(request).toEqual({
        type: 'ysumcl.overlay.connect',
        version: 2,
        mode: 'speakers',
        hideSelf: true,
        hideBot: false,
    })
    const received = vi.fn()
    channel.onmessage = ({ data }: MessageEvent) => received(data)
    const roster = { members: [{ id: 5, name: 'Alex', speaking: true, muted: false }], extra: 0 }
    channel.postMessage({
        type: 'roster',
        status: 'connected',
        frame: { ...roster, placement: { x: 99, y: 99 } },
    })
    const placement = () => invoke.mock.lastCall?.[1]?.roster?.placement
    await waitFor(() => !!placement())
    expect(placement()).toEqual({ x: 30, y: 70 })
    await wrapper.get('button[aria-label="Overlay settings"]').trigger('click')
    await waitFor(() => !!document.querySelector('#overlay-hideSelf'))
    const self = document.getElementById('overlay-hideSelf')!
    expect(self.getAttribute('aria-checked')).toBe('true')
    document.getElementById('overlay-hideBot')!.click()
    await waitFor(() => received.mock.calls.length === 1)
    expect(received).toHaveBeenLastCalledWith({ type: 'filters', hideSelf: true, hideBot: true })
    self.click()
    await waitFor(() => received.mock.calls.length === 2)
    expect(received).toHaveBeenLastCalledWith({ type: 'filters', hideSelf: false, hideBot: true })
    const screen = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Overlay position"]',
    )!
    await userEvent.click(screen, { position: { x: 8, y: 8 } })
    await waitFor(() => placement().x === 0 && placement().y === 0)
    await userEvent.keyboard('{ArrowRight}{ArrowDown}')
    await waitFor(() => placement().x === 1 && placement().y === 1)
    await userEvent.dragAndDrop(screen.firstElementChild!, screen, {
        targetPosition: { x: screen.clientWidth - 8, y: screen.clientHeight - 8 },
    })
    await waitFor(() => placement().x === 100 && placement().y === 100)
    const reset = [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Reset',
    )!
    reset.click()
    await waitFor(() => placement().x === 2 && placement().y === 50)
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({
        hideSelf: false,
        hideBot: true,
        x: 2,
        y: 50,
    })
    expect(received).toHaveBeenCalledTimes(2)
    expect(postMessage).toHaveBeenCalledTimes(3)
    expect(wrapper.get('iframe').element).toBe(frame.element)
    await router.push('/')
    await waitFor(() => !document.querySelector('#overlay-hideSelf'))
})

it('discards pending verification when the active account changes', async () => {
    let finish!: (result: boolean) => void
    invoke.mockReturnValueOnce(new Promise<boolean>((resolve) => (finish = resolve)))
    const { account, router, wrapper, handshake } = await openLobby()
    const { port, receive } = await handshake()
    port.postMessage({ type: 'challenge', nonce })
    await waitFor(() => invoke.mock.calls.length > 0)
    account.value = { ...account.value!, account_id: 'other' }
    await waitFor(() => router.currentRoute.value.path === '/')
    finish(true)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(receive).toHaveBeenCalledTimes(1)
})

it('subscribes separately, updates the overlay while away and disconnects on close', async () => {
    const { router, wrapper, handshake, click, postMessage } = await openLobby()
    const { port, receive } = await handshake()
    port.postMessage({ type: 'challenge', nonce })
    await waitFor(() => receive.mock.calls.length === 2)
    port.postMessage({ type: 'authenticated' })
    await waitFor(() => wrapper.text().includes('Refresh'))
    expect(wrapper.text()).not.toContain('Desktop lyrics')
    await wrapper.get('iframe').trigger('load')
    await waitFor(() => postMessage.mock.calls.length === 3)
    expect(postMessage).toHaveBeenLastCalledWith(
        { type: 'ysumcl.lyrics.connect', version: 2, previouslyEnabled: false },
        'https://vc.ysumc.net',
        [expect.any(MessagePort)],
    )
    const lyrics: MessagePort = postMessage.mock.lastCall![2][0]
    const received = vi.fn()
    lyrics.onmessage = ({ data }) => received(data)
    lyrics.postMessage({ type: 'ready', version: 2 })
    const state = { type: 'state', desktop: true, locked: false, bilingual: true, dual: true }
    lyrics.postMessage({ ...state, desktop: false })
    expect(invoke.mock.calls.filter(([name]) => name === 'desktop_lyrics')).toHaveLength(0)
    lyrics.postMessage(state)
    await waitFor(() => invoke.mock.calls.some(([name]) => name === 'desktop_lyrics'))
    expect(invoke).toHaveBeenCalledWith('desktop_lyrics', {
        enabled: true,
        locked: false,
        expanded: false,
        blur: 0,
    })
    listen.mock.calls[0][1]()
    const action = listen.mock.calls[1][1]
    action({ payload: 'expand' })
    await waitFor(() => invoke.mock.calls.some(([, payload]) => payload.expanded))
    action({ payload: { type: 'blur', level: 2 } })
    action({ payload: { type: 'blur', level: 8 } })
    action({ payload: 'collapse' })
    await waitFor(() => invoke.mock.lastCall?.[1]?.blur === 2)
    expect(invoke.mock.lastCall?.[1].expanded).toBe(false)
    action({ payload: 'lock' })
    await waitFor(() => received.mock.calls.length === 1)
    expect(received).toHaveBeenCalledWith({ type: 'action', action: 'lock' })
    lyrics.postMessage({ ...state, locked: true })
    await waitFor(() => invoke.mock.calls.some(([, payload]) => payload.locked))
    expect(invoke).toHaveBeenLastCalledWith('desktop_lyrics', {
        enabled: true,
        locked: true,
        expanded: false,
        blur: 2,
    })
    await router.push('/')
    lyrics.postMessage({ type: 'track', trackId: 'a', title: 'Demo', lyrics: [] })
    lyrics.postMessage({
        type: 'playback',
        trackId: 'wrong',
        timestamp: 1,
        positionMs: 0,
        playing: true,
    })
    lyrics.postMessage({
        type: 'playback',
        trackId: 'a',
        timestamp: 1,
        positionMs: 0,
        playing: true,
    })
    await waitFor(() => emitTo.mock.calls.some(([, , data]) => data.type === 'playback'))
    expect(emitTo.mock.calls.filter(([, , data]) => data.type === 'playback')).toHaveLength(1)
    expect(emitTo).toHaveBeenLastCalledWith(
        'desktop-lyrics',
        'lyrics-update',
        expect.objectContaining({ type: 'playback', trackId: 'a' }),
    )
    await router.push('/voice-lobby')
    expect(postMessage).toHaveBeenCalledTimes(3)
    await click('Close lobby')
    await waitFor(() => received.mock.calls.length === 2)
    expect(received).toHaveBeenLastCalledWith({ type: 'disconnect' })
    expect(invoke).toHaveBeenLastCalledWith('desktop_lyrics', {
        enabled: false,
        locked: false,
        expanded: false,
        blur: 0,
    })
})
