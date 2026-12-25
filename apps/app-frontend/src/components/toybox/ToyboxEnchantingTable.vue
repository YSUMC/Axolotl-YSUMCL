<script setup lang="ts">
import { CrownIcon, SparklesIcon } from '@modrinth/assets'
import { Button, Card, defineMessages, TagItem, useVIntl } from '@modrinth/ui'
import { computed, ref } from 'vue'

import {
    ENCHANT_TARGETS,
    type EnchantRarity,
    type EnchantRollResult,
    type EnchantTargetId,
    generateSlotOffers,
    rollEnchantment,
} from '@/toybox/enchanting-table'
import { pickBilingual } from '@/toybox/locale'

const { formatMessage, locale } = useVIntl()

const messages = defineMessages({
    title: { id: 'app.toybox.enchanting.title', defaultMessage: 'Lv. 30 Enchanting Table' },
    subtitle: {
        id: 'app.toybox.enchanting.subtitle',
        defaultMessage: 'Spend virtual XP levels for serious or deeply cursed rolls.',
    },
    xpLevel: { id: 'app.toybox.enchanting.xp', defaultMessage: 'Lv. {level}' },
    refillXp: { id: 'app.toybox.enchanting.refill', defaultMessage: 'Drink XP bottle (+30)' },
    levelRequired: { id: 'app.toybox.enchanting.cost', defaultMessage: 'Lv. {cost}' },
    notEnoughXp: {
        id: 'app.toybox.enchanting.low-xp',
        defaultMessage: 'Not enough XP—drink an XP bottle!',
    },
    rarityCommon: { id: 'app.toybox.enchanting.rarity.common', defaultMessage: 'Common' },
    rarityRare: { id: 'app.toybox.enchanting.rarity.rare', defaultMessage: 'Rare' },
    rarityEpic: { id: 'app.toybox.enchanting.rarity.epic', defaultMessage: 'Epic' },
    rarityLegendary: { id: 'app.toybox.enchanting.rarity.legendary', defaultMessage: 'God roll' },
    rarityCursed: { id: 'app.toybox.enchanting.rarity.cursed', defaultMessage: 'Cursed!' },
    recentRolls: { id: 'app.toybox.enchanting.recent', defaultMessage: 'Recent rolls' },
})

const rarityMessageMap: Record<EnchantRarity, (typeof messages)[keyof typeof messages]> = {
    common: messages.rarityCommon,
    rare: messages.rarityRare,
    epic: messages.rarityEpic,
    legendary: messages.rarityLegendary,
    cursed: messages.rarityCursed,
}

const selectedTargetId = ref<EnchantTargetId>('diamond-pickaxe')
const xpLevels = ref(30)
const offers = ref(generateSlotOffers())
const lastRoll = ref<EnchantRollResult | null>(null)
const history = ref<EnchantRollResult[]>([])

const selectedTarget = computed(
    () => ENCHANT_TARGETS.find((item) => item.id === selectedTargetId.value) ?? ENCHANT_TARGETS[0],
)

function refillXp() {
    xpLevels.value += 30
}

function handleEnchant(levelCost: number) {
    if (xpLevels.value < levelCost) return
    xpLevels.value = Math.max(0, xpLevels.value - Math.min(3, Math.ceil(levelCost / 10)))
    const result = rollEnchantment(selectedTarget.value, levelCost)
    lastRoll.value = result
    history.value = [result, ...history.value].slice(0, 4)
    offers.value = generateSlotOffers()
}

function rarityBorderClass(rarity: EnchantRarity): string {
    if (rarity === 'cursed') return 'border-red bg-highlight-red'
    if (rarity === 'legendary') return 'border-brand bg-brand-highlight'
    if (rarity === 'epic') return 'border-purple bg-highlight-purple'
    return 'border-surface-5 bg-surface-2'
}
</script>

<template>
    <Card class="!m-0 flex flex-col justify-between gap-4 !p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-center gap-2.5">
                <div
                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-highlight-purple text-purple"
                >
                    <CrownIcon class="size-5" aria-hidden="true" />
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
            <div class="flex items-center gap-2">
                <span
                    class="rounded-full bg-highlight-green px-2.5 py-1 text-xs font-bold tabular-nums text-brand-green"
                >
                    {{ formatMessage(messages.xpLevel, { level: xpLevels }) }}
                </span>
                <Button type="base" size="xs" @click="refillXp">
                    <SparklesIcon />
                    {{ formatMessage(messages.refillXp) }}
                </Button>
            </div>
        </div>

        <div class="flex flex-wrap gap-1.5">
            <Button
                v-for="target in ENCHANT_TARGETS"
                :key="target.id"
                :type="selectedTargetId === target.id ? 'colored' : 'base'"
                :color="selectedTargetId === target.id ? 'brand' : undefined"
                size="xs"
                @click="selectedTargetId = target.id"
            >
                <span>{{ target.icon }}</span>
                {{ pickBilingual(target.name, locale) }}
            </Button>
        </div>

        <div class="flex flex-col gap-2">
            <button
                v-for="offer in offers"
                :key="offer.slot"
                type="button"
                :disabled="xpLevels < offer.levelCost"
                class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-solid border-surface-5 bg-surface-2 px-3.5 py-2.5 text-left transition-colors hover:border-brand disabled:cursor-not-allowed disabled:opacity-45"
                @click="handleEnchant(offer.levelCost)"
            >
                <div class="min-w-0 flex-1">
                    <div
                        class="truncate font-mono text-xs tracking-wide text-[var(--color-text-tertiary)]"
                    >
                        {{ offer.sgaLabel }}
                    </div>
                    <div class="mt-0.5 text-xs font-semibold text-[var(--color-text-primary)]">
                        {{ pickBilingual(offer.clue, locale) }}
                    </div>
                </div>
                <span
                    class="shrink-0 rounded-md bg-highlight-green px-2 py-1 text-xs font-bold tabular-nums text-brand-green"
                >
                    {{ formatMessage(messages.levelRequired, { cost: offer.levelCost }) }}
                </span>
            </button>
            <p v-if="xpLevels < 30" class="m-0 text-xs text-[var(--color-text-tertiary)]">
                {{ formatMessage(messages.notEnoughXp) }}
            </p>
        </div>

        <div
            v-if="lastRoll"
            class="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-solid p-3.5"
            :class="rarityBorderClass(lastRoll.rarity)"
        >
            <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold text-[var(--color-text-primary)]">
                    {{ lastRoll.target.icon }} {{ pickBilingual(lastRoll.target.name, locale) }}
                </span>
                <TagItem>{{ formatMessage(rarityMessageMap[lastRoll.rarity]) }}</TagItem>
            </div>
            <div class="flex flex-wrap gap-1.5">
                <span
                    v-for="mod in lastRoll.enchantments"
                    :key="mod.id"
                    class="rounded-md px-2 py-0.5 text-xs font-semibold"
                    :class="
                        mod.cursed
                            ? 'bg-highlight-red text-red'
                            : 'bg-surface-4 text-[var(--color-text-primary)]'
                    "
                >
                    {{ pickBilingual(mod.name, locale) }}
                </span>
            </div>
            <p class="m-0 text-xs text-[var(--color-text-default)]">
                {{ pickBilingual(lastRoll.verdict, locale) }}
            </p>
        </div>

        <div v-if="history.length > 1" class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="text-[var(--color-text-tertiary)]"
                >{{ formatMessage(messages.recentRolls) }}:</span
            >
            <span
                v-for="item in history.slice(1)"
                :key="item.id"
                class="rounded bg-surface-2 px-2 py-0.5 text-[var(--color-text-tertiary)]"
            >
                {{ item.target.icon }} {{ formatMessage(rarityMessageMap[item.rarity]) }}
            </span>
        </div>
    </Card>
</template>
