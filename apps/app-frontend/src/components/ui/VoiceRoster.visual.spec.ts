import { expect, it } from 'vitest'

import { mountThemed, waitFor } from '@/test/visual-harness'

import VoiceRoster from './VoiceRoster.vue'

it('keeps long names and the speaker icon inside the overlay at both edges', async () => {
    const area = document.createElement('div')
    area.style.cssText = 'position:relative;width:220px;height:268px'
    document.body.appendChild(area)
    const member = { id: 1, name: '语音大厅'.repeat(14), speaking: true, muted: false }
    const wrapper = await mountThemed(
        VoiceRoster,
        { members: [member], extra: 0, placement: { x: 0, y: 0 } },
        'dark',
        { attachTo: area },
    )
    try {
        const bounds = area.getBoundingClientRect()
        expect(wrapper.element.getBoundingClientRect().left).toBeCloseTo(bounds.left)
        const avatar = wrapper.get('span').element
        const icon = wrapper.get('svg').element
        expect(avatar.getBoundingClientRect().right).toBeLessThan(icon.getBoundingClientRect().left)
        expect(wrapper.get('svg').element.getBoundingClientRect().right).toBeLessThan(bounds.right)
        await wrapper.setProps({ placement: { x: 100, y: 100 } })
        const box = wrapper.element.getBoundingClientRect()
        expect(avatar.getBoundingClientRect().left).toBeGreaterThan(
            icon.getBoundingClientRect().right,
        )
        expect(box.left).toBeGreaterThanOrEqual(bounds.left)
        expect(box.right).toBeCloseTo(bounds.right)
        expect(box.bottom).toBeCloseTo(bounds.bottom)
    } finally {
        wrapper.unmount()
        area.remove()
    }
})

it('dims quiet members and animates only the active speaker until muted', async () => {
    const self = { id: 1, name: 'Alex', speaking: false, muted: false }
    const bot = { ...self, id: 2, name: 'Music' }
    const wrapper = await mountThemed(VoiceRoster, { members: [self, bot], extra: 0 }, 'dark')
    try {
        const [first, second] = wrapper.element.children
        expect(getComputedStyle(first).opacity).toBe('0.5')
        expect(first.querySelector('svg')).toBeNull()
        await wrapper.setProps({ members: [{ ...self, speaking: true }, bot] })
        await waitFor(() => getComputedStyle(first).opacity === '1')
        expect(getComputedStyle(second).opacity).toBe('0.5')
        const bars = [...first.querySelectorAll('svg path')]
        expect(bars).toHaveLength(4)
        if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
            const animations = bars.map((bar) => getComputedStyle(bar))
            expect(animations.every((style) => style.animationName !== 'none')).toBe(true)
            expect(new Set(animations.map((style) => style.animationDelay)).size).toBe(4)
        }
        await wrapper.setProps({ members: [{ ...self, muted: true }, bot] })
        await waitFor(() => getComputedStyle(first).opacity === '0.5')
        expect(first.querySelectorAll('svg path')).toHaveLength(1)
        expect(first.querySelector('svg')?.getAnimations({ subtree: true })).toHaveLength(0)
    } finally {
        wrapper.unmount()
    }
})
