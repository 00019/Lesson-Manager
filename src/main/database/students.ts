import type { Student, StudentDetails } from '../../shared/types'
import { getDatabase } from './database'

const columns = [
    'first_name',
    'middle_name',
    'last_name',
    'parent_first_name',
    'parent_middle_name',
    'parent_last_name',
    'email',
    'is_parent_email',
    'is_active'
] as const

function toRow(details: StudentDetails): Record<(typeof columns)[number], string | number | null> {
    const firstName = details.first_name.trim()
    const lastName = details.last_name.trim()
    const parentFirstName = details.parent_first_name.trim()
    const parentLastName = details.parent_last_name.trim()
    const parentMiddleName = details.parent_middle_name.trim()

    if (!firstName || !lastName) throw new Error('First and last name are required.')

    if ((parentFirstName || parentMiddleName || parentLastName) && !parentFirstName) {
        throw new Error('Parent first name is required.')
    }

    return {
        first_name: firstName,
        middle_name: details.middle_name.trim(),
        last_name: lastName,
        parent_first_name: parentFirstName,
        parent_middle_name: parentMiddleName,
        parent_last_name: parentLastName,
        email: details.email?.trim() || null,
        is_parent_email: details.is_parent_email ? 1 : 0,
        is_active: details.is_active ? 1 : 0
    }
}

export function getStudents(): Student[] {
    return getDatabase().prepare('SELECT * FROM STUDENT ORDER BY name').all() as Student[]
}

export function getStudent(id: number): Student {
    const student = getDatabase().prepare('SELECT * FROM STUDENT WHERE student_id = ?').get(id) as
        Student | undefined

    if (!student) throw new Error('This student no longer exists.')

    return student
}

export function addStudent(details: StudentDetails): number {
    const placeholders = columns.map((column) => `@${column}`).join(', ')
    const result = getDatabase()
        .prepare(`INSERT INTO STUDENT (${columns.join(', ')}) VALUES (${placeholders})`)
        .run(toRow(details))

    return Number(result.lastInsertRowid)
}

export function updateStudent(id: number, details: StudentDetails): boolean {
    const assignments = columns.map((column) => `${column} = @${column}`).join(', ')
    const result = getDatabase()
        .prepare(`UPDATE STUDENT SET ${assignments} WHERE student_id = @student_id`)
        .run({ ...toRow(details), student_id: id })

    return result.changes > 0
}
