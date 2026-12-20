import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import { getSettings } from './settings'

async function nextFilePath(extension: string): Promise<string> {
    const { saveFolder } = getSettings()
    await mkdir(saveFolder, { recursive: true })
    return join(saveFolder, `framecatch-${Date.now()}.${extension}`)
}

export async function savePng(png: Buffer): Promise<string> {
    const file = await nextFilePath('png')
    await writeFile(file, png)
    return file
}

export function recordingPath(): Promise<string> {
    return nextFilePath('webm')
}
