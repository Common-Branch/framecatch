import { dialog, nativeImage } from 'electron'
import { scaleRect } from '../shared/rect'
import { takeFullscreenScreenshot } from './capture'
import { openOverlay } from './overlay'
import { getRecorderState, startRecording, stopRecording } from './recorder'
import { savePng } from './save'

let busy = false

// Runs a task only if no other task is running
async function runExclusive(task: () => Promise<void>): Promise<void> {
    if (busy) return
    busy = true
    try {
        await task()
    } catch (e) {
        console.error("Couldn't take and save a screenshot:", e)
        dialog.showErrorBox('Screenshot failed', e instanceof Error ? e.message : String(e))
    } finally {
        busy = false
    }
}

export function captureFullscreen(): Promise<void> {
    return runExclusive(async () => {
        const { png } = await takeFullscreenScreenshot()
        await savePng(png)
    })
}

export function captureRegion(): Promise<void> {
    return runExclusive(async () => {
        const { png, display } = await takeFullscreenScreenshot()
        const rect = await openOverlay(png.toString('base64'), display)
        if (rect === null) return

        const cropped = nativeImage.createFromBuffer(png).crop(scaleRect(rect, display.scaleFactor))
        await savePng(cropped.toPNG())
    })
}

export async function toggleRecording(): Promise<void> {
    const current = getRecorderState()
    try {
        if (current === 'idle') {
            await startRecording()
        } else if (current === 'recording') {
            await stopRecording()
        }
    } catch (e) {
        console.error("Couldn't record the screen:", e)
        dialog.showErrorBox('Recording failed', e instanceof Error ? e.message : String(e))
    }
}
