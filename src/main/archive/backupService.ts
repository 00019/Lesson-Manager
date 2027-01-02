import { app } from 'electron'
import { cp, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { getDatabase, getLessonStorageDirectory } from '../database/database'
import { hasActiveRecording } from '../lessonFiles/recordings'

function isInside(folder: string, root: string): boolean {
    const relative = path.relative(root, folder)

    return !relative.startsWith('..') && !path.isAbsolute(relative)
}

export async function createFullBackup(parent: string): Promise<string> {
    if (hasActiveRecording()) throw new Error('Stop recording before making a backup.')

    if (isInside(parent, app.getPath('userData'))) {
        throw new Error('Choose a folder outside the app data folder.')
    }

    const stamp = new Date().toLocaleString('sv-SE').replace(/:/g, '-')
    const target = path.join(parent, `Lesson Manager backup ${stamp}`)

    await mkdir(target)

    try {
        await getDatabase().backup(path.join(target, 'tutoring.sqlite'))
        await cp(getLessonStorageDirectory(), path.join(target, 'lessons'), { recursive: true })
    } catch (failure) {
        await rm(target, { recursive: true, force: true })
        throw failure
    }

    return target
}
