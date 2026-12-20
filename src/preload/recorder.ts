import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('recorderApi', {
    writeChunk: (data: Uint8Array): Promise<void> => ipcRenderer.invoke('recorder:chunk', data),
    ended: (failure: string | null): void => ipcRenderer.send('recorder:ended', failure)
})
