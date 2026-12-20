import {
    BrowserWindow,
    DesktopCapturerSource,
    dialog,
    ipcMain,
    session,
    systemPreferences
} from 'electron'
import { createWriteStream, WriteStream } from 'fs'
import { rm } from 'fs/promises'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { getActiveScreenSource } from './capture'
import { recordingPath } from './save'
import { setTrayRecording } from './tray'

type RecorderState = 'idle' | 'starting' | 'recording' | 'stopping'

interface Recording {
    win: BrowserWindow
    stream: WriteStream
    file: string
    bytes: number
    preloadError: string | null
    closed: boolean
    finished: Promise<void>
    finish: () => void
}

const partition = 'framecatch-recorder'
const stopTimeoutMs = 10_000

let state: RecorderState = 'idle'
let active: Recording | null = null
let starting: Promise<void> | null = null
let pendingSource: DesktopCapturerSource | null = null

export function getRecorderState(): RecorderState {
    return state
}

export function registerRecorderIpc(): void {
    session.fromPartition(partition).setDisplayMediaRequestHandler((_request, callback) => {
        callback(pendingSource ? { video: pendingSource } : null)
    })

    ipcMain.handle('recorder:chunk', async (event, data: Uint8Array) => {
        const current = active
        if (!current || current.closed || event.sender !== current.win.webContents) {
            throw new Error('No recording is running')
        }
        await writeChunk(current.stream, data)
        current.bytes += data.byteLength
    })

    ipcMain.on('recorder:ended', (event, failure: string | null) => {
        const current = active
        if (!current || event.sender !== current.win.webContents) return
        void finalize(current, failure)
    })
}

export async function startRecording(): Promise<void> {
    if (state !== 'idle') return
    state = 'starting'
    starting = begin()
    try {
        await starting
    } finally {
        starting = null
    }
}

export async function stopRecording(): Promise<void> {
    if (starting) await starting.catch(() => undefined)

    const current = active
    if (!current) return

    if (state === 'recording') {
        state = 'stopping'
        const timer = setTimeout(() => {
            void finalize(
                current,
                'The recorder stopped responding. The recording may be incomplete.'
            )
        }, stopTimeoutMs)

        current.win.webContents.executeJavaScript('window.framecatchRecorder.stop()').catch(() => {
            void finalize(
                current,
                'The recorder stopped unexpectedly. The recording may be incomplete.'
            )
        })

        await current.finished
        clearTimeout(timer)
        return
    }

    await current.finished
}

async function begin(): Promise<void> {
    let recording: Recording | null = null
    try {
        assertScreenAccess()
        pendingSource = await getActiveScreenSource()
        const file = await recordingPath()
        const stream = await openStream(file)

        recording = createRecording(createRecorderWindow(), stream, file)
        active = recording
        watch(recording)

        await loadRecorderPage(recording.win)
        await assertBridgeLoaded(recording)
        await recording.win.webContents.executeJavaScript('window.framecatchRecorder.start()')

        state = 'recording'
        setTrayRecording(true)
    } catch (error) {
        if (recording) {
            await finalize(recording, null, true)
        } else {
            pendingSource = null
            state = 'idle'
        }
        throw error
    }
}

function assertScreenAccess(): void {
    if (process.platform !== 'darwin') return
    const status = systemPreferences.getMediaAccessStatus('screen')
    if (status === 'denied' || status === 'restricted') {
        throw new Error(
            'Framecatch does not have permission to record the screen. Allow it in System Settings > Privacy & Security > Screen Recording, then restart Framecatch.'
        )
    }
}

async function assertBridgeLoaded(recording: Recording): Promise<void> {
    const bridge = await recording.win.webContents.executeJavaScript('typeof window.recorderApi')
    if (bridge === 'object') return
    const detail = recording.preloadError ? ` (${recording.preloadError})` : ''
    throw new Error(
        `The recorder could not start because its helper script failed to load${detail}. Restart Framecatch. If you are running it from source, stop the dev server, delete the out folder and start it again.`
    )
}

function createRecorderWindow(): BrowserWindow {
    return new BrowserWindow({
        show: false,
        width: 320,
        height: 240,
        skipTaskbar: true,
        webPreferences: {
            preload: join(__dirname, '../preload/recorder.js'),
            partition: partition,
            backgroundThrottling: false,
            nodeIntegration: false,
            contextIsolation: true
        }
    })
}

function loadRecorderPage(win: BrowserWindow): Promise<void> {
    const base = process.env['ELECTRON_RENDERER_URL']
    if (is.dev && base) return win.loadURL(`${base}/recorder.html`)
    return win.loadFile(join(__dirname, '../renderer/recorder.html'))
}

function createRecording(win: BrowserWindow, stream: WriteStream, file: string): Recording {
    let finish = (): void => undefined
    const finished = new Promise<void>((resolve) => {
        finish = resolve
    })
    return { win, stream, file, bytes: 0, preloadError: null, closed: false, finished, finish }
}

function watch(recording: Recording): void {
    recording.win.webContents.on('preload-error', (_event, preloadPath, error) => {
        recording.preloadError = `${preloadPath}: ${error.message}`
    })
    recording.win.webContents.on('console-message', (event) => {
        console.log('[recorder]', event.message)
    })
    recording.stream.on('error', (error) => {
        void finalize(recording, `Couldn't write the recording: ${error.message}`)
    })
    recording.win.webContents.on('render-process-gone', () => {
        void finalize(recording, 'The recorder crashed. The recording may be incomplete.')
    })
    recording.win.on('closed', () => {
        void finalize(recording, null)
    })
}

async function finalize(
    recording: Recording,
    failure: string | null,
    discard = false
): Promise<void> {
    if (recording.closed) return
    recording.closed = true

    if (!recording.win.isDestroyed()) recording.win.destroy()
    await closeStream(recording.stream)
    const empty = recording.bytes === 0
    if (discard || empty) await rm(recording.file, { force: true })

    if (active === recording) active = null
    pendingSource = null
    state = 'idle'
    setTrayRecording(false)
    recording.finish()

    const message =
        failure ?? (empty && !discard ? 'No video was captured, so nothing was saved.' : null)
    if (message !== null) dialog.showErrorBox('Recording failed', message)
}

function openStream(file: string): Promise<WriteStream> {
    return new Promise((resolve, reject) => {
        const stream = createWriteStream(file)
        stream.once('open', () => resolve(stream))
        stream.once('error', reject)
    })
}

function writeChunk(stream: WriteStream, data: Uint8Array): Promise<void> {
    return new Promise((resolve, reject) => {
        stream.write(data, (error) => (error ? reject(error) : resolve()))
    })
}

function closeStream(stream: WriteStream): Promise<void> {
    return new Promise((resolve) => {
        if (stream.closed || stream.destroyed) {
            resolve()
            return
        }
        stream.once('close', () => resolve())
        stream.end()
    })
}
