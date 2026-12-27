import '@/test/visual-styles.scss'

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'
import { defineComponent, h, ref } from 'vue'

import type { GameInstance } from '@/helpers/types'
import { resourceBrowserOwnsDrop } from '@/store/resource-browser'

import Blueprints from './Blueprints.vue'

const mocks = vi.hoisted(() => ({
    invoke: vi.fn(),
    open: vi.fn(),
    preview: vi.fn(),
    close: vi.fn().mockResolvedValue(undefined),
    chunk: vi.fn(),
}))
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke, isTauri: () => false }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: mocks.open }))
vi.mock('@tauri-apps/plugin-opener', () => ({ openPath: vi.fn() }))
vi.mock('@/lab/schematic-preview/backend', () => ({
    openSchematicPreview: mocks.preview,
    closeSchematicPreview: mocks.close,
    cancelSchematicPreview: vi.fn().mockResolvedValue(undefined),
    readSchematicChunk: mocks.chunk,
}))
vi.mock('@modrinth/ui', () => ({
    defineMessages: (value: unknown) => value,
    useVIntl: () => ({
        formatMessage: (m: { defaultMessage: string }, values: Record<string, unknown> = {}) =>
            m.defaultMessage.replace(/\{(\w+)\}/g, (_, key) => String(values[key])),
    }),
    Button: defineComponent({
        setup:
            (_, { slots }) =>
            () =>
                h('button', { type: 'button' }, slots.default?.()),
    }),
    NewModal: defineComponent({
        setup: (_, { slots, expose }) => {
            const visible = ref(false)
            expose({ show: () => (visible.value = true), hide: () => (visible.value = false) })
            return () =>
                visible.value ? h('section', { role: 'dialog' }, slots.default?.()) : null
        },
    }),
}))
let wrapper: ReturnType<typeof mount> | undefined
const blueprint = {
    name: 'alloy_smelter.nbt',
    path: 'schematics/alloy_smelter.nbt',
    bytes: 381,
    directory: false,
    blocked: false,
}
beforeEach(() => {
    mocks.invoke.mockReset()
    mocks.open.mockReset()
    mocks.close.mockClear()
    mocks.invoke.mockResolvedValue({
        entries: [blueprint],
        exists: true,
        root: 'C:/Game',
        truncated: false,
    })
    mocks.preview.mockResolvedValue({
        sessionId: 'preview',
        fileName: blueprint.name,
        size: [3, 3, 3],
        blockCount: 2,
        palette: [
            { name: 'minecraft:air', properties: {} },
            { name: 'minecraft:bricks', properties: {} },
        ],
        materials: [{ name: 'minecraft:bricks', count: 2 }],
        regions: [{ id: 'structure', chunks: [{ position: [0, 0, 0] }] }],
    })
    const chunk = new Uint32Array(4096)
    chunk[0] = 1
    chunk[1] = 1
    mocks.chunk.mockResolvedValue(chunk)
})
afterEach(() => wrapper?.unmount())
function button(text: string) {
    return wrapper!.findAll('button').find((b) => b.text() === text)!
}
async function render() {
    await page.viewport(1280, 900)
    wrapper = mount(Blueprints, {
        attachTo: document.body,
        props: { instance: { id: 'official', game_version: '1.21.1' } as GameInstance },
    })
    await flushPromises()
}
it('shows an interactive structural preview and restores drop ownership when leaving', async () => {
    await render()
    await wrapper!.get('[aria-pressed]').trigger('click')
    await flushPromises()
    expect(mocks.preview).toHaveBeenCalledWith(
        { kind: 'instance_file', instanceId: 'official', relativePath: blueprint.path },
        expect.any(String),
    )
    await vi.waitFor(() => expect(wrapper!.find('canvas').exists()).toBe(true))
    expect(wrapper!.text()).toContain('3 × 3 × 3')
    expect(wrapper!.text()).toContain('minecraft:bricks')
    await wrapper!.get('input[type="range"]').setValue('1')
    await button('Reset view').trigger('click')
    expect(wrapper!.text()).not.toContain('3D preview is unavailable')
    expect(resourceBrowserOwnsDrop.value).toBe(true)
    wrapper!.unmount()
    wrapper = undefined
    expect(mocks.close).toHaveBeenCalledWith('preview')
    expect(resourceBrowserOwnsDrop.value).toBe(false)
})
it('confirms imports and can rename a blueprint in an official instance', async () => {
    await render()
    mocks.open.mockResolvedValue(['C:/Downloads/alloy_smelter.nbt'])
    await button('Import NBT').trigger('click')
    await flushPromises()
    expect(mocks.invoke).not.toHaveBeenCalledWith(
        'plugin:instance|instance_import_resource_files',
        expect.anything(),
    )
    mocks.invoke.mockImplementation(async (command: string) =>
        command.endsWith('instance_import_resource_files')
            ? { copied: ['alloy_smelter.nbt'], skipped: [], failed: [] }
            : { entries: [blueprint], exists: true, root: 'C:/Game' },
    )
    await wrapper!.get('[role="dialog"] button').trigger('click')
    await flushPromises()
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:instance|instance_import_resource_files', {
        instanceId: 'official',
        relative: 'schematics',
        sources: ['C:/Downloads/alloy_smelter.nbt'],
    })
    await wrapper!.get('[aria-pressed]').trigger('click')
    await flushPromises()
    await button('Rename').trigger('click')
    await wrapper!.get('[role="dialog"] input').setValue('new.nbt')
    await wrapper!.get('[role="dialog"] button').trigger('click')
    await flushPromises()
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:instance|instance_change_blueprint', {
        instanceId: 'official',
        relative: blueprint.path,
        newName: 'new.nbt',
    })
})
