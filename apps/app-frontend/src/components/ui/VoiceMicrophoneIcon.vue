<script setup lang="ts">
defineProps<{ muted?: boolean }>()
</script>

<template>
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
    >
        <path
            v-if="muted"
            d="M2 2l20 20M9 9v2a3 3 0 0 0 4.5 2.6M15 9V5a3 3 0 0 0-5.7-1.25M5 10v1a7 7 0 0 0 12 5M19 12v-2"
        />
        <path v-else d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1" />
        <path d="M12 18v4M9 22h6" />
    </svg>
</template>
