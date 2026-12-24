import { GlobeIcon, UsersIcon } from '@modrinth/assets'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { homeRoutes } from '@/routes/home'
import { labRoutes } from '@/routes/lab'
import { mountThemed } from '@/test/visual-harness'

import Breadcrumbs from './Breadcrumbs.vue'
import VoiceMicrophoneIcon from './VoiceMicrophoneIcon.vue'

vi.mock('@modrinth/ui', () => ({
    Avatar: {},
    commonMessages: { settingsLabel: { defaultMessage: 'Settings' } },
    defineMessages: (messages: unknown) => messages,
    useVIntl: () => ({
        formatMessage: (message: { defaultMessage: string }) => message.defaultMessage,
    }),
}))

it('shows the navigation icons beside the online maps, club activities and voice lobby titles', async () => {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [...labRoutes, ...homeRoutes]
            .filter(({ path }) => ['/cloud-map', '/activities', '/voice-lobby'].includes(path))
            .map(({ path, meta }) => ({ path, meta, component: { render: () => null } })),
    })
    await router.push('/cloud-map')
    const wrapper = await mountThemed(Breadcrumbs, {}, 'dark', {
        global: { plugins: [createPinia(), router] },
    })
    try {
        expect(wrapper.text()).toBe('Online maps')
        expect(wrapper.getComponent(GlobeIcon).isVisible()).toBe(true)
        await router.push('/activities')
        expect(wrapper.text()).toBe('Club activities')
        expect(wrapper.getComponent(UsersIcon).isVisible()).toBe(true)
        await router.push('/voice-lobby')
        expect(wrapper.text()).toBe('Voice lobby')
        const microphone = wrapper.getComponent(VoiceMicrophoneIcon)
        expect(microphone.isVisible()).toBe(true)
        expect(microphone.props('muted')).toBe(false)
    } finally {
        wrapper.unmount()
    }
})
