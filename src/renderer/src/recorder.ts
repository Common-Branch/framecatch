import { pickMimeType, recordingFrameRate, videoBitrate } from '../../shared/recording'

const api = window.recorderApi
const stopGraceMs = 2500

let recorder: MediaRecorder | null = null
let capture: MediaStream | null = null
let queue: Promise<void> = Promise.resolve()
let failure: string | null = null
let running = false
let finishing: Promise<void> | null = null
let sentBytes = 0

function describe(error: unknown): string {
    if (error instanceof Error) {
        return error.name && error.name !== 'Error'
            ? `${error.name}: ${error.message}`
            : error.message
    }
    return String(error)
}

function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

function release(): void {
    capture?.getTracks().forEach((track) => track.stop())
    capture = null
    recorder = null
    running = false
}

function enqueue(task: () => Promise<void>): void {
    queue = queue.then(task)
}

function upload(blob: Blob): void {
    enqueue(async () => {
        if (failure !== null) return
        try {
            await api.writeChunk(new Uint8Array(await blob.arrayBuffer()))
            sentBytes += blob.size
        } catch (error) {
            failure = describe(error)
            console.error('chunk upload failed:', failure)
            if (recorder?.state === 'recording') recorder.stop()
        }
    })
}

function finish(reason: string): Promise<void> {
    if (finishing !== null) return finishing
    finishing = (async () => {
        console.log(`finishing (${reason})`)
        const drained = await Promise.race([
            queue.then(() => true),
            delay(stopGraceMs).then(() => false)
        ])
        if (!drained) console.warn('pending chunk uploads did not finish in time')
        const wasRunning = running
        const result = failure
        release()
        console.log(`recording ended, ${sentBytes} bytes written`)
        if (wasRunning) api.ended(result)
    })().finally(() => {
        finishing = null
    })
    return finishing
}

async function start(): Promise<void> {
    if (recorder !== null) throw new Error('A recording is already running')

    const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type))
    if (mimeType === null) throw new Error('This system cannot record WebM video')

    try {
        capture = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: recordingFrameRate },
            audio: false
        })

        const track = capture.getVideoTracks()[0]
        if (!track) throw new Error('The screen capture has no video')

        const { width = 1920, height = 1080 } = track.getSettings()
        const bitrate = videoBitrate(width, height)
        const next = new MediaRecorder(capture, { mimeType: mimeType, videoBitsPerSecond: bitrate })

        recorder = next
        failure = null
        sentBytes = 0
        queue = Promise.resolve()

        next.addEventListener('dataavailable', (event) => {
            console.log(`chunk ${event.data.size} bytes`)
            if (event.data.size > 0) upload(event.data)
        })
        next.addEventListener('error', () => {
            failure = failure ?? 'The recorder reported an error'
            console.error('recorder error event')
            if (next.state === 'recording') next.stop()
        })
        next.addEventListener('stop', () => {
            console.log('recorder stop event')
            if (running) void finish('stop event')
            else release()
        })
        track.addEventListener('ended', () => {
            console.log('capture track ended')
            if (next.state === 'recording') next.stop()
        })

        await new Promise<void>((resolve, reject) => {
            next.addEventListener('start', () => resolve(), { once: true })
            next.addEventListener(
                'error',
                () => reject(new Error('The recorder failed to start')),
                {
                    once: true
                }
            )
            next.start(1000)
        })

        running = true
        console.log(`recording ${width}x${height} as ${mimeType} at ${bitrate} bit/s`)
    } catch (error) {
        release()
        throw new Error(describe(error))
    }
}

function stop(): void {
    const active = recorder
    if (active === null) return

    console.log(`stop requested (recorder state: ${active.state})`)
    if (active.state === 'recording') {
        try {
            active.requestData()
            active.stop()
        } catch (error) {
            console.error('stopping the recorder threw:', describe(error))
        }
    }

    setTimeout(() => {
        if (recorder === active) void finish('recorder did not stop in time')
    }, stopGraceMs)
}

window.framecatchRecorder = { start, stop }
