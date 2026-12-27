import './overlay.css'

import { emitTo, listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'

import {
    lyricAt,
    type LyricsOptions,
    type LyricsStyle,
    type OverlayEvent,
    type Playback,
    type Track,
} from '@/helpers/lyrics'

import { createLyricsToolbar } from './toolbar'
import css from './toolbar.css?inline'

const overlay = getCurrentWindow()
const main = document.querySelector('main')!
const host = document.getElementById('toolbar')!
const lines = document.getElementById('lines')!
const primary = document.getElementById('primary')!
const translation = document.getElementById('translation')!
let toolbar: ReturnType<typeof createLyricsToolbar> | undefined
let options: LyricsOptions | undefined
let idle = ''
let size = 36
let blur = 0
let track: Track | undefined
let clock: Playback | undefined
let lastSync = 0
let hintUntil = 0
let visible = false
let previous: string | undefined

function fit(element: HTMLElement, fontSize: number) {
    element.style.fontSize = fontSize + 'px'
    if (element.scrollWidth > element.clientWidth) {
        element.style.fontSize =
            Math.max(14, Math.floor((fontSize * element.clientWidth) / element.scrollWidth)) + 'px'
    }
}

function render() {
    if (!options) return
    const now = Date.now()
    const line = track && clock && now - lastSync < 18000 ? lyricAt(track, clock, now) : null
    const adjusting = !options.locked && (host.hasAttribute('data-open') || main.matches(':hover'))
    const top = line?.text || (now < hintUntil || (visible && adjusting) ? idle : '')
    const bottom =
        options.dual && line ? (options.bilingual && line.translation) || line.next || '' : ''
    const key = top + '\n' + bottom
    if (key === previous) return
    previous = key
    primary.textContent = top
    translation.textContent = bottom
    if (top) {
        fit(primary, size)
        if (bottom) fit(translation, Math.round(size * 0.7))
    }
    if (visible !== !!top) {
        visible = !!top
        void (visible ? overlay.show() : overlay.hide())
    }
}
function restyle(style: LyricsStyle) {
    size = style.size
    lines.dataset.font = style.font
    lines.classList.toggle('outline-text', style.stroke)
    lines.style.color = style.color
    lines.style.opacity = String(style.opacity / 100)
    lines.style.textShadow = style.shadow ? `0 2px 5px rgb(0 0 0 / ${style.shadow}%)` : 'none'
    main.style.setProperty('--lyric-tint', String(style.blur * 0.13))
    if (blur !== style.blur) {
        blur = style.blur
        void emitTo('main', 'lyrics-action', { type: 'blur', level: blur })
    }
    previous = undefined
    render()
}

main.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || options?.locked) return
    if (lines.contains(event.target as Node)) void overlay.startDragging()
})
window.addEventListener('resize', () => {
    toolbar?.reposition()
    previous = undefined
    render()
})
document.addEventListener('pointerdown', (e) => {
    if (!e.composedPath().includes(host)) toolbar?.closePanel()
})

async function init() {
    await listen<OverlayEvent>('lyrics-update', ({ payload }) => {
        switch (payload.type) {
            case 'options':
                if (!options || (options.locked && !payload.options.locked))
                    hintUntil = Date.now() + 8000
                options = payload.options
                idle = payload.labels.idle
                lines.setAttribute('aria-label', payload.labels.drag)
                if (!toolbar) {
                    toolbar = createLyricsToolbar(
                        host,
                        css,
                        payload.labels,
                        true,
                        36,
                        restyle,
                        (action) => void emitTo('main', 'lyrics-action', action),
                    )
                }
                toolbar.update(options, payload.labels)
                main.classList.toggle('locked', options.locked)
                break
            case 'track':
                if (track?.trackId !== payload.trackId) clock = undefined
                track = payload
                break
            case 'playback':
                if (payload.trackId !== track?.trackId) return
                clock = payload
                hintUntil = 0
                lastSync = Date.now()
                break
            case 'clear':
                track = undefined
                clock = undefined
                hintUntil = 0
                toolbar?.closePanel()
                break
        }
        render()
    })
    await emitTo('main', 'lyrics-ready')
    window.setInterval(render, 100)
}
void init()
