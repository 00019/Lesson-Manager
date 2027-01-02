import { EventEmitter } from 'node:events'
import type { Board, BoardPatch, LessonLink, ManifestUpdate, Workspace } from '../../shared/types'
import { downloadWebImage } from '../services/webImages'
import { removeImage, saveImageData } from './images'
import * as files from './workspace'

export const changes = new EventEmitter<{ changed: [lessonId: number, origin: string] }>()

let queue: Promise<unknown> = Promise.resolve()

function locked<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task)
    queue = result.catch(() => undefined)
    return result
}

async function mutate(lessonId: number, origin: string, task: () => Promise<void>): Promise<void> {
    await locked(task)
    changes.emit('changed', lessonId, origin)
}

export function loadWorkspace(lessonId: number): Promise<Workspace> {
    return locked(() => files.loadWorkspace(lessonId))
}

export function createBoard(lessonId: number, origin: string, board: Board): Promise<void> {
    return mutate(lessonId, origin, () => files.saveBoard(lessonId, board))
}

export function patchBoard(
    lessonId: number,
    origin: string,
    boardId: string,
    patch: BoardPatch
): Promise<void> {
    return mutate(lessonId, origin, () => files.patchBoard(lessonId, boardId, patch))
}

export function deleteBoard(lessonId: number, origin: string, boardId: string): Promise<void> {
    return mutate(lessonId, origin, () => files.deleteBoard(lessonId, boardId))
}

export function saveManifest(
    lessonId: number,
    origin: string,
    update: ManifestUpdate
): Promise<void> {
    return mutate(lessonId, origin, () => files.saveManifest(lessonId, update))
}

export function saveLinks(lessonId: number, origin: string, links: LessonLink[]): Promise<void> {
    return mutate(lessonId, origin, () => files.saveLinks(lessonId, links))
}

export function deleteImage(lessonId: number, origin: string, name: string): Promise<void> {
    return mutate(lessonId, origin, () => removeImage(lessonId, name))
}

export async function addImageData(
    lessonId: number,
    origin: string,
    data: Buffer,
    type: string
): Promise<string> {
    const name = await saveImageData(lessonId, data, type)
    changes.emit('changed', lessonId, origin)
    return name
}

export async function addImageFromUrl(
    lessonId: number,
    origin: string,
    address: string
): Promise<string> {
    const image = await downloadWebImage(address)
    return addImageData(lessonId, origin, image.data, image.type)
}
