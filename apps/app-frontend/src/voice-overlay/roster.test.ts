import assert from 'node:assert/strict'
import test from 'node:test'

import { parseRoster } from './roster.ts'

const peer = { id: 1, name: '小明', speaking: true, muted: false }

test('keeps only display fields and separates a quiet room from a disconnection', () => {
    assert.deepEqual(
        parseRoster({
            members: [{ ...peer, uid: 'secret', avatar: 'https://invalid/' }],
            extra: 0,
        }),
        { members: [peer], extra: 0 },
    )
    assert.deepEqual(parseRoster({ members: [], extra: 0 }), { members: [], extra: 0 })
    assert.equal(parseRoster(null), null)
    const muted = { ...peer, muted: true }
    assert.equal(parseRoster({ members: [muted], extra: 0 })?.members[0].speaking, false)
})

test('keeps valid peers when a nickname is unusable and still rejects duplicate IDs', () => {
    const other = { ...peer, id: 2, name: 'Alex' }
    for (const name of ['bad\u202ename', 'a\u0000b', ' ', 'x'.repeat(65), null]) {
        const invalid = { ...peer, id: 3, name }
        assert.deepEqual(parseRoster({ members: [peer, invalid, other], extra: 0 }), {
            members: [peer, other],
            extra: 0,
        })
        assert.equal(parseRoster({ members: [{ ...invalid, id: 1 }, peer], extra: 0 }), null)
    }
})

test('rejects malformed, ambiguous and oversized rosters', () => {
    for (const bad of [
        [peer, peer],
        [{ ...peer, name: 'a\u202eb' }],
        [{ ...peer, name: ' ' }],
        [{ ...peer, name: 'x'.repeat(65) }],
        [{ ...peer, id: 0 }],
        [{ ...peer, speaking: 'false' }],
        Array.from({ length: 7 }, (_, i) => ({ ...peer, id: i + 1 })),
    ]) {
        assert.equal(parseRoster({ members: bad, extra: 0 }), null)
    }
    assert.equal(parseRoster({ members: [peer], extra: 1 }), null)
    assert.equal(parseRoster({ members: [], extra: -1 }), null)
})
