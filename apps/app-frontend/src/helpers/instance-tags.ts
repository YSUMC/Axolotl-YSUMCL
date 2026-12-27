export const instanceTags = ['permanent', 'event', 'minigame', 'modded'] as const
export type InstanceTag = (typeof instanceTags)[number]

export function normalizeInstanceTags(value: unknown): InstanceTag[] {
    return instanceTags.filter((tag) => Array.isArray(value) && value.includes(tag))
}
