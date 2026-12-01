import type { Settings } from '../shared/types'
import { settingsSchema } from '../shared/settingsSchema'

export function parseSettings(text: string, defaults: Settings): Settings {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('Settings file must contain a JSON object')
    }
    // Defaults fill in fields that older versions didn't have. A wrong type throws.
    return settingsSchema.parse({ ...defaults, ...parsed })
}
