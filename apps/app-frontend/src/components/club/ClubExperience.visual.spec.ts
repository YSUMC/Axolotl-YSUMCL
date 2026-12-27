import '@/test/visual-styles.scss'

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { type Component, defineComponent, h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import ResourceShortcuts from '@/components/instance/ResourceShortcuts.vue'
import type { OnboardingMode } from '@/components/ui/onboarding/onboardingConfig'
import { useOnboardingTour } from '@/components/ui/onboarding/useOnboardingTour'
import { normalizeClubExperience } from '@/helpers/club-experience'
import { ysumcAccount } from '@/helpers/ysumc-session'
import EmbeddedPage from '@/pages/EmbeddedPage.vue'
import {
    clubAnnouncementFeed,
    clubExperience,
    useClubExperienceSync,
} from '@/store/club-experience'
import { resourceBrowserOwnsDrop } from '@/store/resource-browser'

import ClubActivities from './ClubActivities.vue'
import ClubHomeLayout from './ClubHomeLayout.vue'

const mocks = vi.hoisted(() => ({
    invoke: vi.fn(),
    drop: undefined as
        undefined | ((event: { payload: { type: string; paths: string[] } }) => void),
    opener: vi.fn(),
}))
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }))
vi.mock('@tauri-apps/api/webview', () => ({
    getCurrentWebview: () => ({
        onDragDropEvent: async (handler: NonNullable<typeof mocks.drop>) => {
            mocks.drop = handler
            return () => {
                mocks.drop = undefined
            }
        },
    }),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }))
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: mocks.opener }))
vi.mock('@/helpers/utils', () => ({ highlightInFolder: vi.fn() }))
vi.mock('@/helpers/ysumc-session', async () => ({ ysumcAccount: (await import('vue')).ref(null) }))
vi.mock('@modrinth/ui', () => ({
    defineMessages: (value: unknown) => value,
    useVIntl: () => ({
        locale: ref('en-US'),
        formatMessage: (
            message: { defaultMessage: string },
            values: Record<string, unknown> = {},
        ) => message.defaultMessage.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? key)),
    }),
    Button: defineComponent({
        setup:
            (_, { slots }) =>
            () =>
                h('button', { type: 'button' }, slots.default?.()),
    }),
    NewModal: defineComponent({
        props: ['header', 'onHide'],
        setup: (props, { slots, expose }) => {
            const visible = ref(false)
            expose({
                show: () => {
                    visible.value = true
                },
                hide: () => {
                    visible.value = false
                    props.onHide?.()
                },
            })
            return () =>
                visible.value
                    ? h(
                          'section',
                          { role: 'dialog', 'aria-label': props.header },
                          slots.default?.(),
                      )
                    : null
        },
    }),
}))
let wrapper: ReturnType<typeof mount> | undefined
beforeEach(() => {
    localStorage.clear()
    clubExperience.value = normalizeClubExperience(null)
    clubAnnouncementFeed.value = []
    mocks.invoke.mockReset()
    mocks.opener.mockClear()
    resourceBrowserOwnsDrop.value = false
})
afterEach(() => wrapper?.unmount())
async function render(component: Component, props = {}, route = '/') {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/web/:pageId', component: { render: () => null } },
            { path: '/:pathMatch(.*)*', component: { render: () => null } },
        ],
    })
    await router.push(route)
    wrapper = mount(component, { props, attachTo: document.body, global: { plugins: [router] } })
    await flushPromises()
    return wrapper
}
function button(label: string) {
    const result = wrapper!
        .findAll('button')
        .find((item) => item.text() === label || item.attributes('aria-label') === label)
    expect(result, label).toBeTruthy()
    return result!
}

it('persists home order and links across remounts and restores layout without deleting links', async () => {
    await render(ClubHomeLayout)
    await button('Customize home').trigger('click')
    await button('Bring to front').trigger('click')
    expect(wrapper!.findAll('[data-widget]')[0].attributes('data-widget')).toBe('account')
    await button('＋ Add link').trigger('click')
    const fields = wrapper!.find('[role="dialog"]').findAll('input')
    await fields[0].setValue('Wiki')
    await fields[1].setValue('https://wiki.example.com')
    await button('Save').trigger('click')
    wrapper!.unmount()
    await render(ClubHomeLayout)
    expect(wrapper!.findAll('[data-widget]')[0].attributes('data-widget')).toBe('account')
    await button('Wiki').trigger('click')
    expect(mocks.opener).toHaveBeenCalledWith('https://wiki.example.com/')
    await button('Customize home').trigger('click')
    await button('Restore layout').trigger('click')
    expect(wrapper!.findAll('[data-widget]')[0].attributes('data-widget')).toBe('welcome')
    expect(wrapper!.text()).toContain('Wiki')
})

it('disabling activities and maps remotely also removes their home widgets', async () => {
    await render(ClubHomeLayout)
    clubExperience.value = normalizeClubExperience({
        navigation: { activities: false, maps: false },
    })
    await flushPromises()
    expect(wrapper!.find('[data-widget="maps"]').exists()).toBe(false)
    expect(wrapper!.find('[data-widget="activities"]').exists()).toBe(false)
})

it('changes width using a real pointer drag', async () => {
    await page.viewport(1280, 1000)
    await render(ClubHomeLayout)
    await button('Customize home').trigger('click')
    const panel = wrapper!.get('[data-widget="links"]')
    const width = panel.element.getBoundingClientRect().width
    await userEvent.dragAndDrop(panel.get('[data-resize="width"]').element, panel.element, {
        targetPosition: { x: 200, y: 50 },
    })
    expect(panel.element.getBoundingClientRect().width).toBeLessThan(width - 100)
    const canvas = wrapper!.get('[data-home-canvas]')
    const top =
        panel.element.getBoundingClientRect().top - canvas.element.getBoundingClientRect().top
    await userEvent.dragAndDrop(panel.get('[data-resize="width"]').element, canvas.element, {
        targetPosition: { x: 600, y: top + 40 },
    })
    expect(panel.element.getBoundingClientRect().width).toBeGreaterThan(550)
    await wrapper!.get('[data-size-input="width"]').setValue('320')
    expect(panel.element.getBoundingClientRect().width).toBeCloseTo(320, 0)
})

it('moves freely in two dimensions without shifting other widgets and persists the canvas', async () => {
    await page.viewport(1280, 1000)
    await render(ClubHomeLayout)
    await button('Customize home').trigger('click')
    await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
    const panel = wrapper!.get('[data-widget="links"]')
    const canvas = wrapper!.get('[data-home-canvas]')
    let other = wrapper!.get('[data-widget="maps"]').element.getBoundingClientRect()
    let original = panel.element.getBoundingClientRect()
    let canvasTop = canvas.element.getBoundingClientRect().top
    // Browser actions first scroll the handle into view and wait for initial layout to settle.
    panel.get('[data-drag-handle]').element.addEventListener(
        'pointerdown',
        () => {
            other = wrapper!.get('[data-widget="maps"]').element.getBoundingClientRect()
            original = panel.element.getBoundingClientRect()
            canvasTop = canvas.element.getBoundingClientRect().top
        },
        { once: true },
    )
    await userEvent.dragAndDrop(panel.get('[data-drag-handle]').element, canvas.element, {
        targetPosition: { x: 390, y: original.top - canvasTop + 230 },
    })
    const moved = panel.element.getBoundingClientRect()
    const movedCanvasTop = canvas.element.getBoundingClientRect().top
    expect(moved.left).toBeGreaterThan(original.left + 200)
    expect(Math.abs(moved.top - movedCanvasTop - (original.top - canvasTop))).toBeGreaterThan(100)
    const after = wrapper!.get('[data-widget="maps"]').element.getBoundingClientRect()
    expect(after.left).toBeCloseTo(other.left, 0)
    expect(after.top - movedCanvasTop).toBeCloseTo(other.top - canvasTop, 0)
    const persisted = JSON.parse(localStorage.getItem(localStorage.key(0)!)!)
    const position = persisted.widgets.find(
        (widget: { id: string }) => widget.id === 'links',
    ).position
    expect(position.x).toBeGreaterThan(10)
    expect(position.y).toBeGreaterThan(original.top - canvasTop + 190)
    wrapper!.unmount()
    await render(ClubHomeLayout)
    await vi.waitFor(() =>
        expect(wrapper!.get('[data-widget="links"]').attributes('style')).toContain(
            `top: ${position.y}px`,
        ),
    )
    await button('Customize home').trigger('click')
    await button('Auto arrange').trigger('click')
    expect(
        JSON.parse(localStorage.getItem(localStorage.key(0)!)!).widgets.every(
            (widget: { position: unknown }) => widget.position === null,
        ),
    ).toBe(true)
})

it('resizes home widgets visually, saves only on release, and restores sizes after reopening', async () => {
    await page.viewport(1280, 900)
    await render(ClubHomeLayout)
    await button('Customize home').trigger('click')
    // Let Chromium deliver the viewport resize before starting a pointer gesture.
    await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
    const panel = () => wrapper!.get('[data-widget="links"]')
    panel().element.scrollIntoView({ block: 'center', behavior: 'instant' })
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const start = panel().element.getBoundingClientRect()
    const contentHeight = panel()
        .get('[data-widget-content]')
        .element.getBoundingClientRect().height
    const pointer = (type: string, x: number, y: number) =>
        new PointerEvent(type, {
            pointerId: 41,
            isPrimary: true,
            button: 0,
            clientX: x,
            clientY: y,
            bubbles: true,
        })
    panel()
        .get('[data-resize="both"]')
        .element.dispatchEvent(pointer('pointerdown', start.right, start.bottom))
    window.dispatchEvent(pointer('pointermove', start.right + 120, start.bottom + 100))
    await flushPromises()
    expect(panel().element.getBoundingClientRect().width).toBeGreaterThan(start.width + 110)
    expect(panel().get('output').text()).toContain('px')
    expect(localStorage.length).toBe(0)
    window.dispatchEvent(pointer('pointerup', start.right + 120, start.bottom + 100))
    await flushPromises()
    const persisted = localStorage.getItem(localStorage.key(0)!)!
    const saved = JSON.parse(persisted).widgets.find(
        (widget: { id: string }) => widget.id === 'links',
    )
    expect(saved.width).toBeGreaterThan(50)
    expect(saved.height).toBe(Math.round(contentHeight + 100))

    // Escape and a cancelled pointer must leave the last committed size intact.
    for (const cancel of ['escape', 'pointercancel']) {
        panel()
            .get('[data-resize="both"]')
            .element.dispatchEvent(pointer('pointerdown', 500, 400))
        window.dispatchEvent(pointer('pointermove', 2000, 2500))
        await flushPromises()
        if (cancel === 'escape')
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        else window.dispatchEvent(pointer('pointercancel', 2000, 2500))
        await flushPromises()
        expect(localStorage.getItem(localStorage.key(0)!)).toBe(persisted)
        expect(panel().get('[data-widget-content]').attributes('style')).toContain(
            `${saved.height}px`,
        )
    }
    wrapper!.unmount()
    await render(ClubHomeLayout)
    expect(panel().get('[data-widget-content]').attributes('style')).toContain(`${saved.height}px`)
    expect(panel().find('[data-resize]').exists()).toBe(false)
    await button('Customize home').trigger('click')
    await panel().get('[data-resize="width"]').trigger('keydown', { key: 'ArrowLeft' })
    const updated = JSON.parse(localStorage.getItem(localStorage.key(0)!)!).widgets.find(
        (widget: { id: string }) => widget.id === 'links',
    )
    expect(updated.width).toBeLessThan(saved.width)
    await button('Auto height').trigger('click')
    expect(
        panel().get('[data-widget-content]').element.getBoundingClientRect().height,
    ).toBeLessThan(saved.height)
    await page.viewport(360, 900)
    await vi.waitFor(() =>
        expect(panel().element.getBoundingClientRect().right).toBeLessThanOrEqual(360),
    )
    await page.viewport(1280, 900)
})

it('guides the real customization and directory controls in narrow first-run and replay flows', async () => {
    await page.viewport(620, 900)
    try {
        for (const mode of ['main', 'instance'] as const) {
            wrapper?.unmount()
            const visible = ref(false),
                complete = vi.fn(() => {
                    visible.value = false
                })
            let tour!: ReturnType<typeof useOnboardingTour>
            await render({
                setup: () => {
                    tour = useOnboardingTour(visible, ref<OnboardingMode>(mode), {
                        complete,
                        skip: () => {},
                        closeSettings: () => {},
                    })
                    return () =>
                        h('div', [
                            ...[
                                'ysumc-welcome',
                                'ysumc-account',
                                'ysumc-official-packs',
                                'instance-actions',
                                'instance-tabs',
                            ].map((id) =>
                                h('div', { 'data-onboarding-id': id, style: 'height:40px' }, id),
                            ),
                            mode === 'main'
                                ? h(ClubHomeLayout)
                                : h(ResourceShortcuts, { instanceId: 'tour-instance' }),
                        ])
                },
            })
            for (let run = 0; run < 2; run++) {
                visible.value = true
                await flushPromises()
                for (const step of tour.steps.value) {
                    await vi.waitFor(() => expect(tour.step.value.id).toBe(step.id))
                    if (step.targetId) {
                        expect(
                            wrapper!.find(`[data-onboarding-id="${step.targetId}"]`).exists(),
                        ).toBe(true)
                        await vi.waitFor(() => expect(tour.targetRect.value).not.toBeNull())
                    }
                    await tour.advance()
                    await new Promise((resolve) => setTimeout(resolve, 220))
                }
                expect(complete).toHaveBeenCalledTimes(run + 1)
                expect(wrapper!.find('[role="dialog"]').exists()).toBe(false)
            }
        }
    } finally {
        await page.viewport(1280, 960)
    }
}, 15000)

it('skips the optional directory guide when its content page is unavailable', async () => {
    const visible = ref(false),
        complete = vi.fn(() => {
            visible.value = false
        })
    let tour!: ReturnType<typeof useOnboardingTour>
    await render({
        setup: () => {
            tour = useOnboardingTour(visible, ref<OnboardingMode>('instance'), {
                complete,
                skip: () => {},
                closeSettings: () => {},
            })
            return () =>
                h(
                    'div',
                    ['instance-actions', 'instance-tabs'].map((id) =>
                        h('div', { 'data-onboarding-id': id, style: 'height:40px' }, id),
                    ),
                )
        },
    })
    visible.value = true
    await flushPromises()
    await tour.advance()
    await vi.waitFor(() => expect(tour.step.value.id).toBe('instance-tabs'), { timeout: 5000 })
    await new Promise((resolve) => setTimeout(resolve, 220))
    await tour.advance()
    expect(complete).toHaveBeenCalledOnce()
}, 8000)

it('clears account-scoped data and ignores the previous account response after a switch', async () => {
    let finishOld!: (value: unknown) => void
    mocks.invoke
        .mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    finishOld = resolve
                }),
        )
        .mockResolvedValue({
            experience: {
                schema: 1,
                pages: [
                    { id: 'new', title: 'New map', kind: 'map', url: 'https://new.example.com' },
                ],
            },
        })
    await render({
        setup: () => {
            useClubExperienceSync()
            return () => null
        },
    })
    clubAnnouncementFeed.value = [{ id: 'old' }] as typeof clubAnnouncementFeed.value
    ysumcAccount.value = { account_id: 'different-account' } as typeof ysumcAccount.value
    await flushPromises()
    expect(clubAnnouncementFeed.value).toEqual([])
    expect(clubExperience.value.pages.map((page) => page.id)).toEqual(['new'])
    finishOld({
        experience: {
            schema: 1,
            pages: [{ id: 'old', title: 'Old map', kind: 'map', url: 'https://old.example.com' }],
        },
    })
    await flushPromises()
    expect(clubExperience.value.pages.map((page) => page.id)).toEqual(['new'])
})

it('switches independent maps and removes a disabled webpage without keeping its iframe alive', async () => {
    clubExperience.value = normalizeClubExperience({
        schema: 1,
        pages: [
            { id: 'a', title: 'Map A', kind: 'map', url: 'https://a.example.com' },
            { id: 'b', title: 'Map B', kind: 'map', url: 'https://b.example.com' },
            { id: 'web', title: 'Help', kind: 'website', url: 'https://help.example.com' },
        ],
    })
    await render(EmbeddedPage, { maps: true }, '/cloud-map')
    await button('Map B').trigger('click')
    await flushPromises()
    expect(wrapper!.get('iframe').attributes('src')).toBe('https://b.example.com/')
    expect(wrapper!.get('iframe').attributes('sandbox')).not.toContain('allow-top-navigation')
    wrapper!.unmount()
    await render(EmbeddedPage, {}, '/web/web')
    expect(wrapper!.get('iframe').attributes('src')).toBe('https://help.example.com/')
    clubExperience.value = normalizeClubExperience({ schema: 1, pages: [] })
    await flushPromises()
    expect(wrapper!.find('iframe').exists()).toBe(false)
})

it('shows activity times, location and existing cloud announcements together', async () => {
    clubExperience.value = normalizeClubExperience({
        activities: [
            {
                id: 'meet',
                kind: 'checkin',
                title: 'Club meeting',
                location: 'Room 301',
                starts_at: '2027-01-01T12:00:00Z',
                ends_at: '2027-01-01T13:00:00Z',
            },
        ],
    })
    clubAnnouncementFeed.value = [
        {
            id: 'notice',
            title: 'Club news',
            summary: 'Welcome',
            content: 'Details',
            type: 'notification',
            priority: 'normal',
            starts_at: '2020-01-01T00:00:00Z',
            published_at: '2020-01-01T00:00:00Z',
            ends_at: null,
            action_url: null,
            action_label: null,
        },
    ]
    await render(ClubActivities)
    expect(wrapper!.text()).toContain('Room 301')
    expect(wrapper!.text()).toContain('Club news')
    expect(wrapper!.text()).toContain('UTC+8')
    await button('In-person check-in').trigger('click')
    expect(wrapper!.text()).not.toContain('Club news')
})

it('adds arbitrary directory shortcuts and confirms native file drops before copying', async () => {
    mocks.invoke.mockImplementation(async (command) =>
        command.endsWith('import_resource_files')
            ? { copied: ['robot.nbt'], skipped: [], failed: [] }
            : { root: 'C:/Game', path: 'schematics', exists: true, truncated: false, entries: [] },
    )
    await render(ResourceShortcuts, { instanceId: 'game-a' })
    await button('Add directory shortcut').trigger('click')
    const fields = wrapper!.get('[role="dialog"]').findAll('input')
    await fields[0].setValue('Blueprints')
    await fields[1].setValue('schematics')
    await button('Save').trigger('click')
    await button('Blueprints').trigger('click')
    await flushPromises()
    expect(resourceBrowserOwnsDrop.value).toBe(true)
    mocks.drop!({ payload: { type: 'drop', paths: ['C:/Downloads/robot.nbt'] } })
    await flushPromises()
    expect(mocks.invoke.mock.calls.some(([name]) => name.endsWith('import_resource_files'))).toBe(
        false,
    )
    const buttons = wrapper!.findAll('[role="dialog"]').slice(-1)[0].findAll('button')
    await buttons[buttons.length - 1].trigger('click')
    await flushPromises()
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:instance|instance_import_resource_files', {
        instanceId: 'game-a',
        relative: 'schematics',
        sources: ['C:/Downloads/robot.nbt'],
    })
    expect(wrapper!.text()).toContain('Copied 1; skipped 0; failed 0.')
    wrapper!.unmount()
    expect(resourceBrowserOwnsDrop.value).toBe(false)
})

it('full directory browsing is read-only and cannot trigger import through drops', async () => {
    mocks.invoke.mockResolvedValue({
        root: 'C:/Game',
        path: '',
        exists: true,
        truncated: false,
        entries: [],
    })
    await render(ResourceShortcuts, { instanceId: 'game-a' })
    await button('Browse game directory').trigger('click')
    await flushPromises()
    mocks.drop!({ payload: { type: 'drop', paths: ['C:/Downloads/file'] } })
    await flushPromises()
    expect(wrapper!.text()).toContain('Read-only browser')
    expect(wrapper!.findAll('[role="dialog"]').length).toBe(1)
    expect(wrapper!.findAll('button').some((item) => item.text() === 'Import files')).toBe(false)
})
