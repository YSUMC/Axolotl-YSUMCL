<script setup lang="ts">
import { GameIcon, PlayIcon } from '@modrinth/assets'
import { Button, Card, defineMessages, NewModal, useVIntl } from '@modrinth/ui'
import { defineAsyncComponent, ref } from 'vue'

import superBallSprite from '@/assets/axolotl-balls/superball.png?inline'
import axolotlRunSprite from '@/assets/axolotl-run/axolotl.webp?inline'

const AboutAxolotlRun = defineAsyncComponent(() => import('@/components/ui/AboutAxolotlRun.vue'))
const AboutMergeGame = defineAsyncComponent(() => import('@/components/ui/AboutMergeGame.vue'))

type MiniGameId = 'axolotl-run' | 'axolotl-merge'

const { formatMessage } = useVIntl()

const messages = defineMessages({
    title: { id: 'app.toybox.arcade.title', defaultMessage: 'Mini-game arcade' },
    subtitle: {
        id: 'app.toybox.arcade.subtitle',
        defaultMessage: 'Direct shortcuts to the hidden launcher games.',
    },
    runTitle: { id: 'app.toybox.arcade.run.title', defaultMessage: 'Axolotl Run' },
    runDescription: {
        id: 'app.toybox.arcade.run.description',
        defaultMessage: 'Endless underwater runner—dodge coral, grab diamonds and totems.',
    },
    mergeTitle: { id: 'app.toybox.arcade.merge.title', defaultMessage: 'Merge Axolotl' },
    mergeDescription: {
        id: 'app.toybox.arcade.merge.description',
        defaultMessage: 'Drop and combine adorable axolotl orbs into the ultimate rainbow form.',
    },
    play: { id: 'app.toybox.arcade.play', defaultMessage: 'Play now' },
})

const gameModal = ref<InstanceType<typeof NewModal> | null>(null)
const activeGame = ref<MiniGameId | null>(null)

function openGame(game: MiniGameId, event?: MouseEvent) {
    activeGame.value = game
    gameModal.value?.show(event)
}

function closeGame() {
    gameModal.value?.hide()
    activeGame.value = null
}
</script>

<template>
    <Card class="!m-0 flex flex-col gap-4 !p-5">
        <div class="flex items-center gap-2.5">
            <div
                class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-highlight text-brand"
            >
                <GameIcon class="size-5" aria-hidden="true" />
            </div>
            <div>
                <h2 class="m-0 text-lg font-bold text-[var(--color-text-primary)]">
                    {{ formatMessage(messages.title) }}
                </h2>
                <p class="m-0 text-xs text-[var(--color-text-tertiary)]">
                    {{ formatMessage(messages.subtitle) }}
                </p>
            </div>
        </div>

        <div class="flex flex-col gap-3">
            <div
                class="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 p-3.5"
            >
                <div class="flex min-w-0 items-center gap-3">
                    <div
                        class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-surface-3 p-2"
                    >
                        <img
                            :src="axolotlRunSprite"
                            alt=""
                            class="size-full object-contain"
                            draggable="false"
                        />
                    </div>
                    <div class="min-w-0">
                        <h3 class="m-0 text-sm font-bold text-[var(--color-text-primary)]">
                            {{ formatMessage(messages.runTitle) }}
                        </h3>
                        <p class="m-0 mt-1 text-xs leading-snug text-[var(--color-text-tertiary)]">
                            {{ formatMessage(messages.runDescription) }}
                        </p>
                    </div>
                </div>
                <Button
                    type="colored"
                    color="brand"
                    size="sm"
                    class="shrink-0"
                    @click="openGame('axolotl-run', $event)"
                >
                    <PlayIcon />
                    {{ formatMessage(messages.play) }}
                </Button>
            </div>

            <div
                class="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 p-3.5"
            >
                <div class="flex min-w-0 items-center gap-3">
                    <div
                        class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-surface-3 p-2"
                    >
                        <img
                            :src="superBallSprite"
                            alt=""
                            class="size-full object-contain"
                            draggable="false"
                        />
                    </div>
                    <div class="min-w-0">
                        <h3 class="m-0 text-sm font-bold text-[var(--color-text-primary)]">
                            {{ formatMessage(messages.mergeTitle) }}
                        </h3>
                        <p class="m-0 mt-1 text-xs leading-snug text-[var(--color-text-tertiary)]">
                            {{ formatMessage(messages.mergeDescription) }}
                        </p>
                    </div>
                </div>
                <Button
                    type="colored"
                    color="brand"
                    size="sm"
                    class="shrink-0"
                    @click="openGame('axolotl-merge', $event)"
                >
                    <PlayIcon />
                    {{ formatMessage(messages.play) }}
                </Button>
            </div>
        </div>

        <NewModal
            ref="gameModal"
            hide-header
            no-padding
            width="min(880px, calc(96vw - 4rem))"
            max-width="880px"
            :on-hide="() => (activeGame = null)"
        >
            <div class="relative h-[min(620px,80vh)] w-full overflow-hidden bg-surface-1">
                <AboutAxolotlRun v-if="activeGame === 'axolotl-run'" @exit="closeGame" />
                <AboutMergeGame v-else-if="activeGame === 'axolotl-merge'" @exit="closeGame" />
            </div>
        </NewModal>
    </Card>
</template>
