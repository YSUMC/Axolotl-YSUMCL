<script setup lang="ts">
import { defineMessages, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import { normalizeInstanceTags } from '@/helpers/instance-tags'

const props = defineProps<{ tags?: readonly string[] }>()
const tags = computed(() => normalizeInstanceTags(props.tags))
const { formatMessage } = useVIntl()
const labels = defineMessages({
    permanent: { id: 'app.instance-tag.permanent', defaultMessage: 'Permanent' },
    event: { id: 'app.instance-tag.event', defaultMessage: 'Event' },
    minigame: { id: 'app.instance-tag.minigame', defaultMessage: 'Minigame' },
    modded: { id: 'app.instance-tag.modded', defaultMessage: 'Modded' },
})
const colors = {
    permanent:
        'bg-[var(--color-blue-100)] text-[var(--color-blue-900)] border-[var(--color-blue-300)]',
    event: 'bg-[var(--color-orange-100)] text-[var(--color-orange-900)] border-[var(--color-orange-300)]',
    minigame:
        'bg-[var(--color-green-100)] text-[var(--color-green-900)] border-[var(--color-green-300)]',
    modded: 'bg-[var(--color-purple-100)] text-[var(--color-purple-900)] border-[var(--color-purple-300)]',
}
</script>

<template>
    <span
        v-if="tags.length"
        class="mr-2 inline-flex flex-wrap items-center gap-1 align-middle font-sans"
    >
        <span
            v-for="tag in tags"
            :key="tag"
            :data-instance-tag="tag"
            class="inline-block rounded px-1.5 py-0.5 text-xs font-semibold leading-4 border border-solid whitespace-nowrap"
            :class="colors[tag]"
            >{{ formatMessage(labels[tag]) }}</span
        >
    </span>
</template>
