import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import type { EmailInfo, EmailRequest, ExportKind } from '../../shared/types'
import {
    archiveLesson,
    getLessonRecord,
    unarchiveLesson,
    withLessonLock,
    withTemporaryDirectory,
    type LessonRecord
} from '../archive/archiveService'
import { buildLessonZip, exportLessons } from '../archive/exportService'
import { lessonZipName } from '../archive/naming'
import { isRecording } from '../lessonFiles/recordings'
import { downloadFile, getDriveFileSize, shareWithReader } from '../services/drive'
import { getGoogleAccountEmail } from '../services/google'
import { createDraft, emailPattern, type Attachment } from '../services/gmail'

const attachmentLimit = 25 * 1000 * 1000

function archivedFileId(lesson: LessonRecord): string {
    if (!lesson.drive_file_id) throw new Error('No Drive file is recorded for this lesson.')

    return lesson.drive_file_id
}

function withLessonZip<T>(id: number, task: (zip: string) => Promise<T>): Promise<T> {
    if (isRecording(id)) throw new Error('End the lesson before emailing it.')

    return withTemporaryDirectory(async (temporary) => {
        const zip = path.join(temporary, 'lesson.zip')
        await buildLessonZip(id, zip)
        return task(zip)
    })
}

async function lessonZipSize(lesson: LessonRecord): Promise<number> {
    if (lesson.storage_location === 2) return getDriveFileSize(archivedFileId(lesson))

    return withLessonZip(lesson.lesson_id, async (zip) => (await stat(zip)).size)
}

export function registerTransferHandlers(): void {
    ipcMain.handle('lessons:archive', (_, id: number) => archiveLesson(id))
    ipcMain.handle('lessons:unarchive', (_, id: number) => unarchiveLesson(id))

    ipcMain.handle('lessons:export', async (event, ids: number[], kind: ExportKind) => {
        const window = BrowserWindow.fromWebContents(event.sender)!
        const result = await dialog.showOpenDialog(window, {
            title: 'Choose where to export',
            buttonLabel: 'Export here',
            properties: ['openDirectory', 'createDirectory']
        })

        if (result.canceled) return false

        const output = await exportLessons(ids, kind, path.resolve(result.filePaths[0]))
        shell.showItemInFolder(output)
        return true
    })

    ipcMain.handle('lessons:emailInfo', async (_, id: number): Promise<EmailInfo> => {
        const size = await lessonZipSize(getLessonRecord(id))

        return {
            attachmentName: lessonZipName(id),
            size,
            tooLarge: size > attachmentLimit
        }
    })

    ipcMain.handle('lessons:draft', async (_, request: EmailRequest) => {
        const lesson = getLessonRecord(request.lessonId)
        const sender = getGoogleAccountEmail('gmail')
        const name = lessonZipName(request.lessonId)
        const readAttachment = async (zip: string): Promise<Attachment> => ({
            name,
            data: await readFile(zip)
        })
        let { message } = request
        let attachment: Attachment | undefined

        if (!sender) throw new Error('Connect Gmail in Settings first.')

        if (lesson.storage_location !== 2) {
            attachment = await withLessonLock(request.lessonId, () =>
                withLessonZip(request.lessonId, readAttachment)
            )

            if (attachment.data.length > attachmentLimit) {
                throw new Error(
                    'This lesson is over 25 MB. Archive it first so it can be sent as a Drive link.'
                )
            }
        } else if ((await lessonZipSize(lesson)) > attachmentLimit) {
            const fileId = archivedFileId(lesson)
            let link = `https://drive.google.com/file/d/${fileId}/view`

            for (const recipient of request.recipients) {
                if (emailPattern.test(recipient)) link = await shareWithReader(fileId, recipient)
            }

            message += `\n\nDownload the materials (save as ${name}): ${link}`
        } else {
            attachment = await withTemporaryDirectory(async (temporary) => {
                const zip = path.join(temporary, 'lesson.zip')
                await downloadFile(archivedFileId(lesson), zip)
                return readAttachment(zip)
            })
        }

        const id = await createDraft(request.recipients, request.subject, message, attachment)

        await shell.openExternal(
            `https://mail.google.com/mail/?authuser=${encodeURIComponent(sender)}#drafts?compose=${id}`
        )
    })
}
