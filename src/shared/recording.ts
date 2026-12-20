export const recordingFrameRate = 30

export const recordingMimeTypes = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm']

const bitsPerPixel = 0.1
const minBitrate = 5_000_000
const maxBitrate = 25_000_000

export function videoBitrate(width: number, height: number): number {
    const target = width * height * recordingFrameRate * bitsPerPixel
    return Math.round(Math.min(maxBitrate, Math.max(minBitrate, target)))
}

export function pickMimeType(isSupported: (mimeType: string) => boolean): string | null {
    return recordingMimeTypes.find(isSupported) ?? null
}
