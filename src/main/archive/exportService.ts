import { cp, mkdir, copyFile } from 'node:fs/promises'
import path from 'node:path'
import type { ExportKind } from '../../shared/types'
import { ensureLessonStructure } from '../lessonFiles/paths'
import { downloadFile } from '../services/drive'
import { getLessonRecord, withLessonLock, withTemporaryDirectory } from './archiveService'
import { availablePath, lessonBaseName } from './naming'
import { unzipToDirectory, zipDirectory } from './zip'

export async function buildLessonZip(id: number, destination: string): Promise<void> {
    const lesson = getLessonRecord(id)

    if (lesson.storage_location === 2) {
        if (!lesson.drive_file_id) throw new Error('No Drive file is recorded for this lesson.')
        await downloadFile(lesson.drive_file_id, destination)
    } else {
        await zipDirectory(ensureLessonStructure(id), destination)
    }
}

async function exportFolder(id: number, destination: string): Promise<void> {
    if (getLessonRecord(id).storage_location !== 2) {
        await cp(ensureLessonStructure(id), destination, { recursive: true })
        return
    }

    await withTemporaryDirectory(async (temporary) => {
        const zip = path.join(temporary, 'lesson.zip')
        await buildLessonZip(id, zip)
        await unzipToDirectory(zip, destination)
    })
}

export async function exportLessons(
    ids: number[],
    kind: ExportKind,
    directory: string
): Promise<string> {
    let target = directory

    if (kind === 'zip' && ids.length > 1) {
        const date = new Date().toISOString().slice(0, 10)
        target = availablePath(directory, `Lesson export ${date}`)
        await mkdir(target)
    }

    let first = ''

    for (const id of ids) {
        await withLessonLock(id, async () => {
            const output = availablePath(target, lessonBaseName(id), kind === 'zip' ? '.zip' : '')
            first ||= output

            if (kind === 'folder') {
                await exportFolder(id, output)
                return
            }

            await withTemporaryDirectory(async (temporary) => {
                const zip = path.join(temporary, 'lesson.zip')
                await buildLessonZip(id, zip)
                await copyFile(zip, output)
            })
        })
    }

    return ids.length > 1 && kind === 'zip' ? target : first
}
