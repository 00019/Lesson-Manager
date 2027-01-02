import { existsSync } from 'node:fs'
import path from 'node:path'

export function lessonBaseName(lessonId: number): string {
    return String(lessonId)
}

export function lessonZipName(lessonId: number): string {
    return `${lessonBaseName(lessonId)}.zip`
}

export function availablePath(directory: string, base: string, extension = ''): string {
    let candidate = path.join(directory, `${base}${extension}`)

    for (let index = 2; existsSync(candidate); index += 1) {
        candidate = path.join(directory, `${base} (${index})${extension}`)
    }

    return candidate
}
