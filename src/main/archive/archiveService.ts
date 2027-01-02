import { app } from 'electron'
import { existsSync } from 'node:fs'
import { mkdtemp, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { getDatabase } from '../database/database'
import { isRecording } from '../lessonFiles/recordings'
import { ensureLessonStructure, lessonDirectory } from '../lessonFiles/paths'
import { downloadFile, trashDriveFile, uploadZip } from '../services/drive'
import { lessonBaseName } from './naming'
import { unzipToDirectory, zipDirectory } from './zip'

export interface LessonRecord {
    lesson_id: number
    title: string
    storage_location: number
    drive_file_id: string | null
}

const busy = new Set<number>()

export function getLessonRecord(id: number): LessonRecord {
    const lesson = getDatabase()
        .prepare(
            'SELECT lesson_id, title, storage_location, drive_file_id FROM LESSON WHERE lesson_id = ?'
        )
        .get(id) as LessonRecord | undefined

    if (!lesson) throw new Error('This lesson no longer exists.')

    return lesson
}

export async function withTemporaryDirectory<T>(
    task: (directory: string) => Promise<T>
): Promise<T> {
    const directory = await mkdtemp(path.join(app.getPath('temp'), 'lesson-manager-'))

    try {
        return await task(directory)
    } finally {
        await rm(directory, { recursive: true, force: true })
    }
}

export async function withLessonLock<T>(id: number, task: () => Promise<T>): Promise<T> {
    if (busy.has(id)) throw new Error('This lesson is busy. Try again in a moment.')

    busy.add(id)

    try {
        return await task()
    } finally {
        busy.delete(id)
    }
}

export function archiveLesson(id: number): Promise<void> {
    return withLessonLock(id, async () => {
        const lesson = getLessonRecord(id)

        if (lesson.storage_location === 2) return
        if (isRecording(id)) throw new Error('End the lesson before archiving it.')

        ensureLessonStructure(id)

        await withTemporaryDirectory(async (temporary) => {
            const zip = path.join(temporary, 'lesson.zip')
            await zipDirectory(lessonDirectory(id), zip)
            const fileId = await uploadZip(zip, lessonBaseName(id))

            getDatabase()
                .prepare(
                    'UPDATE LESSON SET storage_location = 2, drive_file_id = ? WHERE lesson_id = ?'
                )
                .run(fileId, id)
        })

        await rm(lessonDirectory(id), { recursive: true, force: true })
    })
}

export function unarchiveLesson(id: number): Promise<void> {
    return withLessonLock(id, async () => {
        const lesson = getLessonRecord(id)

        if (lesson.storage_location !== 2) return
        if (!lesson.drive_file_id) throw new Error('No Drive file is recorded for this lesson.')

        const destination = lessonDirectory(id)
        const staging = `${destination}.restoring`
        const fileId = lesson.drive_file_id

        await rm(staging, { recursive: true, force: true })
        await withTemporaryDirectory(async (temporary) => {
            const zip = path.join(temporary, 'lesson.zip')
            await downloadFile(fileId, zip)
            await unzipToDirectory(zip, staging)
        })

        if (existsSync(destination)) await rm(destination, { recursive: true, force: true })
        await rename(staging, destination)

        getDatabase()
            .prepare(
                'UPDATE LESSON SET storage_location = 1, drive_file_id = NULL WHERE lesson_id = ?'
            )
            .run(id)

        await trashDriveFile(fileId).catch((error) =>
            console.error('Could not remove the old Drive archive:', error)
        )
    })
}
