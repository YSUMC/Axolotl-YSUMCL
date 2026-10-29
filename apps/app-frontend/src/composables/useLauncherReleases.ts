import { ref, watch } from 'vue'

import { launcherBrand } from '@/branding'
import { type LauncherRelease, parseLauncherReleases } from '@/helpers/launcher-releases'
import { launcherSiteDocument } from '@/helpers/launcher-site'
import { ysumcAccount } from '@/helpers/ysumc-session'

const releases = ref<LauncherRelease[]>([])
const loading = ref(false)
const failed = ref(false)
const cacheKey = `${launcherBrand.id}-launcher-releases-v1`
let generation = 0
let initialized = false
let pending: Promise<void> | null = null

function loadCache() {
    if (initialized) return
    initialized = true
    try {
        localStorage.removeItem(cacheKey)
    } catch {
        /* A missing or obsolete cache does not block online release notes. */
    }
}

export function rememberLauncherRelease(release: LauncherRelease) {
    if (!parseLauncherReleases({ releases: [release] })) return
    loadCache()
    releases.value = [
        release,
        ...releases.value.filter((item) => item.version !== release.version),
    ].slice(0, 100)
}

function refresh(): Promise<void> {
    const current = generation
    if (pending) return pending
    loading.value = true
    failed.value = false
    pending = (async () => {
        try {
            const document = await launcherSiteDocument('releases')
            if (current !== generation) return
            const parsed = parseLauncherReleases(document)
            if (!parsed) throw new Error('Invalid launcher release notes')
            // A successful response replaces the cache, including removed or disabled releases.
            releases.value = parsed
        } catch (error) {
            if (current !== generation) return
            releases.value = []
            failed.value = true
            console.warn('Failed to load YSUMC release notes', error)
        } finally {
            if (current === generation) {
                loading.value = false
                pending = null
            }
        }
    })()
    return pending
}

watch(
    () => ysumcAccount.value?.account_id,
    () => {
        generation++
        releases.value = []
        pending = null
        void refresh()
    },
    { flush: 'sync' },
)

export function useLauncherReleases() {
    loadCache()
    return { releases, loading, failed, refresh }
}
