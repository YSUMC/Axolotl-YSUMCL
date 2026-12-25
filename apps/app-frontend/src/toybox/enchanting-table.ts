import type { BilingualText } from './daily-luck.ts'
import { encodeToSga } from './enchant-cipher.ts'

export type EnchantTargetId =
    | 'diamond-pickaxe'
    | 'netherite-sword'
    | 'elytra'
    | 'axolotl-bucket'
    | 'laptop'
    | 'roommate-bed'

export type EnchantRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'cursed'

export interface EnchantTarget {
    id: EnchantTargetId
    icon: string
    name: BilingualText
}

export interface EnchantmentMod {
    id: string
    name: BilingualText
    cursed?: boolean
    weight: number
}

export interface EnchantSlotOffer {
    slot: 1 | 2 | 3
    levelCost: number
    sgaLabel: string
    clue: BilingualText
}

export interface EnchantRollResult {
    id: string
    target: EnchantTarget
    levelCost: number
    enchantments: EnchantmentMod[]
    rarity: EnchantRarity
    verdict: BilingualText
}

export const ENCHANT_TARGETS: EnchantTarget[] = [
    {
        id: 'diamond-pickaxe',
        icon: '⛏️',
        name: { 'zh-CN': '钻石镐', 'en-US': 'Diamond Pickaxe' },
    },
    {
        id: 'netherite-sword',
        icon: '🗡️',
        name: { 'zh-CN': '下界合金剑', 'en-US': 'Netherite Sword' },
    },
    {
        id: 'elytra',
        icon: '🪽',
        name: { 'zh-CN': '鞘翅', 'en-US': 'Elytra' },
    },
    {
        id: 'axolotl-bucket',
        icon: '🪣',
        name: { 'zh-CN': '美西螈桶', 'en-US': 'Bucket of Axolotl' },
    },
    {
        id: 'laptop',
        icon: '💻',
        name: { 'zh-CN': '游戏本', 'en-US': 'Gaming Laptop' },
    },
    {
        id: 'roommate-bed',
        icon: '🛏️',
        name: { 'zh-CN': '室友的床', 'en-US': 'Roommate’s Bed' },
    },
]

const NORMAL_ENCHANTMENTS: EnchantmentMod[] = [
    { id: 'mending', name: { 'zh-CN': '经验修补', 'en-US': 'Mending' }, weight: 2 },
    { id: 'unbreaking-3', name: { 'zh-CN': '耐久 III', 'en-US': 'Unbreaking III' }, weight: 4 },
    { id: 'fortune-3', name: { 'zh-CN': '时运 III', 'en-US': 'Fortune III' }, weight: 3 },
    { id: 'silk-touch', name: { 'zh-CN': '精准采集', 'en-US': 'Silk Touch' }, weight: 3 },
    { id: 'efficiency-5', name: { 'zh-CN': '效率 V', 'en-US': 'Efficiency V' }, weight: 3 },
    { id: 'sharpness-5', name: { 'zh-CN': '锋利 V', 'en-US': 'Sharpness V' }, weight: 3 },
    { id: 'looting-3', name: { 'zh-CN': '抢夺 III', 'en-US': 'Looting III' }, weight: 3 },
    {
        id: 'axolotl-affinity',
        name: { 'zh-CN': '美西螈亲和 I', 'en-US': 'Axolotl Affinity I' },
        weight: 2,
    },
    {
        id: 'fps-boost-4',
        name: { 'zh-CN': '帧率稳定 IV', 'en-US': 'Frame Stability IV' },
        weight: 2,
    },
    {
        id: 'anti-crash',
        name: { 'zh-CN': '不炸服保护 III', 'en-US': 'Crash Protection III' },
        weight: 2,
    },
    {
        id: 'roommate-mute',
        name: { 'zh-CN': '室友静音 III', 'en-US': 'Roommate Silence III' },
        weight: 2,
    },
    {
        id: 'zero-ping',
        name: { 'zh-CN': '零延迟冲刺 II', 'en-US': 'Zero-Ping Stride II' },
        weight: 2,
    },
]

const CURSED_ENCHANTMENTS: EnchantmentMod[] = [
    {
        id: 'curse-binding',
        name: { 'zh-CN': '绑定诅咒', 'en-US': 'Curse of Binding' },
        cursed: true,
        weight: 3,
    },
    {
        id: 'curse-vanishing',
        name: { 'zh-CN': '消失诅咒', 'en-US': 'Curse of Vanishing' },
        cursed: true,
        weight: 3,
    },
    {
        id: 'curse-lava-magnet',
        name: { 'zh-CN': '岩浆吸引 III', 'en-US': 'Curse of Lava Magnet III' },
        cursed: true,
        weight: 2,
    },
    {
        id: 'curse-gravel-rain',
        name: { 'zh-CN': '沙砾塌方 II', 'en-US': 'Curse of Falling Gravel II' },
        cursed: true,
        weight: 2,
    },
    {
        id: 'curse-tps-drop',
        name: { 'zh-CN': '红石卡服 IV', 'en-US': 'Curse of 4 TPS IV' },
        cursed: true,
        weight: 2,
    },
    {
        id: 'curse-fan-jet',
        name: { 'zh-CN': '风扇起飞 V', 'en-US': 'Curse of Jet-Engine Fans V' },
        cursed: true,
        weight: 2,
    },
    {
        id: 'curse-procrastination',
        name: { 'zh-CN': '再玩五分钟 X', 'en-US': 'Curse of Five More Minutes X' },
        cursed: true,
        weight: 2,
    },
]

const SGA_PHRASES = [
    'klaatu berata niktu',
    'the elder scrolls',
    'water earth fire',
    'galvanize axolotl luck',
    'diamond emerald cube',
    'redstone spark beam',
    'creeper whisper boom',
    'nether star shine',
]

export function generateSlotOffers(rng: () => number = Math.random): EnchantSlotOffer[] {
    const pickPhrase = () =>
        encodeToSga(
            SGA_PHRASES[Math.min(SGA_PHRASES.length - 1, Math.floor(rng() * SGA_PHRASES.length))],
        )

    return [
        {
            slot: 1,
            levelCost: 1,
            sgaLabel: pickPhrase(),
            clue: { 'zh-CN': '微弱附魔波动（1 级）', 'en-US': 'Faint arcane whisper (Lv. 1)' },
        },
        {
            slot: 2,
            levelCost: 15,
            sgaLabel: pickPhrase(),
            clue: { 'zh-CN': '书架共鸣中（15 级）', 'en-US': 'Bookshelf resonance (Lv. 15)' },
        },
        {
            slot: 3,
            levelCost: 30,
            sgaLabel: pickPhrase(),
            clue: {
                'zh-CN': '满级 30 级神抽（高风险高回报）',
                'en-US': 'Full Lv. 30 roll (high stakes)',
            },
        },
    ]
}

function pickWeighted(pool: EnchantmentMod[], rng: () => number): EnchantmentMod {
    const total = pool.reduce((sum, item) => sum + item.weight, 0)
    let threshold = rng() * total
    for (const item of pool) {
        threshold -= item.weight
        if (threshold <= 0) return item
    }
    return pool[pool.length - 1]
}

export function rollEnchantment(
    target: EnchantTarget,
    levelCost: number,
    rng: () => number = Math.random,
): EnchantRollResult {
    const count =
        levelCost >= 30
            ? 2 + Math.floor(rng() * 3) // 2..4
            : levelCost >= 15
              ? 1 + Math.floor(rng() * 3) // 1..3
              : 1 + (rng() < 0.25 ? 1 : 0) // 1..2

    const curseChance = levelCost >= 30 ? 0.34 : levelCost >= 15 ? 0.25 : 0.18
    const picked: EnchantmentMod[] = []
    const usedIds = new Set<string>()

    for (let i = 0; i < count; i++) {
        const useCursed = rng() < curseChance
        const source = useCursed ? CURSED_ENCHANTMENTS : NORMAL_ENCHANTMENTS
        const available = source.filter((item) => !usedIds.has(item.id))
        if (available.length === 0) continue
        const chosen = pickWeighted(available, rng)
        usedIds.add(chosen.id)
        picked.push(chosen)
    }

    const curseCount = picked.filter((item) => item.cursed).length
    const hasMending = picked.some((item) => item.id === 'mending')

    let rarity: EnchantRarity
    let verdict: BilingualText
    if (curseCount >= 2 || (curseCount === picked.length && picked.length > 0)) {
        rarity = 'cursed'
        verdict = {
            'zh-CN': '附魔台散发出一股不祥的紫烟，建议赶紧找砂轮抢救！',
            'en-US': 'Ominous purple smoke rises from the table—grab a grindstone immediately!',
        }
    } else if (picked.length >= 4 && curseCount === 0) {
        rarity = 'legendary'
        verdict = {
            'zh-CN': '毕业神器出炉！！建议立刻改名炫耀到全服公屏！',
            'en-US': 'God-roll masterpiece!! Rename it on an anvil and flex in server chat!',
        }
    } else if ((picked.length >= 3 && curseCount === 0) || (hasMending && curseCount === 0)) {
        rarity = 'epic'
        verdict = {
            'zh-CN': '含金量拉满，这波青金石花得血赚！',
            'en-US': 'Top-tier roll—every piece of Lapis Lazuli paid off handsomely!',
        }
    } else if (curseCount === 1 && picked.length >= 2) {
        rarity = 'rare'
        verdict = {
            'zh-CN': '强是挺强，就是附带了一点点「特色副作用」……',
            'en-US': 'Powerful, sure—just comes with one tiny “character-building” side effect…',
        }
    } else {
        rarity = 'common'
        verdict = {
            'zh-CN': '朴实无华，勉强能用，下次记得多摆几个书架。',
            'en-US': 'Humble and honest. Works fine, maybe place a few more bookshelves next time.',
        }
    }

    return {
        id: `${Date.now()}-${Math.floor(rng() * 100000)}`,
        target,
        levelCost,
        enchantments: picked,
        rarity,
        verdict,
    }
}
