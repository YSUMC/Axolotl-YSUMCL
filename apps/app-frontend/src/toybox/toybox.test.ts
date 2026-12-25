import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
    DAILY_LUCK_STORAGE_KEY,
    getDailyLuckDateKey,
    getLuckTier,
    loadStoredDailyLuck,
    resolveDailyLuckDisplay,
    rollDailyLuck,
    saveStoredDailyLuck,
} from './daily-luck.ts'
import { decodeFromSga, encodeToSga, SGA_ALPHABET } from './enchant-cipher.ts'
import { ENCHANT_TARGETS, generateSlotOffers, rollEnchantment } from './enchanting-table.ts'
import { EXCUSE_POOL, pickExcuse } from './excuses.ts'
import {
    getButtonTaunt,
    getPrankById,
    pickNextPrank,
    PRANK_CATALOG,
    RICKROLL_URL,
    YSUMC_URL,
} from './pranks.ts'

describe('toybox/daily-luck', () => {
    it('formats local YYYY-MM-DD date keys', () => {
        const key = getDailyLuckDateKey(new Date(2026, 0, 5))
        assert.equal(key, '2026-01-05')
    })

    it('produces scores within 0..100 inclusive and classifies boundary tiers', () => {
        const low = rollDailyLuck('2026-12-25', () => 0)
        const high = rollDailyLuck('2026-12-25', () => 0.99999)
        assert.equal(low.score, 0)
        assert.equal(high.score, 100)
        assert.equal(getLuckTier(0), 'cursed')
        assert.equal(getLuckTier(19), 'unlucky')
        assert.equal(getLuckTier(39), 'low')
        assert.equal(getLuckTier(59), 'neutral')
        assert.equal(getLuckTier(79), 'good')
        assert.equal(getLuckTier(94), 'great')
        assert.equal(getLuckTier(99), 'blessed')
        assert.equal(getLuckTier(100), 'mythic')
    })

    it('marks special easter-egg numbers and locks results per day in storage', () => {
        const map = new Map<string, string>()
        const storage = {
            getItem: (key: string) => map.get(key) ?? null,
            setItem: (key: string, value: string) => {
                map.set(key, value)
            },
        }

        const record = {
            date: '2026-12-25',
            score: 100,
            commentaryIndex: 0,
            goodIndex: 0,
            badIndex: 0,
        }
        saveStoredDailyLuck(record, storage)
        assert.ok(map.has(DAILY_LUCK_STORAGE_KEY))

        const sameDay = loadStoredDailyLuck('2026-12-25', storage)
        assert.deepEqual(sameDay, record)
        assert.equal(loadStoredDailyLuck('2026-12-26', storage), null)

        const display = resolveDailyLuckDisplay(record)
        assert.equal(display.isEasterEgg, true)
        assert.equal(display.tier, 'mythic')
    })
})

describe('toybox/enchant-cipher', () => {
    it('uses 26 unique single-glyph SGA letters', () => {
        const glyphs = new Set(SGA_ALPHABET.map(([, glyph]) => glyph))
        assert.equal(SGA_ALPHABET.length, 26)
        assert.equal(glyphs.size, 26)
    })

    it('round-trips English, Chinese, and mixed punctuation losslessly', () => {
        const samples = [
            'hello axolotl launcher 2026!',
            '今晚下矿挖钻石，小心苦力怕！',
            'Axolotl + YSUMC = 100% 欧皇',
        ]
        for (const text of samples) {
            const encoded = encodeToSga(text)
            assert.notEqual(encoded, text)
            assert.equal(decodeFromSga(encoded), text.toLowerCase())
        }
    })
})

describe('toybox/excuses', () => {
    it('filters by category and avoids immediate repeats', () => {
        const first = pickExcuse('server-crash', null, () => 0)
        assert.equal(first.category, 'server-crash')
        const second = pickExcuse('server-crash', first.id, () => 0)
        assert.equal(second.category, 'server-crash')
        assert.notEqual(second.id, first.id)
        assert.ok(EXCUSE_POOL.length >= 12)
    })
})

describe('toybox/enchanting-table', () => {
    it('generates three slot offers and valid enchantment rolls', () => {
        const offers = generateSlotOffers(() => 0.2)
        assert.deepEqual(
            offers.map((offer) => offer.levelCost),
            [1, 15, 30],
        )

        const result = rollEnchantment(ENCHANT_TARGETS[0], 30, () => 0.4)
        assert.ok(result.enchantments.length >= 2)
        assert.equal(result.target.id, 'diamond-pickaxe')
    })
})

describe('toybox/pranks', () => {
    it('contains all 10 approved pranks with required links and epilepsy gate', () => {
        assert.equal(PRANK_CATALOG.length, 10)
        assert.equal(getPrankById('rickroll').externalUrl, RICKROLL_URL)
        assert.equal(getPrankById('ysumc-portal').externalUrl, YSUMC_URL)
        assert.equal(getPrankById('disco-colors').requiresEpilepsyWarning, true)
    })

    it('explores all pranks via shuffle-bag before repeating', () => {
        const seen: (typeof PRANK_CATALOG)[number]['id'][] = []
        for (let i = 0; i < PRANK_CATALOG.length; i++) {
            const next = pickNextPrank(seen, () => 0)
            assert.ok(!seen.includes(next.id))
            seen.push(next.id)
        }
        assert.equal(new Set(seen).size, PRANK_CATALOG.length)
        assert.ok(getButtonTaunt(0)['zh-CN'].length > 0)
        assert.ok(getButtonTaunt(20)['en-US'].length > 0)
    })
})
