export const NAVIGATION_KEYS = [
    'home',
    'partners',
    'skins',
    'library',
    'discover',
    'screenshots',
    'maps',
    'voice',
    'activities',
    'create',
    'settings',
] as const
export type NavigationKey = (typeof NAVIGATION_KEYS)[number]
export type ClubPage = { id: string; title: string; kind: 'map' | 'website'; url: string }
export type ClubActivity = {
    id: string
    title: string
    kind: 'announcement' | 'event' | 'checkin'
    description: string
    location: string
    url: string | null
    starts_at: string | null
    ends_at: string | null
}
export type ClubExperience = {
    navigation: Record<NavigationKey, boolean>
    pages: ClubPage[]
    activities: ClubActivity[]
}
function record(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {}
}
export function safeClubUrl(value: unknown): string | null {
    if (typeof value !== 'string' || value.length > 2048) return null
    try {
        const url = new URL(value)
        return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
    } catch {
        return null
    }
}
function text(value: unknown, max: number): string {
    return typeof value === 'string' ? value.trim().slice(0, max) : ''
}
function timestamp(value: unknown): string | null {
    return typeof value === 'string' && Number.isFinite(Date.parse(value))
        ? new Date(value).toISOString()
        : null
}
export function normalizeClubExperience(value: unknown, legacyMap?: unknown): ClubExperience {
    const input = record(value)
    const navigation = Object.fromEntries(
        NAVIGATION_KEYS.map((key) => [key, record(input.navigation)[key] !== false]),
    ) as Record<NavigationKey, boolean>
    const pages: ClubPage[] = []
    const ids = new Set<string>()
    for (const raw of Array.isArray(input.pages) ? input.pages.slice(0, 32) : []) {
        const row = record(raw),
            url = safeClubUrl(row.url),
            title = text(row.title, 60),
            id = text(row.id, 64)
        if (
            !/^[a-zA-Z0-9_-]{1,64}$/.test(id) ||
            ids.has(id) ||
            !url ||
            !title ||
            !['map', 'website'].includes(String(row.kind)) ||
            row.enabled === false
        )
            continue
        pages.push({ id, title, url, kind: row.kind as ClubPage['kind'] })
        ids.add(id)
    }
    const legacy = safeClubUrl(legacyMap)
    // Legacy maps remain available until the administrator manages map entries explicitly.
    if (legacy && input.schema !== 1)
        pages.unshift({ id: 'legacy-map', title: '', kind: 'map', url: legacy })
    const activities: ClubActivity[] = []
    ids.clear()
    for (const raw of Array.isArray(input.activities) ? input.activities.slice(0, 100) : []) {
        const row = record(raw),
            id = text(row.id, 64),
            title = text(row.title, 120)
        const starts_at = timestamp(row.starts_at),
            ends_at = timestamp(row.ends_at)
        if (
            !/^[a-zA-Z0-9_-]{1,64}$/.test(id) ||
            ids.has(id) ||
            !title ||
            !['announcement', 'event', 'checkin'].includes(String(row.kind)) ||
            row.enabled === false
        )
            continue
        if (
            (row.kind !== 'announcement' && !starts_at) ||
            (ends_at && (!starts_at || ends_at < starts_at))
        )
            continue
        ids.add(id)
        activities.push({
            id,
            title,
            kind: row.kind as ClubActivity['kind'],
            description: text(row.description, 2000),
            location: text(row.location, 200),
            url: safeClubUrl(row.url),
            starts_at,
            ends_at,
        })
    }
    return { navigation, pages, activities }
}
export function activityState(
    activity: Pick<ClubActivity, 'starts_at' | 'ends_at'>,
    now: number,
): 'upcoming' | 'ongoing' | 'past' | 'notice' {
    if (!activity.starts_at) return 'notice'
    if (Date.parse(activity.starts_at) > now) return 'upcoming'
    if (activity.ends_at && Date.parse(activity.ends_at) <= now) return 'past'
    return 'ongoing'
}
