import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { h } from 'vue'

import type { GameInstance } from '@/helpers/types'

import UpgradeShell from './UpgradeShell.vue'
const backend = vi.hoisted(() => ({
    getPlan: vi.fn(),
    discard: vi.fn(),
    replace: vi.fn(),
    protect: vi.fn<(hasDraft: () => boolean) => void>(),
    parked: false,
}))
vi.mock('@/composables/useLightweightMode', () => ({
    protectLightweightDraft: backend.protect,
}))
vi.mock('@/helpers/instance-upgrade', () => ({
    execute_instance_upgrade: vi.fn(),
    get_instance_upgrade_plan: backend.getPlan,
    discard_instance_upgrade_plan: backend.discard,
}))
vi.mock('@/pages/instance/upgrade/install-job', () => ({
    recoverInstanceUpgradeJob: async () => null,
    isRecoverableUpgradeStatus: () => false,
}))
vi.mock('@/pages/instance/upgrade/UpgradeFlowFloatingBar.vue', () => ({
    default: { render: () => null },
}))
vi.mock('@/store/navigation-return', () => ({
    restoreUpgradeFlow: (_id: string, _path: string, hydrate: (snapshot: unknown) => void) => {
        const snapshot = { plan: { id: 'cached-plan' } }
        hydrate(snapshot)
        return snapshot
    },
    peekUpgradeFlow: () => (backend.parked ? { plan: { id: 'cached-plan' } } : null),
    parkUpgradeFlow: () => {},
}))
vi.mock('@/pages/instance/upgrade/flow', async () => {
    const { ref } = await import('vue')
    return {
        provideInstanceUpgradeFlow: () => {
            const plan = ref<{ id: string } | null>(null)
            return {
                plan,
                activeJobId: ref(null),
                jobRecoveryState: ref('idle'),
                result: ref(null),
                setPlan: (next: { id: string }) => {
                    plan.value = next
                },
                clearPlan: () => {
                    plan.value = null
                },
                hydrate: (snapshot: { plan: { id: string } }) => {
                    plan.value = snapshot.plan
                },
                setJobRecoveryState: () => {},
            }
        },
        isUpgradeRouteAvailable: (_requirement: unknown, flow: { plan: { value: unknown } }) =>
            Boolean(flow.plan.value),
        isUpgradeRouteRecoveryPending: () => false,
        attachUpgradeJobToFlow: () => {},
    }
})
vi.mock('vue-router', async (importOriginal) => {
    const { defineComponent, h } = await import('vue')
    return {
        ...(await importOriginal<typeof import('vue-router')>()),
        RouterView: defineComponent({ setup: () => () => h('div', { 'data-upgrade-page': '' }) }),
        useRoute: () => ({
            params: { id: 'instance' },
            path: '/instance/instance/upgrade/compatibility',
            fullPath: '/instance/instance/upgrade/compatibility',
            meta: { upgradeRequirement: 'plan' },
        }),
        useRouter: () => ({ replace: backend.replace }),
        onBeforeRouteLeave: () => {},
    }
})
it('checks a parked plan before displaying controls and returns expired plans to selection', async () => {
    let reject!: (error: Error) => void
    backend.getPlan.mockReturnValue(
        new Promise((_, fail) => {
            reject = fail
        }),
    )
    backend.discard.mockResolvedValue(undefined)
    backend.replace.mockReset()
    const wrapper = mount(UpgradeShell, {
        props: { instance: { id: 'instance' } as GameInstance },
        global: { stubs: { RouterView: { render: () => h('div', { 'data-upgrade-page': '' }) } } },
    })
    try {
        expect(wrapper.find('[data-upgrade-page]').exists()).toBe(false)
        const hasDraft = backend.protect.mock.lastCall![0]
        expect(hasDraft()).toBe(true)
        reject(new Error('plan expired'))
        await flushPromises()
        expect(hasDraft()).toBe(false)
        expect(backend.replace).toHaveBeenCalledWith('/instance/instance/upgrade')
    } finally {
        wrapper.unmount()
    }
})
it('keeps the returned plan alive when it is parked for project navigation', async () => {
    backend.parked = true
    backend.getPlan.mockResolvedValue({ id: 'cached-plan' })
    backend.discard.mockReset().mockResolvedValue(undefined)
    const wrapper = mount(UpgradeShell, {
        props: { instance: { id: 'instance' } as GameInstance },
        global: { stubs: { RouterView: { render: () => h('div', { 'data-upgrade-page': '' }) } } },
    })
    await flushPromises()
    expect(wrapper.find('[data-upgrade-page]').exists()).toBe(true)
    expect(backend.protect.mock.lastCall![0]()).toBe(true)
    wrapper.unmount()
    expect(backend.discard).not.toHaveBeenCalled()
    backend.parked = false
})
