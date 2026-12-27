import './overlay.scss'

import { Channel, invoke } from '@tauri-apps/api/core'
import { createApp, h, shallowRef } from 'vue'

import VoiceRoster from '@/components/ui/VoiceRoster.vue'

import type { Roster } from './roster'
import { defaultPlacement, type Placement } from './settings'

type PositionedRoster = Roster & { placement: Placement }
const roster = shallowRef<PositionedRoster>({ members: [], extra: 0, placement: defaultPlacement })
createApp({ render: () => h(VoiceRoster, roster.value) }).mount('#voice-overlay')

const updates = new Channel<PositionedRoster>()
updates.onmessage = (next) => {
    roster.value = next
}
void invoke('voice_overlay_subscribe', { updates })
