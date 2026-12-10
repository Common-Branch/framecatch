import { describe, expect, test } from 'vitest'
import { rectFromPoints, scaleRect } from './rect'

describe('rectFromPoints', () => {
    test('builds a rect from top-left to bottom-right', () => {
        expect(rectFromPoints({ x: 10, y: 20 }, { x: 50, y: 80 })).toEqual({
            x: 10,
            y: 20,
            width: 40,
            height: 60
        })
    })

    test('handles dragging from bottom-right to top-left', () => {
        expect(rectFromPoints({ x: 50, y: 80 }, { x: 10, y: 20 })).toEqual({
            x: 10,
            y: 20,
            width: 40,
            height: 60
        })
    })

    test('returns zero width and height for identical points', () => {
        expect(rectFromPoints({ x: 15, y: 25 }, { x: 15, y: 25 })).toEqual({
            x: 15,
            y: 25,
            width: 0,
            height: 0
        })
    })
})

describe('scaleRect', () => {
    test('returns the same values at scale 1', () => {
        expect(scaleRect({ x: 10, y: 20, width: 100, height: 50 }, 1)).toEqual({
            x: 10,
            y: 20,
            width: 100,
            height: 50
        })
    })

    test('scales and rounds for fractional DPI factors', () => {
        expect(scaleRect({ x: 11, y: 21, width: 101, height: 51 }, 1.25)).toEqual({
            x: 14,
            y: 26,
            width: 126,
            height: 64
        })
    })

    test('does not reach past the screen edge when rounding', () => {
        // 1280x720 CSS pixels at 1.5 is a 1920x1080 screenshot.
        expect(scaleRect({ x: 1, y: 1, width: 1279, height: 719 }, 1.5)).toEqual({
            x: 2,
            y: 2,
            width: 1918,
            height: 1078
        })
    })
})
