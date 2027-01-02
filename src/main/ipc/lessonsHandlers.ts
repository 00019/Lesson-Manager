import { ipcMain, shell } from 'electron'
import { existsSync } from 'node:fs'
import { getDatabase } from '../database/database'
import { getAllLessons, updateLesson } from '../database/lessons'
import { getLessonRecord, withLessonLock } from '../archive/archiveService'
import { ensureLessonStructure, lessonDirectory } from '../lessonFiles/paths'
import { trashDriveFile } from '../services/drive'

export function registerLessonHandlers(): void {
    ipcMain.handle('lessons:getAll', () => getAllLessons())

    ipcMain.handle(
        'lessons:add',
        (
            _,
            title: string,
            date: string | undefined,
            topicId: number | undefined,
            studentIds: number[]
        ) => {
            const db = getDatabase()
            const trimmedTitle = title.trim()

            if (!trimmedTitle) throw new Error('Lesson title is required.')

            const addLesson = db.transaction(() => {
                const result = db
                    .prepare(
                        `
            INSERT INTO LESSON (title, date, topic_id)
            VALUES (?, ?, ?)
          `
                    )
                    .run(trimmedTitle, date || null, topicId ?? null)

                const lessonId = Number(result.lastInsertRowid)

                ensureLessonStructure(lessonId)

                const insertStudent = db.prepare(`
          INSERT INTO STUDENT_LESSONS (student_id, lesson_id)
          VALUES (?, ?)
        `)

                for (const studentId of studentIds) {
                    insertStudent.run(studentId, lessonId)
                }

                return lessonId
            })

            return addLesson()
        }
    )

    ipcMain.handle(
        'lessons:update',
        (
            _,
            id: number,
            title: string,
            date: string | undefined,
            topicId: number | undefined,
            studentIds: number[]
        ) => updateLesson(id, title, date, topicId, studentIds)
    )

    ipcMain.handle('lessons:delete', (_, id: number) =>
        withLessonLock(id, async () => {
            const folderPath = lessonDirectory(id)
            const lesson = getLessonRecord(id)

            if (lesson.drive_file_id) await trashDriveFile(lesson.drive_file_id)
            if (existsSync(folderPath)) await shell.trashItem(folderPath)

            return (
                getDatabase().prepare('DELETE FROM LESSON WHERE lesson_id = ?').run(id).changes > 0
            )
        })
    )

    ipcMain.handle('lessons:start', (_, id: number) => {
        const db = getDatabase()

        const result = db
            .prepare(
                `
      UPDATE LESSON
      SET storage_location = 1, taught = 1
      WHERE lesson_id = ? AND storage_location = 0
    `
            )
            .run(id)

        return result.changes > 0
    })
}
