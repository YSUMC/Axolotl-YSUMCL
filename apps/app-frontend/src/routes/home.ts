import './meta'

import type { RouteRecordRaw } from 'vue-router'

import { isMutmc, launcherBrand } from '@/branding'

export const homeRoutes: RouteRecordRaw[] = [
    {
        path: '/activities',
        name: 'ClubActivities',
        component: () => import('@/pages/ClubActivities.vue'),
        meta: { breadcrumb: [{ name: 'Club activities' }] },
    },
    {
        path: '/web/:pageId',
        name: 'EmbeddedPage',
        component: () => import('@/pages/EmbeddedPage.vue'),
        meta: { breadcrumb: [{ name: 'Web page' }] },
    },
    ...(!isMutmc
        ? [
              {
                  path: '/voice-lobby',
                  name: 'VoiceLobby',
                  components: { voice: () => import('@/pages/VoiceLobby.vue') },
                  meta: { breadcrumb: [{ name: 'Voice lobby' }] },
              },
          ]
        : []),
    ...(launcherBrand.partners
        ? [
              {
                  path: '/partners',
                  name: 'Partners',
                  component: () => import('@/pages/Community.vue'),
                  props: { partners: true },
                  meta: { breadcrumb: [{ name: 'Partners' }] },
              },
          ]
        : []),
    { path: '/dashboard', name: 'Dashboard', component: () => import('@/pages/Index.vue') },
    {
        path: '/',
        name: 'Home',
        component: () => import('@/pages/Community.vue'),
        meta: {
            breadcrumb: [{ name: 'Home' }],
            discordActivity: 'Idling...',
        },
    },
]
