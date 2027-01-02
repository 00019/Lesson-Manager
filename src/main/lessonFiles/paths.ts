import { mkdirSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getLessonStorageDirectory } from '../database/database'

export function assertLessonId(id: number): void {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Invalid lesson.')
}

export function lessonDirectory(id: number): string {
    assertLessonId(id)
    return path.join(getLessonStorageDirectory(), String(id))
}

export function ensureLessonStructure(id: number): string {
    const root = lessonDirectory(id)

    for (const folder of ['images', 'whiteboards', 'recordings']) {
        mkdirSync(path.join(root, folder), { recursive: true })
    }

    return root
}

export function safeChild(directory: string, name: string): string {
    if (!name || name !== path.basename(name) || name.startsWith('.')) {
        throw new Error('Invalid file name.')
    }

    return path.join(directory, name)
}

export async function writeJson(file: string, value: unknown): Promise<void> {
    const temporary = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`
    await writeFile(temporary, JSON.stringify(value, null, 2), 'utf8')
    await rename(temporary, file)
}
