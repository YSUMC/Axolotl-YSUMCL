export type LuckTier =
    | 'cursed'
    | 'unlucky'
    | 'low'
    | 'neutral'
    | 'good'
    | 'great'
    | 'blessed'
    | 'mythic'

export interface BilingualText {
    'zh-CN': string
    'en-US': string
}

export interface DailyLuckRecord {
    date: string
    score: number
    commentaryIndex: number
    goodIndex: number
    badIndex: number
}

export interface DailyLuckDisplay {
    date: string
    score: number
    tier: LuckTier
    isEasterEgg: boolean
    commentary: BilingualText
    goodFor: BilingualText
    avoidFor: BilingualText
}

export const DAILY_LUCK_STORAGE_KEY = 'axolotl-toybox-daily-luck-v1'

export function getDailyLuckDateKey(date: Date = new Date()): string {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

export function getLuckTier(score: number): LuckTier {
    if (score <= 0) return 'cursed'
    if (score < 20) return 'unlucky'
    if (score < 40) return 'low'
    if (score < 60) return 'neutral'
    if (score < 80) return 'good'
    if (score < 95) return 'great'
    if (score < 100) return 'blessed'
    return 'mythic'
}

const EASTER_EGG_COMMENTARIES: Record<number, BilingualText> = {
    0: {
        'zh-CN':
            '0 分？！恭喜触发隐藏成就「基岩底层」——反向欧皇也是欧皇，今天挖矿千万别垂直往下挖！',
        'en-US':
            'ZERO?! Achievement unlocked: Bedrock Bottom. Reverse luck is still rare—just do not dig straight down today.',
    },
    42: {
        'zh-CN': '42！宇宙、生命以及红石电路的终极答案。今天无论干什么都自带神秘加成。',
        'en-US':
            '42! The ultimate answer to life, the universe, and redstone logic. Mysterious cosmic buff active.',
    },
    66: {
        'zh-CN': '66 大顺！今天跑图不卡顿、联机不掉线、村民不抬价。',
        'en-US':
            'Double sixes! Smooth frame rates, zero disconnects, and surprisingly fair villager trades today.',
    },
    88: {
        'zh-CN': '88 发发！箱子里全是绿宝石，下矿拐角就能撞见露头钻石矿脉。',
        'en-US':
            'Lucky 88! Chests brimming with emeralds and exposed diamond veins around every cave corner.',
    },
    99: {
        'zh-CN': '99 分！离满分只差一颗附魔金苹果，可能是美西螈偷偷啃走了那 1 分。',
        'en-US':
            '99! Just one Enchanted Golden Apple shy of perfection—an axolotl probably nibbled the last point.',
    },
    100: {
        'zh-CN':
            '满分 100！！天选美西螈降临！今天附魔必出经验修补，下界堡垒就在传送门门口！',
        'en-US':
            '100/100!! Mythic Blue Axolotl energy! Mending on first enchant and a Nether Fortress right outside your portal!',
    },
}

const TIER_COMMENTARIES: Record<LuckTier, BilingualText[]> = {
    cursed: [EASTER_EGG_COMMENTARIES[0]],
    unlucky: [
        {
            'zh-CN': '非气有点浓：建议随身带三桶水、两把盾牌，并且离苦力怕至少 16 格远。',
            'en-US':
                'Heavy storm clouds today: carry three water buckets, two shields, and stay 16 blocks from creepers.',
        },
        {
            'zh-CN': '今日手气略像刚进下界就踩空，不如先去旁边敲几下美西螈攒点功德。',
            'en-US':
                'Feels like stepping off a Nether ledge. Maybe boop the axolotl nearby to refill your karma first.',
        },
        {
            'zh-CN': '铁镐挖出沙砾塌方预警！今天适合在家种田、撸猫、整理箱子，稳健发育。',
            'en-US':
                'Gravel cave-in warning! Best to stay home farming wheat, petting cats, and sorting chests.',
        },
    ],
    low: [
        {
            'zh-CN': '有点小坎坷，但问题不大——记住：只要身上带了不死图腾，一切皆可挽回。',
            'en-US':
                'A few bumps ahead, nothing fatal—as long as you keep a Totem of Undying in your off-hand.',
        },
        {
            'zh-CN': '村民今天可能稍微有点黑心，建议先放一放刷书，改天再来谈价格。',
            'en-US':
                'Villagers seem stingy today. Maybe postpone librarian rerolls and go explore instead.',
        },
        {
            'zh-CN': '挖矿偶尔会遇到岩浆池，但好消息是：离岩浆近的地方往往藏着钻石！',
            'en-US':
                'You might run into lava pools, though the bright side is diamonds love hiding near lava.',
        },
    ],
    neutral: [
        {
            'zh-CN': '平平无奇的原版生存日：不好不坏，按部就班推进度最舒服。',
            'en-US':
                'A classic vanilla survival day: steady, calm, and ideal for making honest progress.',
        },
        {
            'zh-CN': '人品正好停在黄金分割线附近，今天适合叫上朋友一起建个温馨火柴盒。',
            'en-US':
                'Balanced right down the middle—great weather for building a cozy starter house with friends.',
        },
        {
            'zh-CN': '没有大起大落，也没有突然炸服，平平安安就是最好的 TPS 20。',
            'en-US':
                'No dramatic spikes, no surprise crashes—just peaceful, rock-solid 20 TPS energy.',
        },
    ],
    good: [
        {
            'zh-CN': '小有欧气！今天开箱容易出好货，连钓鱼都能多钓几本附魔书。',
            'en-US':
                'Solid luck! Dungeon chests look generous, and fishing might pull extra enchanted books.',
        },
        {
            'zh-CN': '手气回暖中：现在去整理整合包或下矿探险，大概率一路顺风。',
            'en-US':
                'Warming up nicely—updating modpacks or heading underground should go smoothly.',
        },
        {
            'zh-CN': '美西螈向你吐了个泡泡，看起来今天很适合挑战平时不敢打的 Boss。',
            'en-US':
                'An axolotl blew you a lucky bubble. Good day to challenge a boss you have been putting off.',
        },
    ],
    great: [
        {
            'zh-CN': '欧气爆棚！今天挖远古残骸一炸一片，附魔台仿佛专门为你加班。',
            'en-US':
                'Bursting with luck! Ancient Debris clusters await and the enchanting table is working overtime for you.',
        },
        {
            'zh-CN': '好运拉满！进服不排队，装 Mod 不冲突，帧率稳得像开了优化神光。',
            'en-US':
                'Peak smoothness! Zero mod conflicts, crisp frame rates, and every portal lands somewhere scenic.',
        },
        {
            'zh-CN': '今日自带幸运药水效果，去末地逛一圈说不定连着撞见三艘末地船。',
            'en-US':
                'Walking around with Luck II—an End trip might hand you three End Ships in a row.',
        },
    ],
    blessed: [
        {
            'zh-CN': '天选之子认证！就连最稀有的蓝色美西螈都想往你的水桶里跳。',
            'en-US':
                'Certified chosen one! Even a rare blue axolotl wants to hop straight into your bucket.',
        },
        {
            'zh-CN': '欧皇光环全开：今天不管是抽附魔、找要塞还是联机开荒，闭眼冲就完了！',
            'en-US':
                'Radiant aura unlocked: enchanting, stronghold hunting, or starting a fresh SMP—everything clicks.',
        },
    ],
    mythic: [EASTER_EGG_COMMENTARIES[100]],
}

const GOOD_FOR_POOL: BilingualText[] = [
    { 'zh-CN': '下矿挖钻石 / 探远古城市', 'en-US': 'Diamond mining / Ancient City raids' },
    { 'zh-CN': '给新整合包起个响亮的名字', 'en-US': 'Starting a brand-new modpack' },
    { 'zh-CN': '整理箱子与美化基地', 'en-US': 'Sorting chests & base renovation' },
    { 'zh-CN': '拉上群友一起联机开荒', 'en-US': 'Co-op survival with friends' },
    { 'zh-CN': '在河边悠闲钓鱼刷附魔书', 'en-US': 'Chill fishing for enchanted books' },
    { 'zh-CN': '尝试一套新的光影截图打卡', 'en-US': 'Testing shaders & snapping screenshots' },
    { 'zh-CN': '去地狱高速修一条新冰道', 'en-US': 'Building a Nether ice highway' },
    { 'zh-CN': '备份存档后大胆折腾红石', 'en-US': 'Backing up worlds & tinkering with redstone' },
]

const AVOID_FOR_POOL: BilingualText[] = [
    { 'zh-CN': '不带水桶直接跳大峡谷', 'en-US': 'Jumping into ravines without a water bucket' },
    { 'zh-CN': '深夜 2 点一次性装 80 个新 Mod', 'en-US': 'Installing 80 new mods at 2 AM' },
    { 'zh-CN': '在木屋里测试岩浆垃圾桶', 'en-US': 'Testing lava trash cans inside a wooden house' },
    { 'zh-CN': '不备份就直接升级老存档', 'en-US': 'Upgrading old worlds without a backup' },
    { 'zh-CN': '在末地空岛边缘按错 Shift', 'en-US': 'Releasing Shift near an End island edge' },
    { 'zh-CN': '在满仓库箱子旁边点 TNT', 'en-US': 'Lighting TNT near the storage room' },
    { 'zh-CN': '盯着末影人的眼睛发呆', 'en-US': 'Staring deeply into an Enderman’s eyes' },
    { 'zh-CN': '在下界安心躺上床睡觉', 'en-US': 'Trying to take a nap in the Nether' },
]

function pickIndex(length: number, rng: () => number): number {
    return Math.min(length - 1, Math.floor(rng() * length))
}

export function rollDailyLuck(
    dateKey: string = getDailyLuckDateKey(),
    rng: () => number = Math.random,
): DailyLuckRecord {
    const score = Math.min(100, Math.max(0, Math.floor(rng() * 101)))
    const tier = getLuckTier(score)
    const commentaryPool = TIER_COMMENTARIES[tier]
    return {
        date: dateKey,
        score,
        commentaryIndex: pickIndex(commentaryPool.length, rng),
        goodIndex: pickIndex(GOOD_FOR_POOL.length, rng),
        badIndex: pickIndex(AVOID_FOR_POOL.length, rng),
    }
}

export function resolveDailyLuckDisplay(record: DailyLuckRecord): DailyLuckDisplay {
    const tier = getLuckTier(record.score)
    const easterEgg = EASTER_EGG_COMMENTARIES[record.score]
    const pool = TIER_COMMENTARIES[tier]
    const commentary = easterEgg ?? pool[Math.abs(record.commentaryIndex) % pool.length]
    return {
        date: record.date,
        score: record.score,
        tier,
        isEasterEgg: Boolean(easterEgg),
        commentary,
        goodFor: GOOD_FOR_POOL[Math.abs(record.goodIndex) % GOOD_FOR_POOL.length],
        avoidFor: AVOID_FOR_POOL[Math.abs(record.badIndex) % AVOID_FOR_POOL.length],
    }
}

export function loadStoredDailyLuck(
    dateKey: string = getDailyLuckDateKey(),
    storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage !== 'undefined'
        ? localStorage
        : undefined,
): DailyLuckRecord | null {
    if (!storage) return null
    try {
        const raw = storage.getItem(DAILY_LUCK_STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as Partial<DailyLuckRecord>
        if (
            parsed.date !== dateKey ||
            typeof parsed.score !== 'number' ||
            !Number.isInteger(parsed.score) ||
            parsed.score < 0 ||
            parsed.score > 100
        ) {
            return null
        }
        return {
            date: parsed.date,
            score: parsed.score,
            commentaryIndex:
                typeof parsed.commentaryIndex === 'number' ? parsed.commentaryIndex : 0,
            goodIndex: typeof parsed.goodIndex === 'number' ? parsed.goodIndex : 0,
            badIndex: typeof parsed.badIndex === 'number' ? parsed.badIndex : 0,
        }
    } catch {
        return null
    }
}

export function saveStoredDailyLuck(
    record: DailyLuckRecord,
    storage: Pick<Storage, 'setItem'> | undefined = typeof localStorage !== 'undefined'
        ? localStorage
        : undefined,
): void {
    if (!storage) return
    try {
        storage.setItem(DAILY_LUCK_STORAGE_KEY, JSON.stringify(record))
    } catch {
        // Ignore storage quota errors in restricted environments.
    }
}
