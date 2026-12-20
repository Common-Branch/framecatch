import { describe, expect, test } from 'vitest'
import type { Settings } from '../shared/types'
import { parseSettings } from './parseSettings'

const defaults: Settings = {
    saveFolder: 'C:\\Pictures\\framecatch',
    screenshotRegionHotkey: 'CommandOrControl+Shift+S',
    screenshotFullHotkey: 'CommandOrControl+Shift+F',
    recordFullHotkey: 'CommandOrControl+Shift+R'
}

describe('parseSettings', () => {
    test('overrides defaults with values from JSON', () => {
        const json = JSON.stringify({
            saveFolder: 'D:\\Shots',
            screenshotRegionHotkey: 'Alt+1',
            screenshotFullHotkey: 'Alt+2',
            recordFullHotkey: 'Alt+3'
        })
        expect(parseSettings(json, defaults)).toEqual({
            saveFolder: 'D:\\Shots',
            screenshotRegionHotkey: 'Alt+1',
            screenshotFullHotkey: 'Alt+2',
            recordFullHotkey: 'Alt+3'
        })
    })

    test('fills missing fields from defaults', () => {
        const json = JSON.stringify({ saveFolder: 'D:\\Shots' })
        expect(parseSettings(json, defaults)).toEqual({
            ...defaults,
            saveFolder: 'D:\\Shots'
        })
    })

    test('throws when a field has the wrong type', () => {
        const json = JSON.stringify({ saveFolder: 123 })
        expect(() => parseSettings(json, defaults)).toThrow()
    })

    test('throws on broken JSON', () => {
        expect(() => parseSettings('{not json', defaults)).toThrow()
    })

    test('throws when JSON is not an object', () => {
        expect(() => parseSettings('null', defaults)).toThrow()
        expect(() => parseSettings('[]', defaults)).toThrow()
    })
})
