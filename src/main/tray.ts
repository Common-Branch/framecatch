import { app, Menu, nativeImage, Tray } from 'electron'
import icon from '../../resources/icon.png?asset'

let tray: Tray | null = null
let recording = false
let openSettings: () => void = () => undefined
let toggleRecording: () => void = () => undefined

function buildMenu(): Menu {
    return Menu.buildFromTemplate([
        { label: 'Settings', click: () => openSettings() },
        {
            label: recording ? 'Stop recording' : 'Start recording',
            click: () => toggleRecording()
        },
        { label: 'Quit', click: () => app.quit() }
    ])
}

export function createTray(onOpen: () => void, onToggleRecording: () => void): void {
    openSettings = onOpen
    toggleRecording = onToggleRecording
    const image = nativeImage.createFromPath(icon).resize({ width: 16, height: 16 })
    tray = new Tray(image)
    tray.setToolTip('Framecatch')
    tray.setContextMenu(buildMenu())
}

export function setTrayRecording(isRecording: boolean): void {
    recording = isRecording
    if (tray === null) return
    tray.setToolTip(isRecording ? 'Framecatch (recording)' : 'Framecatch')
    if (process.platform === 'darwin') tray.setTitle(isRecording ? 'REC' : '')
    tray.setContextMenu(buildMenu())
}
