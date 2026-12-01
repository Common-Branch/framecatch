import type { Point, Rect } from './types'

export function rectFromPoints(a: Point, b: Point): Rect {
    return {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        width: Math.abs(a.x - b.x),
        height: Math.abs(a.y - b.y)
    }
}

// Round the edges, not the sizes, so rounding errors can't add up past the screen edge.
export function scaleRect(rect: Rect, scale: number): Rect {
    const left = Math.round(rect.x * scale)
    const top = Math.round(rect.y * scale)
    const right = Math.round((rect.x + rect.width) * scale)
    const bottom = Math.round((rect.y + rect.height) * scale)
    return { x: left, y: top, width: right - left, height: bottom - top }
}
