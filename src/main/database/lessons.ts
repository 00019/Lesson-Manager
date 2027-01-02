import type { Lesson, Student } from '../../shared/types'
import { getDatabase } from './database'
import { getStudents } from './students'

export function getAllLessons(): Lesson[] {
    const db = getDatabase()

    const lessons = db
        .prepare(
            `
        SELECT
          l.lesson_id,
          l.topic_id,
          l.title,
          l.date,
          l.storage_location,
          l.taught,
          t.name AS topic_name
        FROM LESSON l
        LEFT JOIN TOPIC t ON l.topic_id = t.topic_id
        ORDER BY l.date DESC, l.title
      `
        )
        .all() as {
        lesson_id: number
        topic_id: number | null
        title: string
        date: string | null
        storage_location: number
        taught: number
        topic_name: string | null
    }[]

    const assignedStudents = db
        .prepare(
            `
        SELECT
          sl.lesson_id,
          s.*
        FROM STUDENT_LESSONS sl
        JOIN STUDENT s ON sl.student_id = s.student_id
      `
        )
        .all() as (Student & { lesson_id: number })[]

    return lessons.map((lesson) => ({
        ...lesson,
        students: assignedStudents.filter((student) => student.lesson_id === lesson.lesson_id)
    }))
}

export function updateLesson(
    id: number,
    title: string,
    date: string | undefined,
    topicId: number | undefined,
    studentIds: number[]
): boolean {
    const db = getDatabase()
    const trimmedTitle = title.trim()

    if (!trimmedTitle) throw new Error('Lesson title is required.')

    const update = db.transaction(() => {
        const result = db
            .prepare(
                `
            UPDATE LESSON
            SET title = ?, date = ?, topic_id = ?
            WHERE lesson_id = ?
          `
            )
            .run(trimmedTitle, date || null, topicId ?? null, id)

        if (result.changes === 0) return false

        db.prepare(
            `
          DELETE FROM STUDENT_LESSONS
          WHERE lesson_id = ?
        `
        ).run(id)

        const insertStudent = db.prepare(`
          INSERT INTO STUDENT_LESSONS (student_id, lesson_id)
          VALUES (?, ?)
        `)

        for (const studentId of studentIds) {
            insertStudent.run(studentId, id)
        }

        return true
    })

    return update()
}

export function getLessonDetails(id: number): {
    lesson: Lesson | undefined
    students: Student[]
    topics: unknown[]
} {
    const db = getDatabase()

    return {
        lesson: getAllLessons().find((lesson) => lesson.lesson_id === id),
        students: getStudents(),
        topics: db
            .prepare(
                `SELECT t.topic_id, t.name, t.parent_id, p.name AS parent_name
                 FROM TOPIC t LEFT JOIN TOPIC p ON t.parent_id = p.topic_id
                 ORDER BY COALESCE(p.name, t.name), t.name`
            )
            .all()
    }
}
