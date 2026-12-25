<script setup lang="ts">
import { GiftIcon, RotateCounterClockwiseIcon } from '@modrinth/assets'
import { Button, defineMessages, useVIntl } from '@modrinth/ui'

import ToyboxArcade from '@/components/toybox/ToyboxArcade.vue'
import ToyboxBigRedButton from '@/components/toybox/ToyboxBigRedButton.vue'
import ToyboxDailyLuck from '@/components/toybox/ToyboxDailyLuck.vue'
import ToyboxEnchantCipher from '@/components/toybox/ToyboxEnchantCipher.vue'
import ToyboxEnchantingTable from '@/components/toybox/ToyboxEnchantingTable.vue'
import ToyboxExcuseGenerator from '@/components/toybox/ToyboxExcuseGenerator.vue'
import ToyboxInstanceRoulette from '@/components/toybox/ToyboxInstanceRoulette.vue'
import ToyboxWoodenFish from '@/components/toybox/ToyboxWoodenFish.vue'
import { useToyboxPranks } from '@/store/toybox'

const { formatMessage } = useVIntl()
const pranks = useToyboxPranks()

const messages = defineMessages({
    title: { id: 'app.toybox.title', defaultMessage: 'Toybox' },
    subtitle: {
        id: 'app.toybox.subtitle',
        defaultMessage: 'Daily luck, questionable buttons, and Minecraft chaos.',
    },
    restoreAll: { id: 'app.toybox.restore-all', defaultMessage: 'Restore normal (Esc)' },
})
</script>

<template>
    <main class="flex w-full flex-col gap-6 p-6">
        <header class="flex min-w-0 flex-wrap items-center justify-between gap-4">
            <div class="flex min-w-0 items-center gap-3">
                <div
                    class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-highlight text-brand"
                >
                    <GiftIcon class="size-6" aria-hidden="true" />
                </div>
                <div class="min-w-0">
                    <h1 class="m-0 text-2xl font-bold text-[var(--color-text-primary)]">
                        {{ formatMessage(messages.title) }}
                    </h1>
                    <p class="m-0 mt-0.5 text-sm text-[var(--color-text-tertiary)]">
                        {{ formatMessage(messages.subtitle) }}
                    </p>
                </div>
            </div>

            <Button
                v-if="pranks.hasActiveVisualPrank"
                type="colored"
                color="red"
                size="sm"
                @click="pranks.stopAllPranks()"
            >
                <RotateCounterClockwiseIcon />
                {{ formatMessage(messages.restoreAll) }}
            </Button>
        </header>

        <section
            aria-label="Toybox widgets"
            class="toybox-grid grid grid-cols-2 gap-4 max-[960px]:grid-cols-1"
            :class="{ 'toybox-gravity-collapse': pranks.gravityCollapse }"
        >
            <ToyboxDailyLuck class="toybox-card toybox-card-1" />
            <ToyboxBigRedButton class="toybox-card toybox-card-2" />
            <ToyboxInstanceRoulette class="toybox-card toybox-card-3" />
            <ToyboxWoodenFish class="toybox-card toybox-card-4" />
            <ToyboxEnchantingTable class="toybox-card toybox-card-5" />
            <ToyboxEnchantCipher class="toybox-card toybox-card-6" />
            <ToyboxExcuseGenerator class="toybox-card toybox-card-7" />
            <ToyboxArcade class="toybox-card toybox-card-8" />
        </section>
    </main>
</template>

<style scoped>
.toybox-card {
    transition: transform 620ms cubic-bezier(0.22, 1.4, 0.36, 1);
}

.toybox-gravity-collapse .toybox-card-1 {
    transform: translateY(34px) rotate(-6deg);
}

.toybox-gravity-collapse .toybox-card-2 {
    transform: translateY(48px) rotate(5deg);
}

.toybox-gravity-collapse .toybox-card-3 {
    transform: translateY(40px) rotate(7deg);
}

.toybox-gravity-collapse .toybox-card-4 {
    transform: translateY(52px) rotate(-8deg);
}

.toybox-gravity-collapse .toybox-card-5 {
    transform: translateY(38px) rotate(-4deg);
}

.toybox-gravity-collapse .toybox-card-6 {
    transform: translateY(54px) rotate(6deg);
}

.toybox-gravity-collapse .toybox-card-7 {
    transform: translateY(44px) rotate(8deg);
}

.toybox-gravity-collapse .toybox-card-8 {
    transform: translateY(36px) rotate(-5deg);
}
</style>
