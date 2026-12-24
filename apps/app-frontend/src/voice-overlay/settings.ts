export type Placement = { x: number; y: number }
export type OverlaySettings = Placement & { hideSelf: boolean; hideBot: boolean }

export const defaultPlacement: Placement = { x: 2, y: 50 }

export function parseSettings(raw: string | null): OverlaySettings {
    const defaults = { ...defaultPlacement, hideSelf: false, hideBot: false }
    if (!raw) return defaults
    try {
        const { x, y, hideSelf, hideBot } = JSON.parse(raw)
        return {
            x: Number.isInteger(x) && x >= 0 && x <= 100 ? x : defaults.x,
            y: Number.isInteger(y) && y >= 0 && y <= 100 ? y : defaults.y,
            hideSelf: hideSelf === true,
            hideBot: hideBot === true,
        }
    } catch {
        return defaults
    }
}

// Anchor the marker and the actual list by the same fraction of their available space.
export function placementStyle({ x, y }: Placement) {
    return { left: `${x}%`, top: `${y}%`, transform: `translate(-${x}%, -${y}%)` }
}
