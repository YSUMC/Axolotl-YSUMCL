import { safeClubUrl } from './club-experience.ts'

export const CLUB_WIDGETS = [
    'welcome',
    'account',
    'catalog',
    'activities',
    'maps',
    'links',
] as const
export type ClubWidgetKind = (typeof CLUB_WIDGETS)[number]
export type ClubWidget = {
    id: ClubWidgetKind
    width: number
    height: number | null
    visible: boolean
    position: { x: number; y: number } | null
}
export type ClubLink = { id: string; title: string; url: string }
export type ClubHome = { version: 3; widgets: ClubWidget[]; links: ClubLink[] }
export function clampWidgetWidth(width: number) {
    return Math.round(Math.min(100, Math.max(5, width)) * 100) / 100
}
export function clampWidgetHeight(height: number) {
    return Math.round(Math.min(2000, Math.max(120, height)))
}
export function clampWidgetPosition(x: number, y: number) {
    return {
        x: Math.round(Math.max(0, Math.min(100, x)) * 100) / 100,
        y: Math.round(Math.max(0, Math.min(20000, y))),
    }
}
export type ClubWidgetRect = { x: number; y: number; width: number; height: number }
export function widgetPixelWidth(width: number, canvas: number) {
    return Math.min(canvas, Math.max(160, ((canvas + 16) * width) / 100 - 16))
}
export function widgetPercentWidth(width: number, canvas: number) {
    return clampWidgetWidth(((width + 16) / (canvas + 16)) * 100)
}
/** Unplaced widgets are arranged once; explicitly positioned widgets never push each other. */
export function layoutClubWidgets(
    widgets: ClubWidget[],
    canvas: number,
    heights: Partial<Record<ClubWidgetKind, number>>,
) {
    const result = {} as Record<ClubWidgetKind, ClubWidgetRect>
    let x = 0,
        y = 0,
        rowHeight = 0
    for (const widget of widgets) {
        if (!widget.position) continue
        const width = widgetPixelWidth(widget.width, canvas)
        const height = widget.height ?? heights[widget.id] ?? 240
        result[widget.id] = {
            x: Math.min(canvas - width, (widget.position.x / 100) * canvas),
            y: widget.position.y,
            width,
            height,
        }
        y = Math.max(y, widget.position.y + height + 24)
    }
    for (const widget of widgets) {
        if (widget.position) continue
        const width = widgetPixelWidth(widget.width, canvas)
        const height = widget.height ?? heights[widget.id] ?? 240
        if (x && x + width > canvas + 0.5) {
            x = 0
            y += rowHeight + 24
            rowHeight = 0
        }
        result[widget.id] = { x, y, width, height }
        x += width + 16
        rowHeight = Math.max(rowHeight, height)
    }
    return result
}
export function normalizeClubHome(raw: unknown, fullWelcome = false): ClubHome {
    const input = raw && typeof raw === 'object' ? (raw as Partial<ClubHome>) : {}
    const widgets: ClubWidget[] = [],
        links: ClubLink[] = []
    const seen = new Set<string>()
    for (const entry of Array.isArray(input.widgets) ? input.widgets : []) {
        if (!entry || !CLUB_WIDGETS.includes(entry.id) || seen.has(entry.id)) continue
        // Keep the original storage key so existing half/full-width layouts migrate in place.
        const legacy = entry as ClubWidget & { wide?: boolean }
        widgets.push({
            id: entry.id,
            width:
                typeof entry.width === 'number' && Number.isFinite(entry.width)
                    ? clampWidgetWidth(entry.width)
                    : legacy.wide === true || (fullWelcome && entry.id === 'welcome')
                      ? 100
                      : 50,
            height:
                typeof entry.height === 'number' && Number.isFinite(entry.height)
                    ? clampWidgetHeight(entry.height)
                    : null,
            visible: entry.visible !== false,
            position:
                entry.position &&
                typeof entry.position.x === 'number' &&
                Number.isFinite(entry.position.x) &&
                typeof entry.position.y === 'number' &&
                Number.isFinite(entry.position.y)
                    ? clampWidgetPosition(entry.position.x, entry.position.y)
                    : null,
        })
        seen.add(entry.id)
    }
    for (const id of CLUB_WIDGETS)
        if (!seen.has(id))
            widgets.push({
                id,
                width: id === 'catalog' || (fullWelcome && id === 'welcome') ? 100 : 50,
                height: null,
                visible: true,
                position: null,
            })
    seen.clear()
    for (const entry of Array.isArray(input.links) ? input.links.slice(0, 32) : []) {
        if (
            !entry ||
            typeof entry.id !== 'string' ||
            entry.id.length > 64 ||
            seen.has(entry.id) ||
            typeof entry.title !== 'string' ||
            !entry.title.trim()
        )
            continue
        const url = safeClubUrl(entry.url)
        if (!url) continue
        links.push({ id: entry.id, title: entry.title.trim().slice(0, 60), url })
        seen.add(entry.id)
    }
    return { version: 3, widgets, links }
}
