import { randomUUID } from 'node:crypto'
import { open, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { ensureLessonStructure } from './paths'

const active = new Map<string, { lessonId: number; handle: FileHandle; queue: Promise<unknown> }>()

export async function beginRecording(lessonId: number, extension: string): Promise<string> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const name = `${stamp}.${extension === 'mp4' ? 'mp4' : 'webm'}`
    const file = path.join(ensureLessonStructure(lessonId), 'recordings', name)
    const id = randomUUID()

    active.set(id, { lessonId, handle: await open(file, 'w'), queue: Promise.resolve() })
    return id
}

export async function appendRecording(id: string, data: ArrayBuffer): Promise<void> {
    const recording = active.get(id)

    if (!recording) throw new Error('This recording is no longer open.')

    const next = recording.queue.then(() => recording.handle.appendFile(new Uint8Array(data)))
    recording.queue = next.catch(() => undefined)
    await next
}

export async function endRecording(id: string): Promise<void> {
    const recording = active.get(id)

    if (!recording) return

    active.delete(id)
    await recording.queue
    await recording.handle.close()
}

export function isRecording(lessonId: number): boolean {
    return [...active.values()].some((recording) => recording.lessonId === lessonId)
}

export function hasActiveRecording(): boolean {
    return active.size > 0
}
