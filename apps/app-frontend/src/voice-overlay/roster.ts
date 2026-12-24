export type Member = { id: number; name: string; speaking: boolean; muted: boolean }
export type Roster = { members: Member[]; extra: number }

export function parseRoster(data: unknown): Roster | null {
    if (!data || typeof data !== 'object' || !('members' in data) || !('extra' in data)) return null
    const { members, extra } = data
    if (
        !Array.isArray(members) ||
        members.length > 6 ||
        typeof extra !== 'number' ||
        !Number.isInteger(extra) ||
        extra < 0 ||
        extra > 65535 ||
        (extra > 0 && members.length !== 6)
    )
        return null
    const rows: Member[] = []
    const ids = new Set<number>()
    for (const item of members) {
        if (!item || typeof item !== 'object') return null
        const { id, name, speaking, muted } = item
        if (
            !Number.isInteger(id) ||
            id < 1 ||
            id > 65535 ||
            ids.has(id) ||
            typeof speaking !== 'boolean' ||
            typeof muted !== 'boolean'
        )
            return null
        ids.add(id)
        // A single unusable display name should not remove everyone else.
        if (
            typeof name !== 'string' ||
            !name.trim() ||
            name.length > 64 ||
            /[\p{Cc}\p{Bidi_Control}]/u.test(name)
        )
            continue
        rows.push({ id, name: name.trim(), speaking: speaking && !muted, muted })
    }
    if (members.length && !rows.length) return null
    return { members: rows, extra }
}
