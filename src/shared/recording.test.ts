import { describe, expect, test } from 'vitest'
import { pickMimeType, recordingMimeTypes, videoBitrate } from './recording'

describe('videoBitrate', () => {
    test('scales with the number of pixels', () => {
        expect(videoBitrate(1920, 1080)).toBe(6_220_800)
        expect(videoBitrate(2560, 1440)).toBe(11_059_200)
    })

    test('never goes below the minimum', () => {
        expect(videoBitrate(640, 480)).toBe(5_000_000)
        expect(videoBitrate(0, 0)).toBe(5_000_000)
    })

    test('never goes above the maximum', () => {
        expect(videoBitrate(3840, 2160)).toBe(24_883_200)
        expect(videoBitrate(7680, 4320)).toBe(25_000_000)
    })

    test('returns a whole number', () => {
        expect(Number.isInteger(videoBitrate(1366, 768))).toBe(true)
    })
})

describe('pickMimeType', () => {
    test('returns the first supported type in order of preference', () => {
        expect(pickMimeType(() => true)).toBe(recordingMimeTypes[0])
        expect(pickMimeType((type) => type === 'video/webm;codecs=vp9')).toBe(
            'video/webm;codecs=vp9'
        )
    })

    test('falls back to plain webm', () => {
        expect(pickMimeType((type) => type === 'video/webm')).toBe('video/webm')
    })

    test('returns null when nothing is supported', () => {
        expect(pickMimeType(() => false)).toBeNull()
    })
})
