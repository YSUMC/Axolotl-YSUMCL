<script setup lang="ts">
import { Button, useVIntl } from '@modrinth/ui'
import { openUrl } from '@tauri-apps/plugin-opener'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { clubMessages as m } from '@/components/club/messages'
import {
    clubMaps,
    clubWebPages,
    experienceFailed,
    experienceLoading,
    navVisible,
    refreshExperience,
} from '@/store/club-experience'

const props = defineProps<{ maps?: boolean }>()
const { formatMessage: t } = useVIntl()
const route = useRoute(),
    router = useRouter(),
    frameKey = ref(0)
const pages = computed(() =>
    props.maps ? (navVisible('maps') ? clubMaps.value : []) : clubWebPages.value,
)
const selected = computed(() =>
    props.maps
        ? (pages.value.find((page) => page.id === route.query.map) ?? pages.value[0])
        : pages.value.find((page) => page.id === route.params.pageId),
)
const safePage = computed(() =>
    selected.value && new URL(selected.value.url).origin !== window.location.origin
        ? selected.value
        : undefined,
)
watch(
    () => route.fullPath,
    () => {
        frameKey.value++
    },
)
async function refresh() {
    await refreshExperience()
    frameKey.value++
}
</script>
<template>
    <main class="flex h-[calc(100vh_-_var(--top-bar-height))] min-h-0 flex-col gap-3 p-4">
        <header class="flex flex-wrap items-center justify-between gap-3">
            <h1 class="m-0 text-2xl text-primary">
                {{ maps ? t(m.maps) : safePage?.title || t(m.pageUnavailable) }}
            </h1>
            <div class="flex gap-2">
                <Button :disabled="experienceLoading" @click="refresh">{{ t(m.refresh) }}</Button
                ><Button v-if="safePage" @click="openUrl(safePage.url)">{{ t(m.browser) }}</Button>
            </div>
        </header>
        <nav v-if="maps && pages.length" class="flex flex-wrap gap-2" :aria-label="t(m.maps)">
            <Button
                v-for="page in pages"
                :key="page.id"
                :aria-pressed="safePage?.id === page.id"
                :class="{ '!bg-brand-highlight !text-primary': safePage?.id === page.id }"
                @click="router.replace({ path: '/cloud-map', query: { map: page.id } })"
                >{{ page.title || t(m.maps) }}</Button
            >
        </nav>
        <p v-if="experienceFailed" role="status" class="m-0 text-red">{{ t(m.refreshFailed) }}</p>
        <iframe
            v-if="safePage"
            :key="`${safePage.id}:${safePage.url}:${frameKey}`"
            :src="safePage.url"
            :title="safePage.title || t(m.maps)"
            sandbox="allow-scripts allow-same-origin allow-forms"
            referrerpolicy="no-referrer"
            class="min-h-0 w-full flex-1 border-0 bg-surface-2"
        />
        <div
            v-else
            class="flex flex-1 items-center justify-center bg-surface-2 p-6 text-secondary"
            role="status"
        >
            {{ t(experienceLoading ? m.loading : maps ? m.mapEmpty : m.pageUnavailable) }}
        </div>
        <p v-if="safePage" class="m-0 text-xs text-secondary">{{ t(m.embedHint) }}</p>
    </main>
</template>
