import { invoke } from '@tauri-apps/api/core'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import { launcherBrand } from '@/branding'
import { YsumcConfig } from '@/config'
import { type NavigationKey, normalizeClubExperience } from '@/helpers/club-experience'
import type { ManagedManifest } from '@/helpers/managed'
import type { RemoteAnnouncement } from '@/helpers/remote-announcements'
import { ysumcAccount } from '@/helpers/ysumc-session'

export const clubExperience = ref(normalizeClubExperience(null))
export const experienceLoading = ref(false)
export const experienceFailed = ref(false)
export const clubAnnouncementFeed = ref<RemoteAnnouncement[]>([])
export const clubWebPages = computed(() =>
    clubExperience.value.pages.filter((page) => page.kind === 'website'),
)
export const clubMaps = computed(() =>
    clubExperience.value.pages.filter((page) => page.kind === 'map'),
)
let generation = 0
let pending: Promise<void> | undefined
let lastRefresh = 0
export function navVisible(key: NavigationKey) {
    return (key !== 'partners' || launcherBrand.partners) && clubExperience.value.navigation[key]
}
export function refreshExperience(): Promise<void> {
    if (pending) return pending
    const current = generation
    experienceLoading.value = true
    pending = (async () => {
        try {
            const manifest = await invoke<ManagedManifest>(
                'plugin:instance|managed_fetch_manifest',
                { manifestUrl: YsumcConfig.manifestUrl },
            )
            if (current !== generation) return
            clubExperience.value = normalizeClubExperience(
                manifest.experience,
                manifest.cloud_map_url,
            )
            experienceFailed.value = false
        } catch {
            if (current === generation) experienceFailed.value = true
        } finally {
            if (current === generation) {
                experienceLoading.value = false
                pending = undefined
                lastRefresh = Date.now()
            }
        }
    })()
    return pending
}
/** One lifecycle owner in App; no account data is persisted in a public cache. */
export function useClubExperienceSync() {
    let timer: ReturnType<typeof setInterval> | undefined
    const focus = () => {
        if (Date.now() - lastRefresh > 30_000) void refreshExperience()
    }
    watch(
        () => ysumcAccount.value?.account_id,
        () => {
            generation++
            pending = undefined
            clubExperience.value = normalizeClubExperience(null)
            clubAnnouncementFeed.value = []
            void refreshExperience()
        },
    )
    onMounted(() => {
        void refreshExperience()
        timer = setInterval(() => void refreshExperience(), 60_000)
        window.addEventListener('focus', focus)
    })
    onUnmounted(() => {
        generation++
        pending = undefined
        clearInterval(timer)
        window.removeEventListener('focus', focus)
    })
}
