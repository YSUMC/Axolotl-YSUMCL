import { afterEach, expect, it, vi } from 'vitest'

import type { LyricsLabels } from '@/helpers/lyrics'
import { lyricsMessages } from '@/helpers/voice-lobby'

import { createLyricsToolbar } from './toolbar'
import css from './toolbar.css?inline'

const labels = Object.fromEntries(
    Object.entries(lyricsMessages).map(([key, word]) => [key, word.defaultMessage]),
) as LyricsLabels
const options = { locked: false, dual: true, bilingual: true, canSwitch: true }
const hosts: HTMLElement[] = []

afterEach(() => {
    for (const host of hosts.splice(0)) host.remove()
    localStorage.removeItem('ysumc.lyrics.style')
    localStorage.removeItem('ysumc_float_appearance')
})

function mountToolbar(desktop: boolean) {
    const host = document.createElement('div')
    hosts.push(host)
    document.body.append(host)
    const style = vi.fn()
    const action = vi.fn()
    const toolbar = createLyricsToolbar(
        host,
        css,
        labels,
        desktop,
        desktop ? 36 : 18,
        style,
        action,
    )
    toolbar.update(options)
    const button = (label: keyof LyricsLabels) =>
        host.shadowRoot!.querySelector<HTMLButtonElement>(
            'button[aria-label="' + labels[label] + '"]',
        )!
    return { host, toolbar, style, action, button }
}

it('collapses settings before locking and suppresses actions unavailable in web-only mode', () => {
    const { host, toolbar, action, button } = mountToolbar(true)
    button('settings').click()
    expect(host.hasAttribute('data-open')).toBe(true)
    button('lock').click()
    expect(action.mock.calls).toEqual([['expand'], ['collapse'], ['lock']])
    toolbar.update({ ...options, locked: true })
    expect(host.hidden).toBe(true)
    expect(host.hasAttribute('data-open')).toBe(false)
    toolbar.update({ ...options, dual: false })
    expect(button('bilingual').disabled).toBe(true)
    button('settings').click()
    button('web').click()
    expect(action).toHaveBeenLastCalledWith('web')
    const web = mountToolbar(false)
    web.toolbar.update({ ...options, canSwitch: false })
    web.button('settings').click()
    expect(web.button('desktop').getClientRects().length).toBe(0)
    expect(web.button('settings').getClientRects().length).toBeGreaterThan(0)
})

it('updates translated controls in place without losing focus or changing the style', () => {
    const { host, button, toolbar, style, action } = mountToolbar(true)
    const gear = button('settings')
    const reset = button('reset')
    const bilingual = button('bilingual')
    const rounded = button('rounded')
    const bigger = button('bigger')
    const slider = host.shadowRoot!.querySelector<HTMLInputElement>(
        'input[aria-label="Text shadow"]',
    )!
    gear.click()
    rounded.click()
    slider.value = '55'
    slider.dispatchEvent(new Event('input'))
    slider.focus()
    style.mockClear()
    toolbar.update(options, {
        ...labels,
        settings: '歌词设置',
        bigger: '放大',
        reset: '重置',
        bilingual: '显示译文',
        rounded: '圆体',
        shadow: '文字阴影',
    })
    expect(gear.title).toBe('歌词设置')
    expect(gear.getAttribute('aria-expanded')).toBe('true')
    expect(reset.textContent).toBe('重置')
    expect(reset.querySelector('svg')).not.toBeNull()
    expect(bilingual.textContent).toBe('显示译文')
    expect(bilingual.querySelector('.switch')).not.toBeNull()
    expect(bigger.getAttribute('aria-label')).toBe('放大')
    expect(bigger.textContent).toBe('A+')
    expect(rounded.getAttribute('aria-pressed')).toBe('true')
    expect(rounded.textContent).toBe('圆体')
    expect(slider.title).toBe('文字阴影')
    expect(slider.parentElement!.textContent).toContain('文字阴影')
    expect(slider.value).toBe('55')
    expect(host.shadowRoot!.activeElement).toBe(slider)
    toolbar.update(options, labels)
    expect(button('reset')).toBe(reset)
    expect(action.mock.calls).toEqual([['expand']])
    expect(style).not.toHaveBeenCalled()
})

it('shows three vertical actions, with display options inside settings', () => {
    const { host, button, action, toolbar } = mountToolbar(true)
    const bar = host.shadowRoot!.querySelector<HTMLElement>('[role=toolbar]')!
    expect(Array.from(bar.children)).toEqual([button('settings'), button('close'), button('lock')])
    expect(getComputedStyle(bar).flexDirection).toBe('column')
    expect(button('bigger').getClientRects().length).toBe(0)
    button('settings').click()
    expect(button('bigger').getClientRects().length).toBeGreaterThan(0)
    button('dual').click()
    expect(action.mock.calls).toEqual([['expand']])
    button('single').click()
    expect(action).toHaveBeenLastCalledWith('dual')
    toolbar.update({ ...options, dual: false })
    expect(button('single').getAttribute('aria-pressed')).toBe('true')
    expect(button('bilingual').disabled).toBe(true)
    button('close').click()
    expect(action).toHaveBeenLastCalledWith('close')
})

it('persists blur and shadow independently, validates storage and resets to prior defaults', () => {
    localStorage.setItem('ysumc.lyrics.style', JSON.stringify({ blur: 3, shadow: -2 }))
    const desktop = mountToolbar(true)
    desktop.button('settings').click()
    expect(desktop.style).toHaveBeenLastCalledWith(expect.objectContaining({ blur: 0, shadow: 0 }))
    desktop.button('strong').click()
    expect(desktop.button('strong').getAttribute('aria-pressed')).toBe('true')
    const slider = desktop.host.shadowRoot!.querySelector<HTMLInputElement>(
        'input[aria-label="Text shadow"]',
    )!
    slider.value = '55'
    slider.dispatchEvent(new Event('input'))
    const restored = mountToolbar(true)
    expect(restored.style).toHaveBeenLastCalledWith(
        expect.objectContaining({ blur: 2, shadow: 55 }),
    )
    expect(mountToolbar(false).style).toHaveBeenLastCalledWith(
        expect.objectContaining({ blur: 0, shadow: 35 }),
    )
    restored.button('settings').click()
    restored.button('reset').click()
    expect(restored.style).toHaveBeenLastCalledWith(
        expect.objectContaining({ blur: 0, shadow: 85 }),
    )
})

it('keeps appearance settings independent when switching between desktop and web lyrics', () => {
    const desktop = mountToolbar(true)
    desktop.button('settings').click()
    desktop.button('bigger').click()
    desktop.button('serif').click()
    const web = mountToolbar(false)
    web.button('settings').click()
    web.button('smaller').click()
    expect(web.style).toHaveBeenLastCalledWith(expect.objectContaining({ size: 17, font: 'sans' }))
    const restored = mountToolbar(true)
    expect(restored.style).toHaveBeenLastCalledWith(
        expect.objectContaining({ size: 38, font: 'serif' }),
    )
    restored.button('settings').click()
    restored.button('reset').click()
    expect(restored.style).toHaveBeenLastCalledWith(
        expect.objectContaining({ size: 36, font: 'sans' }),
    )
    expect(mountToolbar(false).style).toHaveBeenLastCalledWith(
        expect.objectContaining({ size: 17 }),
    )
})
