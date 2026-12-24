import assert from 'node:assert/strict'
import test from 'node:test'

import { lyricAt, parseLyricsMessage, type Playback, type Track } from './lyrics.ts'

const track: Track = {
    type: 'track',
    trackId: 'a',
    title: 'A',
    artist: 'Artist',
    durationMs: 10000,
    lyrics: [
        { timeMs: 1500, text: 'First', translation: 'One' },
        { timeMs: 5000, text: 'Second', translation: 'Two' },
    ],
}
const clock: Playback = {
    type: 'playback',
    trackId: 'a',
    positionMs: 0,
    playing: true,
    timestamp: 10000,
}

test('desktop lyrics use the web player lead and advance between clock samples', () => {
    assert.equal(lyricAt(track, clock, 11149)?.text, 'A')
    assert.equal(lyricAt(track, clock, 11150)?.text, 'First')
    assert.equal(lyricAt(track, clock, 14650)?.translation, 'Two')
    assert.equal(lyricAt(track, clock, 20000), null)
})

test('pause freezes a line, seeking back restores it and another track is ignored', () => {
    assert.equal(
        lyricAt(track, { ...clock, playing: false, positionMs: 2200 }, 30000)?.text,
        'First',
    )
    assert.equal(lyricAt(track, { ...clock, positionMs: 7000 }, 10000)?.text, 'Second')
    assert.equal(
        lyricAt(track, { ...clock, positionMs: 1000, timestamp: 12000 }, 13000)?.text,
        'First',
    )
    assert.equal(lyricAt(track, { ...clock, trackId: 'b' }, 10000), null)
    assert.equal(lyricAt({ ...track, lyrics: [] }, clock, 17000)?.translation, 'Artist')
})

test('only known lyric fields cross into the overlay and invalid timelines are ignored', () => {
    assert.deepEqual(
        parseLyricsMessage({
            ...track,
            unrelated: 42,
            lyrics: [track.lyrics[1], null, { timeMs: -1, text: 'metadata' }, track.lyrics[0]],
        }),
        track,
    )
    assert.equal(parseLyricsMessage({ ...clock, positionMs: Infinity }), null)
    assert.equal(parseLyricsMessage({ ...track, lyrics: Array(5001) }), null)
    assert.equal(parseLyricsMessage({ type: 'style' }), null)
})
