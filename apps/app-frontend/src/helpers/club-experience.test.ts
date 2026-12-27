import assert from 'node:assert/strict'
import test from 'node:test'

import { activityState, normalizeClubExperience, safeClubUrl } from './club-experience.ts'
import { layoutClubWidgets, normalizeClubHome } from './club-home.ts'
import {
    normalizeResourcePath,
    normalizeResourceShortcuts,
    relativeResourcePath,
} from './resource-shortcuts.ts'

test('legacy map survives old servers, while explicitly removed maps stay removed', () => {
    assert.equal(normalizeClubExperience(undefined, 'https://map.example/').pages.length, 1)
    assert.equal(
        normalizeClubExperience({ schema: 1, pages: [] }, 'https://map.example/').pages.length,
        0,
    )
    assert.equal(
        normalizeClubExperience(
            {
                schema: 1,
                pages: [
                    {
                        id: 'a',
                        title: 'Map',
                        kind: 'map',
                        url: 'https://map.example',
                        enabled: false,
                    },
                ],
            },
            'https://map.example',
        ).pages.length,
        0,
    )
})
test('unsafe and duplicate webpages are omitted; navigation is additive for old clients', () => {
    for (const url of [
        'javascript:alert(1)',
        'file:///etc/passwd',
        'https://name:secret@example.com',
        'http://example.com',
        'not a url',
    ])
        assert.equal(safeClubUrl(url), null)
    const config = normalizeClubExperience({
        navigation: { skins: false, library: true },
        pages: [
            { id: 'map', title: 'Server', kind: 'map', url: 'https://example.com' },
            { id: 'map', title: 'Duplicate', kind: 'website', url: 'https://other.example.com' },
            { id: 'bad/path', title: 'Bad', kind: 'website', url: 'https://example.com' },
        ],
    })
    assert.equal(config.pages.length, 1)
    assert.equal(config.navigation.skins, false)
    assert.equal(config.navigation.activities, true)
    assert.equal(config.navigation.voice, true)
    assert.equal(normalizeClubExperience(null).navigation.voice, true)
    assert.equal(normalizeClubExperience({ navigation: { voice: false } }).navigation.voice, false)
})
test('scheduled activities distinguish upcoming, active and ended periods', () => {
    const activity = {
        id: 'event',
        title: 'Meet',
        kind: 'checkin',
        starts_at: '2026-11-04T12:00:00Z',
        ends_at: '2026-11-04T13:00:00Z',
    }
    const result = normalizeClubExperience({
        activities: [
            activity,
            { ...activity, id: 'broken', ends_at: '2026-11-04T11:00:00Z' },
            { ...activity, id: 'missing', starts_at: null },
        ],
    })
    assert.equal(result.activities.length, 1)
    assert.equal(
        activityState(result.activities[0], Date.parse('2026-11-04T11:00:00Z')),
        'upcoming',
    )
    assert.equal(activityState(result.activities[0], Date.parse('2026-11-04T12:30:00Z')), 'ongoing')
    assert.equal(activityState(result.activities[0], Date.parse('2026-11-04T13:00:00Z')), 'past')
})
test('home customization retains order and visibility, rejects unsafe links and recovers missing widgets', () => {
    const home = normalizeClubHome({
        widgets: [
            { id: 'catalog', wide: false, visible: false },
            { id: 'catalog' },
            { id: 'unknown' },
        ],
        links: [
            { id: 'ok', title: ' Wiki ', url: 'https://wiki.example' },
            { id: 'unsafe', title: 'Bad', url: 'javascript:alert(1)' },
        ],
    })
    assert.deepEqual(home.widgets[0], {
        id: 'catalog',
        width: 50,
        height: null,
        visible: false,
        position: null,
    })
    assert.equal(home.widgets.length, 6)
    assert.equal(home.links.length, 1)
    assert.deepEqual(normalizeClubHome(home), home)
})

test('home sizes migrate old layouts and validate persisted dimensions', () => {
    const home = normalizeClubHome({
        version: 1,
        widgets: [
            { id: 'welcome', wide: true },
            { id: 'account', width: 67.34, height: 380.6 },
            { id: 'catalog', width: Infinity, height: NaN, wide: true },
            { id: 'activities', width: -100, height: 0 },
            { id: 'maps', width: 1000, height: 50000 },
            { id: 'links', width: '80', height: '200' },
        ],
    })
    assert.equal(home.version, 3)
    assert.deepEqual(
        home.widgets.map(({ width, height }) => [width, height]),
        [
            [100, null],
            [67.34, 381],
            [100, null],
            [5, 120],
            [100, 2000],
            [50, null],
        ],
    )
    assert.deepEqual(normalizeClubHome(home), home)
})

test('free canvas retains arbitrary positions and overlaps, clamps bounds and migrates unplaced widgets', () => {
    const home = normalizeClubHome({
        version: 2,
        widgets: [
            { id: 'welcome', width: 30, position: { x: 17.25, y: 143 } },
            { id: 'account', width: 30, position: { x: 19, y: 150 } },
            { id: 'catalog', width: 100, position: { x: 999, y: -30 } },
            { id: 'maps', position: { x: NaN, y: 20 } },
        ],
    })
    assert.deepEqual(home.widgets[0].position, { x: 17.25, y: 143 })
    assert.equal(home.widgets.find((item) => item.id === 'maps')!.position, null)
    const rects = layoutClubWidgets(home.widgets, 1000, { welcome: 300, account: 240 })
    assert.equal(rects.welcome.x, 172.5)
    assert.equal(rects.welcome.y, 143)
    assert.equal(rects.account.y, 150)
    assert.equal(rects.catalog.x, 0)
    assert.equal(rects.catalog.y, 0)
    for (const rect of Object.values(layoutClubWidgets(home.widgets, 240, {}))) {
        assert.ok(rect.x >= 0 && rect.x + rect.width <= 240)
    }
    assert.deepEqual(normalizeClubHome(home), home)
})
test('resource shortcuts support arbitrary subdirectories while rejecting traversal and device paths', () => {
    for (const bad of [
        '../mods',
        'a/../../b',
        'C:/Windows',
        '/etc',
        'models/file:stream',
        'aux.txt',
        'folder.',
        'a/./b',
    ])
        assert.equal(normalizeResourcePath(bad), null, bad)
    assert.equal(normalizeResourcePath('saves\\世界\\schematics'), 'saves/世界/schematics')
    assert.equal(normalizeResourcePath('config/ysm/models'), 'config/ysm/models')
    assert.equal(
        relativeResourcePath('C:\\Games\\Test', 'c:\\games\\test\\schematics'),
        'schematics',
    )
    assert.equal(relativeResourcePath('C:/Games/Test', 'C:/Games/Testing'), null)
    assert.equal(relativeResourcePath('/home/test', '/home/Test/a'), null)
    assert.equal(
        normalizeResourceShortcuts([
            { id: 'x', title: 'YSM', path: 'config/ysm' },
            { id: 'y', title: 'Bad', path: '../' },
        ]).length,
        1,
    )
})
