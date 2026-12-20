import assert from 'node:assert/strict'
import test from 'node:test'

import { applyOfficialContentCapabilities, isPersonalContent } from './official-content.ts'

test('official packs permit personal resources and keep mods locked', () => {
    const capabilities = {
        canToggle: true,
        canDelete: true,
        canUpdate: true,
        canChangeVersion: true,
        canRestorePackDefault: true,
    }
    for (const [project_type, file_path] of [
        ['resourcepack', 'resourcepacks/a.zip'],
        ['shader', 'shaderpacks/a.zip'],
        ['schematic', 'schematics/a.nbt'],
    ]) {
        const item = { project_type, file_path, instanceCapabilities: capabilities }
        assert.equal(applyOfficialContentCapabilities(item, true), item)
    }
    const mod = { project_type: 'mod', file_path: 'mods/a.jar', instanceCapabilities: capabilities }
    assert.equal(applyOfficialContentCapabilities(mod, true).instanceCapabilities.canDelete, false)
    assert.equal(applyOfficialContentCapabilities(mod, true).instanceCapabilities.canToggle, false)
    assert.equal(applyOfficialContentCapabilities(mod, false), mod)
})

test('a resource type cannot unlock files outside personal resource folders', () => {
    for (const file_path of [
        'mods/a.jar',
        'resourcepacks/../mods/a.jar',
        '/shaderpacks/a.zip',
        'schematics//a.nbt',
        'shaderpacks/a:stream',
    ]) {
        assert.equal(isPersonalContent({ project_type: 'resourcepack', file_path }), false)
    }
})
