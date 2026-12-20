import { dialog, ipcMain } from 'electron'
import { settingsSchema } from '../shared/settingsSchema'
import { getSettings, saveSettings } from './settings'
import { applyHotkeys, pauseHotkeys, resumeHotkeys } from './hotkey'
import { captureRegion, captureFullscreen, toggleRecording } from './actions'
import { registerRecorderIpc } from './recorder'

export function registerIpc(): void {
    registerRecorderIpc()

    ipcMain.handle('settings:get', () => getSettings())

    ipcMain.handle('settings:save', async (_event, input: unknown) => {
        const next = settingsSchema.parse(input)
        const accelerators = [
            next.screenshotRegionHotkey,
            next.screenshotFullHotkey,
            next.recordFullHotkey
        ]
        if (new Set(accelerators).size !== accelerators.length) {
            throw new Error('Invalid settings')
        }

        const failed = applyHotkeys([
            {
                id: 'screenshot-region',
                accelerator: next.screenshotRegionHotkey,
                handler: captureRegion
            },
            {
                id: 'screenshot-full',
                accelerator: next.screenshotFullHotkey,
                handler: captureFullscreen
            },
            {
                id: 'record-full',
                accelerator: next.recordFullHotkey,
                handler: toggleRecording
            }
        ])

        if (failed.length === 0) {
            await saveSettings(next)
        }
        return failed
    })

    ipcMain.on('hotkeys:pause', () => pauseHotkeys())
    ipcMain.on('hotkeys:resume', () => resumeHotkeys())

    ipcMain.handle('settings:choose-folder', async () => {
        const result = await dialog.showOpenDialog({
            properties: ['openDirectory', 'createDirectory']
        })
        return result.canceled ? null : result.filePaths[0]
    })
}
