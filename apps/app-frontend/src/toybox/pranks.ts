import type { BilingualText } from './daily-luck.ts'

export type PrankId =
    | 'spin-window'
    | 'rickroll'
    | 'ysumc-portal'
    | 'disco-colors'
    | 'creeper-ambush'
    | 'dinnerbone'
    | 'runaway-button'
    | 'gravity-collapse'
    | 'axolotl-invasion'
    | 'fake-crash'

export interface PrankDefinition {
    id: PrankId
    title: BilingualText
    summary: BilingualText
    requiresEpilepsyWarning?: boolean
    externalUrl?: string
}

export const RICKROLL_URL = 'https://www.bilibili.com/video/BV1GJ411x7h7/'
export const YSUMC_URL = 'https://ysumc.net'

export const PRANK_CATALOG: PrankDefinition[] = [
    {
        id: 'spin-window',
        title: { 'zh-CN': '窗口大风车', 'en-US': 'Spinning Launcher' },
        summary: {
            'zh-CN': '启动器开启 360° 永动陀螺模式！随时按 Esc 或顶部按钮急停。',
            'en-US': 'The launcher has entered infinite 360° spin mode! Press Esc anytime to stop.',
        },
    },
    {
        id: 'rickroll',
        title: { 'zh-CN': '你被骗了', 'en-US': 'Classic Rickroll' },
        summary: {
            'zh-CN': 'Never gonna give you up~ 已在外部浏览器为你打开经典名曲！',
            'en-US': 'Never gonna give you up~ Opened the classic video in your browser!',
        },
        externalUrl: RICKROLL_URL,
    },
    {
        id: 'ysumc-portal',
        title: { 'zh-CN': '燕大 MC 传送门', 'en-US': 'YSUMC Portal' },
        summary: {
            'zh-CN': '已激活下界传送门，带你直达 ysumc.net！',
            'en-US': 'Portal lit! Warping your browser straight to ysumc.net!',
        },
        externalUrl: YSUMC_URL,
    },
    {
        id: 'disco-colors',
        title: { 'zh-CN': '启动器狂欢迪厅', 'en-US': 'RGB Disco Chaos' },
        summary: {
            'zh-CN': '光敏安全确认后开启疯狂变色模式，按 Esc 或顶部按钮立刻复原。',
            'en-US': 'Crazy color cycling after photosensitive confirmation. Press Esc anytime to stop.',
        },
        requiresEpilepsyWarning: true,
    },
    {
        id: 'creeper-ambush',
        title: { 'zh-CN': '苦力怕贴脸突袭', 'en-US': 'Creeper Ambush' },
        summary: {
            'zh-CN': 'Ssssss…… 快跑！已经来不及了！',
            'en-US': 'Ssssss… Run! Wait, too late!',
        },
    },
    {
        id: 'dinnerbone',
        title: { 'zh-CN': 'Dinnerbone 倒立世界', 'en-US': 'Dinnerbone Flip' },
        summary: {
            'zh-CN': '你给启动器贴上了「Dinnerbone」命名牌，现在世界倒过来了。',
            'en-US': 'You applied a “Dinnerbone” name tag to the launcher. Welcome upside down.',
        },
    },
    {
        id: 'runaway-button',
        title: { 'zh-CN': '按钮长腿逃跑', 'en-US': 'Runaway Button' },
        summary: {
            'zh-CN': '大红按钮决定自己长脚跑路，有本事抓住它再点一次！',
            'en-US':
                'The Big Red Button grew legs and refuses to be pressed again—catch it if you can!',
        },
    },
    {
        id: 'gravity-collapse',
        title: { 'zh-CN': '重力失效散架', 'en-US': 'Gravity Collapse' },
        summary: {
            'zh-CN': '玩具箱的重力常量突然出错，所有卡片都塌下去了！',
            'en-US': 'Gravity broke inside the Toybox—every card just tumbled down!',
        },
    },
    {
        id: 'axolotl-invasion',
        title: { 'zh-CN': '美西螈大军入侵', 'en-US': 'Axolotl Invasion' },
        summary: {
            'zh-CN': '一群美西螈冲进启动器游来游去，点它们还会冒爱心！',
            'en-US': 'A squad of axolotls invaded the launcher! Click them for hearts!',
        },
    },
    {
        id: 'fake-crash',
        title: { 'zh-CN': '高仿假崩溃蓝屏', 'en-US': 'Fake Crash Screen' },
        summary: {
            'zh-CN': '纯属整活！你的存档和钻石完好无损，点任意位置立刻返回。',
            'en-US':
                'Just a prank! Your saves and diamonds are completely safe—click anywhere to close.',
        },
    },
]

export function getPrankById(id: PrankId): PrankDefinition {
    const found = PRANK_CATALOG.find((item) => item.id === id)
    if (!found) {
        throw new Error(`Unknown prank id: ${id}`)
    }
    return found
}

/**
 * Shuffle-bag picker so consecutive clicks explore the whole catalog before
 * repeating, while never repeating the immediately preceding prank.
 */
export function pickNextPrank(
    recentIds: PrankId[],
    rng: () => number = Math.random,
): PrankDefinition {
    const allIds = PRANK_CATALOG.map((item) => item.id)
    const lastId = recentIds[recentIds.length - 1]
    const seenInCycle = new Set(recentIds.slice(-(allIds.length - 1)))
    let pool = allIds.filter((id) => !seenInCycle.has(id))
    if (pool.length === 0) {
        pool = allIds.filter((id) => id !== lastId)
    }
    const chosenId = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
    return getPrankById(chosenId)
}

export function getButtonTaunt(clickCount: number): BilingualText {
    if (clickCount === 0) {
        return {
            'zh-CN': '上面明明白白写着「千万别点」，你该不会真的手痒吧？',
            'en-US': 'It literally says DO NOT PRESS. Surely you have self-control?',
        }
    }
    if (clickCount === 1) {
        return {
            'zh-CN': '我就知道你会点……现在后悔还来得及。',
            'en-US': 'I knew you would press it… Still time to walk away.',
        }
    }
    if (clickCount <= 3) {
        return {
            'zh-CN': '怎么还在点？！再点下去启动器要报警了！',
            'en-US': 'Why are you still pressing it?! The launcher is filing a complaint!',
        }
    }
    if (clickCount <= 7) {
        return {
            'zh-CN': '已经停不下来了对吧，你的红石手速果然名不虚传。',
            'en-US': 'Cannot stop now, huh? True redstone-engineer curiosity.',
        }
    }
    if (clickCount <= 15) {
        return {
            'zh-CN': '警告：大红按钮已对你产生心理阴影，并正在酝酿下一次整活。',
            'en-US': 'Warning: the Big Red Button is now plotting its revenge.',
        }
    }
    return {
        'zh-CN': '你已经点了这么多次……尊贵的「混沌测试首席工程师」，请继续。',
        'en-US': 'That many presses?! Carry on, Chief Chaos Officer.',
    }
}
