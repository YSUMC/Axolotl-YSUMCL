// This isolated toolbar also ships inside the YSUMC media hub. Keep it free of IPC and network access.
import type { LyricsLabels, LyricsOptions, LyricsStyle } from '../helpers/lyrics'

export function createLyricsToolbar(
    host: HTMLElement,
    css: string,
    words: LyricsLabels,
    desktop: boolean,
    initialSize: number,
    onStyle: (style: LyricsStyle) => void,
    action: (command: string) => void,
) {
    const root = host.attachShadow({ mode: 'open' })
    const sheet = document.createElement('style')
    sheet.textContent = css
    root.append(sheet)
    type Word = keyof LyricsLabels
    const bindings: Array<() => void> = []
    function bind(key: Word, write: (value: string) => void) {
        const refresh = () => write(words[key])
        bindings.push(refresh)
        refresh()
    }
    function caption(el: HTMLElement, key: Word) {
        // Update only the text node so icons, switches and focused inputs survive a language change.
        const text = document.createTextNode('')
        el.append(text)
        bind(key, (value) => (text.data = value))
    }
    function label(el: HTMLElement, key: Word, tooltip = false) {
        bind(key, (value) => {
            el.setAttribute('aria-label', value)
            if (tooltip) el.title = value
        })
    }
    const make = (parent: Node, className: string, key?: Word) => {
        const el = document.createElement('div')
        el.className = className
        if (key) caption(el, key)
        parent.appendChild(el)
        return el
    }
    const icons = {
        web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
        desktop: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
        settings:
            '<circle cx="12" cy="12" r="3"/><path d="M10 2h4l.8 2.6 2 .9 2.5-1.1 2.2 3.7-2.1 2V14l2.1 2-2.2 3.7-2.5-1.1-2 .9L14 22h-4l-.8-2.5-2-.9-2.5 1.1L2.5 16l2.1-2v-3.9l-2.1-2 2.2-3.7 2.5 1.1 2-.9Z"/>',
        lock: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
        close: '<path d="M6 6l12 12M6 18 18 6"/>',
        reset: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
    }
    function icon(key: keyof typeof icons) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('viewBox', '0 0 24 24')
        svg.setAttribute('aria-hidden', 'true')
        svg.innerHTML = icons[key]
        return svg
    }
    function button(
        parent: HTMLElement,
        key: Word | null,
        text: string | true,
        click: () => void,
        image?: keyof typeof icons,
    ) {
        const b = document.createElement('button')
        b.type = 'button'
        if (key) label(b, key, true)
        if (typeof text === 'string') b.textContent = text
        else if (key) caption(b, key)
        if (image) b.prepend(icon(image))
        // Pointer clicks must not pin the hover toolbar through :focus-within.
        b.onmousedown = (event) => {
            if (event.button !== 0) return
            event.preventDefault()
            if (root.activeElement instanceof HTMLElement) root.activeElement.blur()
        }
        b.onclick = click
        parent.append(b)
        return b
    }
    const key = desktop ? 'ysumc.lyrics.style' : 'ysumc_float_appearance'
    const defaults: LyricsStyle = {
        size: desktop ? 36 : 18,
        color:
            desktop || document.documentElement.dataset.ysumcTheme?.endsWith('-dark')
                ? '#ffffff'
                : '#141a26',
        opacity: 100,
        blur: 0,
        shadow: desktop ? 85 : 35,
        font: 'sans',
        stroke: desktop,
    }
    const min = desktop ? 18 : 14,
        max = desktop ? 56 : 40,
        step = desktop ? 2 : 1
    let style = { ...defaults, size: initialSize }
    try {
        const saved = JSON.parse(localStorage.getItem(key) || '{}')
        if (Number.isFinite(saved.size)) style.size = Math.min(max, Math.max(min, saved.size))
        if (Number.isFinite(saved.opacity))
            style.opacity = Math.min(100, Math.max(20, saved.opacity))
        if ([0, 1, 2].includes(saved.blur)) style.blur = saved.blur
        if (Number.isFinite(saved.shadow)) style.shadow = Math.min(100, Math.max(0, saved.shadow))
        if (/^#[0-9a-f]{6}$/i.test(saved.color)) style.color = saved.color
        if (['sans', 'serif', 'rounded'].includes(saved.font)) style.font = saved.font
        if (typeof saved.stroke === 'boolean') style.stroke = saved.stroke
    } catch {
        /* Storage may be unavailable in an embedded browser. */
    }
    const bar = make(root, 'bar')
    bar.setAttribute('role', 'toolbar')
    label(bar, 'settings')
    bar.setAttribute('aria-orientation', 'vertical')
    const panel = make(root, 'panel')
    panel.hidden = true
    panel.setAttribute('role', 'group')
    label(panel, 'settings')
    const gear = button(bar, 'settings', '', () => setPanel(panel.hidden), 'settings')
    gear.setAttribute('aria-expanded', 'false')
    button(bar, 'close', '', () => action('close'), 'close').className = 'close'
    button(
        bar,
        'lock',
        '',
        () => {
            setPanel(false)
            action('lock')
        },
        'lock',
    )

    const heading = make(panel, 'heading', 'settings')
    button(heading, 'reset', true, () => change(defaults), 'reset')
    const modes = make(panel, 'seg modes')
    for (const mode of ['web', 'desktop'] as const) {
        const b = button(
            modes,
            mode,
            true,
            () => {
                if ((mode === 'desktop') !== desktop) action(mode)
            },
            mode,
        )
        b.setAttribute('aria-pressed', String((mode === 'desktop') === desktop))
    }
    const sizes = make(make(panel, 'row', 'size'), 'seg size')
    const smaller = button(sizes, 'smaller', 'A−', () =>
        change({ size: Math.max(min, style.size - step) }),
    )
    const size = make(sizes, 'value')
    const bigger = button(sizes, 'bigger', 'A+', () =>
        change({ size: Math.min(max, style.size + step) }),
    )
    const lineRow = make(panel, 'row')
    const lines = make(lineRow, 'seg lines')
    const single = button(lines, 'single', true, () => {
        if (single.getAttribute('aria-pressed') !== 'true') action('dual')
    })
    const dual = button(lines, 'dual', true, () => {
        if (dual.getAttribute('aria-pressed') !== 'true') action('dual')
    })
    const trans = button(lineRow, 'bilingual', true, () => action('translate'))
    trans.setAttribute('role', 'switch')
    trans.className = 'translate'
    make(trans, 'switch')
    const fonts = make(make(panel, 'row', 'font'), 'seg')
    const fontKeys = ['sans', 'serif', 'rounded'] as const
    const fontButtons = fontKeys.map((font) => button(fonts, font, true, () => change({ font })))
    const colors = make(make(panel, 'row', 'color'), 'colors')
    const swatches = ['#ffffff', '#ffdd78', '#ffacc5', '#91d6ff', '#93ead9', '#141a26'].map(
        (color) => {
            const b = button(colors, null, '', () => change({ color }))
            b.title = color
            b.setAttribute('aria-label', color)
            b.style.backgroundColor = color
            return b
        },
    )
    function input(parent: HTMLElement, type: string, key: Word) {
        const el = document.createElement('input')
        el.type = type
        label(el, key, true)
        parent.append(el)
        return el
    }
    const picker = input(make(colors, 'custom'), 'color', 'color')
    picker.oninput = () => change({ color: picker.value })
    function slider(field: 'opacity' | 'shadow', min: number) {
        const row = make(panel, 'row', field)
        const range = input(row, 'range', field)
        range.min = String(min)
        range.max = '100'
        range.step = '5'
        range.oninput = () => change({ [field]: range.valueAsNumber })
        const value = make(row, 'value')
        return () => {
            range.value = String(style[field])
            value.textContent = style[field] + '%'
        }
    }
    const renderOpacity = slider('opacity', 20)
    const renderShadow = slider('shadow', 0)
    const blur = make(make(panel, 'row', 'blur'), 'seg')
    blur.setAttribute('role', 'group')
    label(blur, 'blur')
    const levels = (['off', 'light', 'strong'] as const).map((level, index) =>
        button(blur, level, true, () => change({ blur: index })),
    )
    const stroke = button(make(panel, 'row', 'stroke'), 'stroke', '', () =>
        change({ stroke: !style.stroke }),
    )
    stroke.className = 'switch'
    stroke.setAttribute('role', 'switch')
    function change(patch: Partial<LyricsStyle>) {
        style = { ...style, ...patch }
        try {
            localStorage.setItem(key, JSON.stringify(style))
        } catch {
            /* Keep the session value. */
        }
        render()
    }
    function render() {
        size.textContent = String(style.size)
        smaller.disabled = style.size <= min
        bigger.disabled = style.size >= max
        picker.value = style.color
        swatches.forEach((b) => b.setAttribute('aria-pressed', String(b.title === style.color)))
        fontButtons.forEach((b, i) =>
            b.setAttribute('aria-pressed', String(fontKeys[i] === style.font)),
        )
        renderOpacity()
        renderShadow()
        levels.forEach((b, i) => b.setAttribute('aria-pressed', String(style.blur === i)))
        stroke.setAttribute('aria-checked', String(style.stroke))
        onStyle(style)
    }
    function reposition() {
        if (panel.hidden) return
        const box = host.getBoundingClientRect()
        const height = panel.offsetHeight
        const width = panel.offsetWidth
        const above = box.top - height - 8
        const below = box.bottom + 8
        const beside = above < 8 && below + height > window.innerHeight - 8
        const right = beside ? box.left - 8 : box.right
        const x = Math.max(8, Math.min(right - width, window.innerWidth - width - 8))
        const y = beside ? (box.top + box.bottom - height) / 2 : above >= 8 ? above : below
        panel.style.left = x - box.left + 'px'
        panel.style.top = Math.max(8, Math.min(y, window.innerHeight - height - 8)) - box.top + 'px'
    }
    function setPanel(open: boolean) {
        if (open === !panel.hidden) return
        gear.setAttribute('aria-expanded', String(open))
        panel.hidden = !open
        host.toggleAttribute('data-open', open)
        reposition()
        action(open ? 'expand' : 'collapse')
    }
    root.addEventListener('keydown', (e) => {
        if (e instanceof KeyboardEvent && e.key === 'Escape') {
            setPanel(false)
            gear.focus()
        }
    })
    function update(options: LyricsOptions, labels = words) {
        if (
            labels !== words &&
            (Object.keys(labels) as Word[]).some((key) => labels[key] !== words[key])
        ) {
            words = labels
            for (const refresh of bindings) refresh()
            reposition()
        }
        modes.hidden = !options.canSwitch
        single.setAttribute('aria-pressed', String(!options.dual))
        dual.setAttribute('aria-pressed', String(options.dual))
        trans.disabled = !options.dual
        trans.setAttribute('aria-checked', String(options.dual && options.bilingual))
        if (options.locked) setPanel(false)
        host.inert = options.locked
        host.hidden = desktop && options.locked
    }
    render()
    return {
        update,
        reposition,
        closePanel: () => setPanel(false),
    }
}
