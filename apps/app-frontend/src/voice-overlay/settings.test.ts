import assert from 'node:assert/strict'
import test from 'node:test'

import { parseSettings } from './settings.ts'

test('keeps both participants visible by default and validates stored placement per axis', () => {
    const defaults = { hideSelf: false, hideBot: false, x: 2, y: 50 }
    for (const raw of [null, 'invalid', 'null', '{"x":101,"y":-1,"hideSelf":"true","hideBot":1}']) {
        assert.deepEqual(parseSettings(raw), defaults)
    }
    assert.deepEqual(parseSettings('{"x":0,"y":100,"hideSelf":true}'), {
        ...defaults,
        x: 0,
        y: 100,
        hideSelf: true,
    })
    assert.deepEqual(parseSettings('{"x":3.2,"y":90,"hideBot":true}'), {
        ...defaults,
        y: 90,
        hideBot: true,
    })
})
