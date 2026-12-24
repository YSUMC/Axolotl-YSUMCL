export type LyricLine = { timeMs: number; text: string; translation: string }
export type Track = {
    type: 'track'
    trackId: string
    title: string
    artist: string
    durationMs: number
    lyrics: LyricLine[]
}
export type Playback = {
    type: 'playback'
    trackId: string
    positionMs: number
    timestamp: number
    playing: boolean
}
export type LyricsStyle = {
    size: number
    color: string
    opacity: number
    blur: number
    shadow: number
    font: 'sans' | 'serif' | 'rounded'
    stroke: boolean
}
export type LyricsOptions = {
    locked: boolean
    dual: boolean
    bilingual: boolean
    canSwitch: boolean
}
export type LyricsLabels = Record<keyof typeof import('./voice-lobby').lyricsMessages, string>
export type LyricEvent = Track | Playback | { type: 'clear' }
export type OverlayEvent =
    LyricEvent | { type: 'options'; options: LyricsOptions; labels: LyricsLabels }

function text(value: unknown) {
    return typeof value === 'string' ? value.trim().slice(0, 512) : ''
}

export function parseLyricsMessage(value: unknown): LyricEvent | null {
    if (!value || typeof value !== 'object') return null
    const data = value as Record<string, unknown>
    if (data.type === 'clear') return { type: 'clear' }
    const trackId = text(data.trackId)
    if (!trackId) return null
    if (data.type === 'playback') {
        const { positionMs, timestamp, playing } = data
        if (
            typeof positionMs !== 'number' ||
            !Number.isFinite(positionMs) ||
            positionMs < 0 ||
            typeof timestamp !== 'number' ||
            !Number.isFinite(timestamp) ||
            typeof playing !== 'boolean'
        )
            return null
        return { type: 'playback', trackId, positionMs, timestamp, playing }
    }
    if (data.type !== 'track' || !Array.isArray(data.lyrics) || data.lyrics.length > 5000)
        return null
    const lyrics: LyricLine[] = []
    for (const line of data.lyrics) {
        if (!line || !Number.isFinite(line.timeMs) || line.timeMs < 0 || !text(line.text)) continue
        lyrics.push({
            timeMs: line.timeMs,
            text: text(line.text),
            translation: text(line.translation),
        })
    }
    lyrics.sort((a, b) => a.timeMs - b.timeMs)
    return {
        type: 'track',
        trackId,
        title: text(data.title),
        artist: text(data.artist),
        durationMs:
            typeof data.durationMs === 'number' && Number.isFinite(data.durationMs)
                ? data.durationMs
                : 0,
        lyrics,
    }
}

// Match the 350 ms lead used in WebSpeak's lyric view. The music bot plays at 1x.
export function lyricAt(track: Track, playback: Playback, now: number) {
    if (track.trackId !== playback.trackId) return null
    const elapsed = playback.playing ? Math.max(0, now - playback.timestamp) : 0
    const position = playback.positionMs + elapsed
    if (playback.playing && track.durationMs > 0 && position >= track.durationMs) return null
    let low = 0
    let high = track.lyrics.length
    while (low < high) {
        const mid = (low + high) >>> 1
        if (track.lyrics[mid].timeMs <= position + 350) low = mid + 1
        else high = mid
    }
    const line = track.lyrics[low - 1] ?? {
        timeMs: 0,
        text: track.title,
        translation: track.artist,
    }
    return { ...line, next: track.lyrics[low]?.text ?? '' }
}
