import { ipcMain, shell } from 'electron'
import { emailPlaceholder } from '../../shared/names'
import type { StudentDetails } from '../../shared/types'
import { getDatabase } from '../database/database'
import { addStudent, getStudent, getStudents, updateStudent } from '../database/students'
import { getGoogleAccountEmail } from '../services/google'

export function registerStudentHandlers(): void {
    ipcMain.handle('students:getAll', () => getStudents())

    ipcMain.handle('students:add', (_, details: StudentDetails) => addStudent(details))

    ipcMain.handle('students:update', (_, id: number, details: StudentDetails) =>
        updateStudent(id, details)
    )

    ipcMain.handle('students:delete', (_, id: number) => {
        const result = getDatabase().prepare('DELETE FROM STUDENT WHERE student_id = ?').run(id)

        return result.changes > 0
    })

    ipcMain.handle('students:compose', async (_, id: number) => {
        const student = getStudent(id)
        const sender = getGoogleAccountEmail('gmail')

        const url = new URL('https://mail.google.com/mail/')
        url.search = new URLSearchParams({
            view: 'cm',
            fs: '1',
            to: student.email || emailPlaceholder(student)
        }).toString()

        if (sender) url.searchParams.set('authuser', sender)

        await shell.openExternal(url.toString())
    })
}
