import { contextBridge, ipcRenderer } from 'electron'
import type { Rect } from '../shared/types'

contextBridge.exposeInMainWorld('overlayApi', {
    crop: (rect: Rect): void => ipcRenderer.send('overlay:crop', rect),
    close: (): void => ipcRenderer.send('overlay:close'),
    getImage: (): Promise<string> => ipcRenderer.invoke('overlay:get-image')
})
