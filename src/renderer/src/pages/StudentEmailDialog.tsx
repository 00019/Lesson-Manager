import { useEffect, useState } from 'react'
import Modal from '../components/Modal'
import { emailPlaceholder } from '../../../shared/names'
import type { EmailInfo, Lesson, Student } from '../../../shared/types'
import { attachmentNote, lessonMessage, lessonSubject } from './lessons/emailTemplate'
import { errorMessage } from './lessons/errorMessage'

interface Props {
    student: Student
    onClose: () => void
}

interface LessonEmailProps {
    student: Student
    lesson: Lesson
    yourName: string
    sending: boolean
    onSend: (subject: string, message: string) => void
}

function LessonEmail({
    student,
    lesson,
    yourName,
    sending,
    onSend
}: LessonEmailProps): React.JSX.Element {
    const [subject, setSubject] = useState(() => lessonSubject(lesson))
    const [edited, setEdited] = useState<string | null>(null)
    const [info, setInfo] = useState<EmailInfo | null>(null)
    const [error, setError] = useState('')

    useEffect(() => {
        window.api.transfer
            .emailInfo(lesson.lesson_id)
            .then(setInfo, (failure) => setError(errorMessage(failure)))
    }, [lesson.lesson_id])

    const archived = lesson.storage_location === 2
    const message =
        edited ?? lessonMessage(lesson, [student], yourName, archived && !!info?.tooLarge)
    const blocked = !info || (info.tooLarge && !archived)

    return (
        <>
            <label htmlFor="student-email-subject">Subject</label>
            <input
                id="student-email-subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
            />
            <label htmlFor="student-email-message">Message</label>
            <textarea
                id="student-email-message"
                rows={9}
                value={message}
                onChange={(event) => setEdited(event.target.value)}
            />
            {error ? (
                <p className="error-message">{error}</p>
            ) : (
                <p className="form-description">{attachmentNote(lesson, info)}</p>
            )}
            <button
                type="button"
                className="primary-button"
                disabled={sending || blocked}
                onClick={() => onSend(subject, message)}
            >
                {sending ? 'Opening...' : 'Open draft in Gmail'}
            </button>
        </>
    )
}

function StudentEmailDialog({ student, onClose }: Props): React.JSX.Element {
    const [lessons, setLessons] = useState<Lesson[]>([])
    const [lessonId, setLessonId] = useState('')
    const [sender, setSender] = useState('')
    const [yourName, setYourName] = useState('')
    const [sending, setSending] = useState(false)
    const [status, setStatus] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        window.api.settings.get().then(
            (settings) => {
                setSender(settings.gmail.connected ? settings.gmail.email : '')
                setYourName(settings.preferences.yourName ?? '')
            },
            (failure) => setError(errorMessage(failure))
        )
        window.api.lessons.getAll().then(setLessons, (failure) => setError(errorMessage(failure)))
    }, [])

    const assigned = (lesson: Lesson): boolean =>
        lesson.students.some((item) => item.student_id === student.student_id)
    const groups: [string, Lesson[]][] = [
        [`${student.first_name}’s lessons`, lessons.filter(assigned)],
        ['Other lessons', lessons.filter((lesson) => !assigned(lesson))]
    ]
    const lesson = lessons.find((item) => item.lesson_id === Number(lessonId))

    const compose = async (): Promise<void> => {
        setError('')

        try {
            await window.api.students.compose(student.student_id)
        } catch (failure) {
            setError(errorMessage(failure))
        }
    }

    const sendLesson = async (subject: string, message: string): Promise<void> => {
        setSending(true)
        setError('')
        setStatus('')

        try {
            await window.api.transfer.draft({
                lessonId: Number(lessonId),
                recipients: [student.email || emailPlaceholder(student)],
                subject,
                message
            })
            setStatus('Draft opened in your browser.')
            setLessonId('')
        } catch (failure) {
            setError(errorMessage(failure))
        } finally {
            setSending(false)
        }
    }

    return (
        <Modal title={`Email ${student.name}`} onClose={sending ? () => undefined : onClose}>
            <p className="form-description">
                To: {student.email || emailPlaceholder(student)} (
                {student.is_parent_email ? 'parent' : 'student'})
                <br />
                From: {sender || 'Gmail is not connected. Connect it in Settings.'}
            </p>
            <button
                type="button"
                className="secondary-button"
                disabled={sending}
                onClick={() => void compose()}
            >
                Write in Gmail
            </button>
            <label htmlFor="student-email-lesson">Email a lesson</label>
            <select
                id="student-email-lesson"
                value={lessonId}
                disabled={!sender || sending}
                onChange={(event) => {
                    setLessonId(event.target.value)
                    setStatus('')
                    setError('')
                }}
            >
                <option value="">Select a lesson...</option>
                {groups.map(([label, items]) =>
                    items.length === 0 ? null : (
                        <optgroup label={label} key={label}>
                            {items.map((item) => (
                                <option key={item.lesson_id} value={item.lesson_id}>
                                    {item.title}
                                    {item.date ? ` (${item.date})` : ''}
                                </option>
                            ))}
                        </optgroup>
                    )
                )}
            </select>
            {lesson && (
                <LessonEmail
                    key={lesson.lesson_id}
                    student={student}
                    lesson={lesson}
                    yourName={yourName}
                    sending={sending}
                    onSend={(subject, message) => void sendLesson(subject, message)}
                />
            )}
            {status && <p className="form-description">{status}</p>}
            {error && <p className="error-message">{error}</p>}
            <div className="dialog-actions">
                <button
                    type="button"
                    className="cancel-button"
                    disabled={sending}
                    onClick={onClose}
                >
                    Close
                </button>
            </div>
        </Modal>
    )
}

export default StudentEmailDialog
