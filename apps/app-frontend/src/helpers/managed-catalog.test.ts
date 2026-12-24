import assert from 'node:assert/strict'
import test from 'node:test'

import { normalizeInstanceTags } from './instance-tags.ts'
import type { ManagedInstanceAction, ManagedInstanceSpec } from './managed.ts'
import {
    canInstallManagedSpec,
    groupManagedActions,
    managedServerAddress,
} from './managed-catalog.ts'

test('server addresses retain explicit ports and allow SRV when omitted', () => {
    assert.equal(managedServerAddress({ address: 'play.example', port: null }), 'play.example')
    assert.equal(
        managedServerAddress({ address: 'play.example', port: 25565 }),
        'play.example:25565',
    )
    assert.equal(
        managedServerAddress({ address: '2001:db8::1', port: 25566 }),
        '[2001:db8::1]:25566',
    )
    assert.equal(managedServerAddress(null), null)
})

test('only supported pack and server adapters enable installation', () => {
    for (const kind of ['mrpack', 'server', 'curseforge-zip', 'multimc', 'server-zip', 'raw']) {
        assert.equal(
            canInstallManagedSpec({ pack: { kind } } as ManagedInstanceSpec),
            ['mrpack', 'server'].includes(kind),
        )
    }
})

function action(id: string, pinned = false, retired = false): ManagedInstanceAction {
    return {
        action: retired ? 'retired' : 'create',
        instance_id: null,
        applied_revision: null,
        spec: {
            id,
            name: id,
            pinned,
            source: id.includes(':')
                ? { siteId: id.split(':')[0], domain: 'peer.example', stale: false }
                : null,
        } as ManagedInstanceSpec,
    }
}

test('home shows only pinned active peers before own instances without altering identities', () => {
    const entries = [
        action('own'),
        action('a:game', true),
        action('b:game'),
        action('a:removed', true, true),
        action('b:event', true),
    ]
    const home = groupManagedActions(entries, false).flatMap((g) => g.actions)
    assert.deepEqual(
        home.map((a) => a.spec.id),
        ['a:game', 'b:event', 'own'],
    )
    assert.equal(home[0], entries[1])
    assert.deepEqual(
        groupManagedActions(entries, true)
            .flatMap((g) => g.actions)
            .map((a) => a.spec.id),
        ['a:game', 'a:removed', 'b:game', 'b:event'],
    )
    entries[1].spec.pinned = false
    assert.deepEqual(
        groupManagedActions(entries, false)
            .flatMap((g) => g.actions)
            .map((a) => a.spec.id),
        ['b:event', 'own'],
    )
    assert.deepEqual(groupManagedActions([action('a:game')], false), [])
})

test('tag normalization rejects malformed values and preserves a stable four-tag order', () => {
    assert.deepEqual(
        normalizeInstanceTags(['modded', 'event', 'event', 'unknown', 'permanent', 'minigame']),
        ['permanent', 'event', 'minigame', 'modded'],
    )
    for (const value of [null, undefined, 'event', { event: true }])
        assert.deepEqual(normalizeInstanceTags(value), [])
})
