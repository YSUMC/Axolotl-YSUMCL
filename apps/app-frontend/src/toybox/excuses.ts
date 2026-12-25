import type { BilingualText } from './daily-luck.ts'

export type ExcuseCategory = 'all' | 'server-crash' | 'death' | 'bail'

export interface ExcuseEntry {
    id: string
    category: Exclude<ExcuseCategory, 'all'>
    text: BilingualText
}

export const EXCUSE_POOL: ExcuseEntry[] = [
    {
        id: 'crash-sunspot',
        category: 'server-crash',
        text: {
            'zh-CN': '绝对不是我红石卡服，是刚才太阳黑子爆发干扰了服务器 TPS。',
            'en-US':
                'It was definitely not my redstone clock—a solar flare just disrupted the server TPS.',
        },
    },
    {
        id: 'crash-chunk-coffee',
        category: 'server-crash',
        text: {
            'zh-CN': '我只是把 128 个刷铁机叠在出生点区块，谁知道它们会一起下班啊！',
            'en-US':
                'I only stacked 128 iron farms in the spawn chunks—how was I supposed to know they would unionize?',
        },
    },
    {
        id: 'crash-villager-tax',
        category: 'server-crash',
        text: {
            'zh-CN': '服务器崩溃说明村民 AI 觉醒了，我正在替大家压制奇点。',
            'en-US':
                'The server crashed because villager AI achieved sentience. I am bravely containing the singularity.',
        },
    },
    {
        id: 'crash-tnt-stress-test',
        category: 'server-crash',
        text: {
            'zh-CN': '那不叫炸服，那叫「极限并发物理引擎压力测试」，报告我稍后提交。',
            'en-US':
                'That was not griefing; it was an authorized high-concurrency TNT physics benchmark.',
        },
    },
    {
        id: 'crash-gc-nap',
        category: 'server-crash',
        text: {
            'zh-CN': 'JVM 垃圾回收突然陷入深度思考，与我刚生成的 4000 只鸡毫无关系。',
            'en-US':
                'The JVM garbage collector entered deep meditation—totally unrelated to the 4,000 chickens I spawned.',
        },
    },
    {
        id: 'crash-mod-conflict',
        category: 'server-crash',
        text: {
            'zh-CN': '报错日志里明明写着 NullPointerException，这明显是虚空生物干的。',
            'en-US':
                'The crash log literally says NullPointerException—clearly the work of void entities.',
        },
    },
    {
        id: 'death-water-bucket',
        category: 'death',
        text: {
            'zh-CN': '我落地水按出来了！是鼠标微动延迟 3 毫秒背叛了我！',
            'en-US':
                'I totally hit the MLG water bucket! My mouse switch betrayed me by 3 milliseconds!',
        },
    },
    {
        id: 'death-creeper-stealth',
        category: 'death',
        text: {
            'zh-CN': '那只苦力怕穿了消音鞋，它贴脸的时候耳机里甚至没放 BGM。',
            'en-US':
                'That creeper was wearing stealth boots—it made zero sound until the screen turned red.',
        },
    },
    {
        id: 'death-shift-key',
        category: 'death',
        text: {
            'zh-CN': '不是我掉进末地虚空，是 Shift 键突然触发了粘滞键弹窗把我推下去的。',
            'en-US':
                'I did not fall into the End void—Sticky Keys popped up and personally shoved me off.',
        },
    },
    {
        id: 'death-lava-swim',
        category: 'death',
        text: {
            'zh-CN': '我只是想验证一下抗火药水还剩几秒，实测结果是还剩 0 秒。',
            'en-US':
                'I was only testing how many seconds of Fire Resistance I had left. Turns out it was zero.',
        },
    },
    {
        id: 'death-warden-sneak',
        category: 'death',
        text: {
            'zh-CN': '我全程潜行没发出一点声音，是监守者听到了我心跳太快。',
            'en-US':
                'I crouched the entire time—the Warden only found me because my heartbeat was too loud.',
        },
    },
    {
        id: 'death-skeleton-aimbot',
        category: 'death',
        text: {
            'zh-CN': '刚才那只小白绝对开了预判自瞄，三箭全中我还带击退连招。',
            'en-US':
                'That skeleton was running predictive aimbot—three headshots in midair is statistically impossible.',
        },
    },
    {
        id: 'bail-axolotl-walk',
        category: 'bail',
        text: {
            'zh-CN': '先下了兄弟们，家里的美西螈吵着要出去遛弯，晚点上号。',
            'en-US':
                'Gotta run everyone, my pet axolotl is demanding a walk. Catch you on the server later.',
        },
    },
    {
        id: 'bail-modpack-sorting',
        category: 'bail',
        text: {
            'zh-CN': '我不是鸽子，我是在启动器里认真调了三小时光影参数，忘记进服了。',
            'en-US':
                'I did not flake—I spent three hours tweaking shader settings in the launcher and forgot to join.',
        },
    },
    {
        id: 'bail-dorm-power',
        category: 'bail',
        text: {
            'zh-CN': '宿舍马上熄灯断电了，再不下线我的存档就要和物理法则硬碰硬了。',
            'en-US':
                'Dorm lights-out is in two minutes—if I do not log off now, my save file fights gravity.',
        },
    },
    {
        id: 'bail-homework-boss',
        category: 'bail',
        text: {
            'zh-CN': '高数/ddl 这个隐藏 Boss 突然刷在我脸上了，我得先去清个日常任务。',
            'en-US':
                'A secret raid boss called "Tomorrow’s Deadline" just spawned on me. Need to clear it first.',
        },
    },
    {
        id: 'bail-chunk-lost',
        category: 'bail',
        text: {
            'zh-CN':
                '我本来已经走到集合点了，结果迷路进了繁茂洞穴，现在在和发光鱿鱼大眼瞪小眼。',
            'en-US':
                'I was almost at the meetup point, got lost in a lush cave, and am now in a staring contest with a glow squid.',
        },
    },
    {
        id: 'bail-villager-meeting',
        category: 'bail',
        text: {
            'zh-CN': '今晚要给 40 个村民排班表，属于重大基建会议，明天再一起下矿！',
            'en-US':
                'Emergency urban-planning meeting with 40 villagers tonight. Mining trip rescheduled to tomorrow!',
        },
    },
]

export function pickExcuse(
    category: ExcuseCategory,
    previousId?: string | null,
    rng: () => number = Math.random,
): ExcuseEntry {
    const candidates =
        category === 'all' ? EXCUSE_POOL : EXCUSE_POOL.filter((entry) => entry.category === category)
    const filtered =
        candidates.length > 1 && previousId
            ? candidates.filter((entry) => entry.id !== previousId)
            : candidates
    const index = Math.min(filtered.length - 1, Math.floor(rng() * filtered.length))
    return filtered[index]
}
