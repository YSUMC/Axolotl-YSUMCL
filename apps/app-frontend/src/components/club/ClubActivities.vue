<script setup lang="ts">
import { Button, useVIntl } from '@modrinth/ui'
import { openUrl } from '@tauri-apps/plugin-opener'
import { computed, onMounted, onUnmounted, ref } from 'vue'

import { activityState, type ClubActivity } from '@/helpers/club-experience'
import {
    isAnnouncementActive,
    OPEN_REMOTE_ANNOUNCEMENT_CENTER_EVENT,
} from '@/helpers/remote-announcements'
import {
    clubAnnouncementFeed,
    clubExperience,
    experienceFailed,
    experienceLoading,
    navVisible,
    refreshExperience,
} from '@/store/club-experience'

import { clubMessages as m } from './messages'

const props = defineProps<{ compact?: boolean }>()
const { formatMessage: t, locale } = useVIntl()
const filter = ref('all'),
    now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
    timer = setInterval(() => {
        now.value = Date.now()
    }, 30_000)
})
onUnmounted(() => clearInterval(timer))
const activities = computed(() => {
    const rows = clubExperience.value.activities
        .filter((item) => filter.value === 'all' || item.kind === filter.value)
        .sort((a, b) => {
            const pastA = activityState(a, now.value) === 'past',
                pastB = activityState(b, now.value) === 'past'
            return (
                Number(pastA) - Number(pastB) ||
                (Date.parse(a.starts_at ?? '') || 0) - (Date.parse(b.starts_at ?? '') || 0)
            )
        })
    return props.compact
        ? rows.filter((row) => activityState(row, now.value) !== 'past').slice(0, 3)
        : rows
})
const announcements = computed(() =>
    clubAnnouncementFeed.value
        .filter((item) => isAnnouncementActive(item, now.value))
        .slice(0, props.compact ? 2 : 100),
)
function date(value: string | null) {
    return value
        ? new Intl.DateTimeFormat(locale.value, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Asia/Shanghai',
          }).format(new Date(value))
        : ''
}
function showAnnouncement(id?: string) {
    window.dispatchEvent(new CustomEvent(OPEN_REMOTE_ANNOUNCEMENT_CENTER_EVENT, { detail: { id } }))
}
const kindClass: Record<ClubActivity['kind'], string> = {
    announcement: 'bg-blue-highlight text-blue',
    event: 'bg-orange-highlight text-orange',
    checkin: 'bg-green-highlight text-green',
}
</script>

<template>
    <section class="flex min-w-0 flex-col gap-4 rounded-lg bg-surface-2 p-5">
        <header class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="m-0 text-xl text-primary">{{ t(m.activities) }}</h2>
            <div class="flex gap-2">
                <Button @click="showAnnouncement()">{{ t(m.announcements) }}</Button
                ><Button :disabled="experienceLoading" @click="refreshExperience">{{
                    t(m.refresh)
                }}</Button>
            </div>
        </header>
        <p v-if="!navVisible('activities')" role="status">{{ t(m.pageUnavailable) }}</p>
        <template v-else>
            <p v-if="experienceFailed" role="status" class="m-0 text-red">
                {{ t(m.refreshFailed) }}
            </p>
            <p v-if="experienceLoading && !activities.length" role="status">{{ t(m.loading) }}</p>
            <div v-if="!compact" class="flex flex-wrap gap-2">
                <Button
                    v-for="kind in ['all', 'announcement', 'event', 'checkin'] as const"
                    :key="kind"
                    :aria-pressed="filter === kind"
                    :class="{ '!bg-brand-highlight !text-primary': filter === kind }"
                    @click="filter = kind"
                    >{{ t(m[kind]) }}</Button
                >
            </div>
            <article
                v-for="activity in activities"
                :key="activity.id"
                class="rounded-lg border border-solid border-surface-4 bg-surface-3 p-4"
            >
                <div class="mb-2 flex flex-wrap items-center gap-2">
                    <span
                        class="rounded px-2 py-1 text-xs font-semibold"
                        :class="kindClass[activity.kind]"
                        >{{ t(m[activity.kind]) }}</span
                    ><span class="text-xs text-secondary">{{
                        t(m[activityState(activity, now)])
                    }}</span>
                </div>
                <h3 class="m-0 break-words text-lg text-primary">{{ activity.title }}</h3>
                <p v-if="activity.starts_at" class="mb-0 text-sm">
                    {{ date(activity.starts_at)
                    }}<template v-if="activity.ends_at"> — {{ date(activity.ends_at) }}</template> ·
                    UTC+8
                </p>
                <p v-if="activity.location" class="mb-0 break-words text-sm">
                    {{ activity.location }}
                </p>
                <p
                    v-if="activity.description"
                    class="whitespace-pre-line break-words text-secondary"
                >
                    {{ activity.description }}
                </p>
                <Button v-if="activity.url" @click="openUrl(activity.url)">{{
                    t(m.details)
                }}</Button>
            </article>
            <template v-if="filter === 'all' || filter === 'announcement'">
                <article
                    v-for="announcement in announcements"
                    :key="`notice:${announcement.id}`"
                    class="rounded-lg border border-solid border-surface-4 bg-surface-3 p-4"
                >
                    <h3 class="m-0 break-words text-lg text-primary">{{ announcement.title }}</h3>
                    <p
                        v-if="announcement.summary"
                        class="whitespace-pre-line break-words text-secondary"
                    >
                        {{ announcement.summary }}
                    </p>
                    <Button class="mt-3" @click="showAnnouncement(announcement.id)">{{
                        t(m.details)
                    }}</Button>
                </article>
            </template>
            <p
                v-if="
                    !activities.length &&
                    (!announcements.length || !['all', 'announcement'].includes(filter)) &&
                    !experienceLoading
                "
                class="m-0 text-secondary"
            >
                {{ t(m.activitiesEmpty) }}
            </p>
            <RouterLink v-if="compact" to="/activities" class="text-primary"
                >{{ t(m.all) }} →</RouterLink
            >
        </template>
    </section>
</template>
