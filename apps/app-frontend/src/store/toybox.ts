import { openUrl } from '@tauri-apps/plugin-opener'
import { defineStore } from 'pinia'

import { getPrankById, pickNextPrank, type PrankDefinition, type PrankId } from '@/toybox/pranks'

const CLICK_COUNT_STORAGE_KEY = 'axolotl-toybox-red-button-clicks'

function readStoredClicks(): number {
    if (typeof localStorage === 'undefined') return 0
    const raw = localStorage.getItem(CLICK_COUNT_STORAGE_KEY)
    const parsed = raw ? Number.parseInt(raw, 10) : 0
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

function writeStoredClicks(count: number) {
    if (typeof localStorage === 'undefined') return
    try {
        localStorage.setItem(CLICK_COUNT_STORAGE_KEY, String(count))
    } catch {
        // Ignore storage errors in restricted environments.
    }
}

export type CreeperPhase = 'idle' | 'countdown' | 'exploded'

export interface ToyboxPrankState {
    clickCount: number
    recentPrankIds: PrankId[]
    lastTriggered: PrankDefinition | null
    spinning: boolean
    disco: boolean
    dinnerbone: boolean
    gravityCollapse: boolean
    runawayButton: boolean
    axolotlInvasion: boolean
    fakeCrash: boolean
    creeperPhase: CreeperPhase
    discoWarningOpen: boolean
}

export const useToyboxPranks = defineStore('toyboxPranks', {
    state: (): ToyboxPrankState => ({
        clickCount: readStoredClicks(),
        recentPrankIds: [],
        lastTriggered: null,
        spinning: false,
        disco: false,
        dinnerbone: false,
        gravityCollapse: false,
        runawayButton: false,
        axolotlInvasion: false,
        fakeCrash: false,
        creeperPhase: 'idle',
        discoWarningOpen: false,
    }),
    getters: {
        hasActiveVisualPrank(state): boolean {
            return (
                state.spinning ||
                state.disco ||
                state.dinnerbone ||
                state.gravityCollapse ||
                state.runawayButton ||
                state.axolotlInvasion ||
                state.fakeCrash ||
                state.creeperPhase !== 'idle'
            )
        },
        activeEffectIds(state): PrankId[] {
            const ids: PrankId[] = []
            if (state.spinning) ids.push('spin-window')
            if (state.disco) ids.push('disco-colors')
            if (state.dinnerbone) ids.push('dinnerbone')
            if (state.gravityCollapse) ids.push('gravity-collapse')
            if (state.runawayButton) ids.push('runaway-button')
            if (state.axolotlInvasion) ids.push('axolotl-invasion')
            if (state.fakeCrash) ids.push('fake-crash')
            if (state.creeperPhase !== 'idle') ids.push('creeper-ambush')
            return ids
        },
    },
    actions: {
        async triggerRandomPrank(): Promise<PrankDefinition> {
            const prank = pickNextPrank(this.recentPrankIds)
            await this.triggerPrank(prank.id)
            return prank
        },

        async triggerPrank(id: PrankId): Promise<void> {
            const prank = getPrankById(id)
            this.clickCount += 1
            writeStoredClicks(this.clickCount)
            this.recentPrankIds = [...this.recentPrankIds.slice(-15), id]
            this.lastTriggered = prank

            if (prank.externalUrl) {
                try {
                    await openUrl(prank.externalUrl)
                } catch {
                    if (typeof window !== 'undefined') {
                        window.open(prank.externalUrl, '_blank', 'noopener,noreferrer')
                    }
                }
                return
            }

            switch (id) {
                case 'spin-window':
                    this.dinnerbone = false
                    this.spinning = true
                    break
                case 'disco-colors':
                    if (!this.disco) {
                        this.discoWarningOpen = true
                    }
                    break
                case 'dinnerbone':
                    this.spinning = false
                    this.dinnerbone = true
                    break
                case 'creeper-ambush':
                    this.fakeCrash = false
                    this.creeperPhase = 'countdown'
                    break
                case 'runaway-button':
                    this.runawayButton = true
                    break
                case 'gravity-collapse':
                    this.gravityCollapse = true
                    break
                case 'axolotl-invasion':
                    this.axolotlInvasion = true
                    break
                case 'fake-crash':
                    this.creeperPhase = 'idle'
                    this.fakeCrash = true
                    break
            }
        },

        confirmDiscoMode() {
            this.discoWarningOpen = false
            this.disco = true
        },

        cancelDiscoMode() {
            this.discoWarningOpen = false
        },

        setCreeperPhase(phase: CreeperPhase) {
            this.creeperPhase = phase
        },

        catchRunawayButton() {
            this.runawayButton = false
        },

        dismissFakeCrash() {
            this.fakeCrash = false
        },

        stopAllPranks() {
            this.spinning = false
            this.disco = false
            this.dinnerbone = false
            this.gravityCollapse = false
            this.runawayButton = false
            this.axolotlInvasion = false
            this.fakeCrash = false
            this.creeperPhase = 'idle'
            this.discoWarningOpen = false
        },
    },
})
