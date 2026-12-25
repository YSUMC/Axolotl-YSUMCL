/**
 * Bijective Minecraft Standard Galactic Alphabet (Enchanting Table) cipher.
 *
 * - ASCII A-Z / a-z map 1:1 to single-character SGA glyphs.
 * - Non-ASCII characters (such as Chinese text) are encoded into rune syllables
 *   wrapped in `⌜...⌟` using the first 16 SGA glyphs as hexadecimal digits so
 *   both English and Chinese round-trip losslessly.
 */

export const SGA_ALPHABET = [
    ['a', 'ᔑ'],
    ['b', 'ʖ'],
    ['c', 'ᓵ'],
    ['d', '↸'],
    ['e', 'ᒷ'],
    ['f', '⎓'],
    ['g', '⊣'],
    ['h', '⍑'],
    ['i', '╎'],
    ['j', '⋮'],
    ['k', 'ꖌ'],
    ['l', 'ꖎ'],
    ['m', 'ᒲ'],
    ['n', 'リ'],
    ['o', '𝙹'],
    ['p', '¡'],
    ['q', 'ᑑ'],
    ['r', '∷'],
    ['s', 'ᓭ'],
    ['t', 'ℸ'],
    ['u', '⚍'],
    ['v', '⍊'],
    ['w', '∴'],
    ['x', '⧸'],
    ['y', '‖'],
    ['z', '⨅'],
] as const

const RUNE_OPEN = '⌜'
const RUNE_CLOSE = '⌟'

const LATIN_TO_SGA = new Map<string, string>(SGA_ALPHABET)
const SGA_TO_LATIN = new Map<string, string>(SGA_ALPHABET.map(([latin, glyph]) => [glyph, latin]))

const HEX_DIGITS = SGA_ALPHABET.slice(0, 16).map(([, glyph]) => glyph)
const RUNE_TO_HEX = new Map<string, number>(HEX_DIGITS.map((glyph, index) => [glyph, index]))

function encodeCodePointToRunes(codePoint: number): string {
    const hex = codePoint.toString(16)
    let runes = ''
    for (const digit of hex) {
        runes += HEX_DIGITS[parseInt(digit, 16)]
    }
    return `${RUNE_OPEN}${runes}${RUNE_CLOSE}`
}

export function encodeToSga(input: string): string {
    let output = ''
    for (const char of input) {
        const lower = char.toLowerCase()
        const mapped = LATIN_TO_SGA.get(lower)
        if (mapped) {
            output += mapped
            continue
        }
        const codePoint = char.codePointAt(0)
        if (codePoint !== undefined && codePoint > 0x7f) {
            output += encodeCodePointToRunes(codePoint)
            continue
        }
        output += char
    }
    return output
}

export function decodeFromSga(input: string): string {
    const chars = Array.from(input)
    let output = ''
    let index = 0

    while (index < chars.length) {
        const current = chars[index]
        if (current === RUNE_OPEN) {
            const closeIndex = chars.indexOf(RUNE_CLOSE, index + 1)
            if (closeIndex > index + 1) {
                let codePoint = 0
                let valid = true
                for (let cursor = index + 1; cursor < closeIndex; cursor++) {
                    const nibble = RUNE_TO_HEX.get(chars[cursor])
                    if (nibble === undefined) {
                        valid = false
                        break
                    }
                    codePoint = codePoint * 16 + nibble
                }
                if (valid && codePoint >= 0 && codePoint <= 0x10ffff) {
                    output += String.fromCodePoint(codePoint)
                    index = closeIndex + 1
                    continue
                }
            }
        }

        const latin = SGA_TO_LATIN.get(current)
        output += latin ?? current
        index += 1
    }

    return output
}
