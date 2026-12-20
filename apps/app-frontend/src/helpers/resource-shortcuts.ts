export type ResourceShortcut = { id: string; title: string; path: string }
export function normalizeResourcePath(value: unknown): string | null {
    if (typeof value !== 'string' || value.length > 4096) return null
    const path = value.replaceAll('\\', '/').replace(/\/$/, '')
    if (path === '' || path === '.') return ''
    if (
        path.startsWith('/') ||
        /[:<>"|?*]/.test(path) ||
        [...path].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
    )
        return null
    const parts = path.split('/')
    if (
        parts.some(
            (part) =>
                !part ||
                part === '.' ||
                part === '..' ||
                /[ .]$/.test(part) ||
                /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part),
        )
    )
        return null
    return parts.join('/')
}
export function relativeResourcePath(root: string, chosen: string): string | null {
    const base = root.replaceAll('\\', '/').replace(/\/$/, ''),
        target = chosen.replaceAll('\\', '/').replace(/\/$/, '')
    const windows = /^[a-z]:/i.test(base) || base.startsWith('//')
    const compareBase = windows ? base.toLowerCase() : base,
        compareTarget = windows ? target.toLowerCase() : target
    if (compareBase === compareTarget) return ''
    if (!compareTarget.startsWith(compareBase + '/')) return null
    return normalizeResourcePath(target.slice(base.length + 1))
}
export function normalizeResourceShortcuts(value: unknown): ResourceShortcut[] {
    const items: ResourceShortcut[] = [],
        ids = new Set<string>()
    for (const row of Array.isArray(value) ? value.slice(0, 32) : []) {
        if (
            !row ||
            typeof row.id !== 'string' ||
            row.id.length > 64 ||
            ids.has(row.id) ||
            typeof row.title !== 'string' ||
            !row.title.trim()
        )
            continue
        const path = normalizeResourcePath(row.path)
        if (path === null) continue
        items.push({ id: row.id, title: row.title.trim().slice(0, 60), path })
        ids.add(row.id)
    }
    return items
}
