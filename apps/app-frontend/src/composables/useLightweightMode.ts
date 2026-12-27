import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import {
    computed,
    inject,
    type InjectionKey,
    onScopeDispose,
    provide,
    type Ref,
    shallowReactive,
    shallowRef,
    watch,
} from 'vue'

import { isMutmc } from '@/branding'
import type { VoiceStatus } from '@/helpers/voice-lobby'

const preference = 'ysumc.voice.lightweight'
const enabled = shallowRef(!isMutmc && localStorage.getItem(preference) !== 'false')

export const keepVoiceInLightweight = computed({
    get: () => enabled.value,
    set(value: boolean) {
        localStorage.setItem(preference, String(value))
        enabled.value = value
    },
})

const draftGuards: InjectionKey<Set<() => boolean>> = Symbol('lightweight-drafts')

// A suspended route is unmounted without triggering its navigation guards.
export function protectLightweightDraft(hasDraft: () => boolean) {
    const guards = inject(draftGuards, null)
    if (!guards) return
    guards.add(hasDraft)
    onScopeDispose(() => guards.delete(hasDraft))
}

export function useLightweightMode(
    status: Readonly<Ref<VoiceStatus>>,
    closeLobby: () => void,
    handleError: (error: unknown) => void,
) {
    const active = shallowRef(false)
    const guards = shallowReactive(new Set<() => boolean>())
    const hasDraft = computed(() => Array.from(guards).some((check) => check()))
    const unloadPage = computed(() => active.value && !hasDraft.value)
    if (isMutmc) return { active, unloadPage }
    provide(draftGuards, guards)

    const keepVoice = computed(() => enabled.value && status.value !== 'offline')
    const subscription = listen<boolean>('lightweight-mode-retained', ({ payload }) => {
        // A draft can keep the window alive even when the user opted out of background calls.
        if (payload && hasDraft.value && !keepVoice.value) closeLobby()
        active.value = payload
    }).catch(handleError)
    onScopeDispose(() => {
        void subscription.then((unlisten) => unlisten?.())
    })

    watch(
        () => keepVoice.value || hasDraft.value,
        (keep) => {
            void invoke('lightweight_mode_keep_main', { keep }).catch(handleError)
        },
        { flush: 'sync' },
    )
    return { active, unloadPage }
}
