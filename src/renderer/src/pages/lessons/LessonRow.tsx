import { useState, type MouseEvent } from 'react'
import { emailPlaceholder } from '../../../../shared/names'
import type { Lesson, Student } from '../../../../shared/types'
import { lessonMessage, lessonSubject } from './emailTemplate'
import { errorMessage } from './errorMessage'

export type LessonCommand =
    'teach' | 'open' | 'edit' | 'archive' | 'unarchive' | 'export' | 'delete'

interface Props {
    lesson: Lesson
    topicPath: string
    selected: boolean
    working: string
    onClick: (event: MouseEvent) => void
    onCommand: (command: LessonCommand) => void
}

const statuses = ['Not started', 'In progress', 'Archived']

function LessonRow({
    lesson,
    topicPath,
    selected,
    working,
    onClick,
    onCommand
}: Props): React.JSX.Element {
    const archived = lesson.storage_location === 2
    const [sending, setSending] = useState(false)
    const [choosing, setChoosing] = useState(false)
    const recipients = lesson.students.filter((student) => student.is_active)

    const openDrafts = async (groups: Student[][]): Promise<void> => {
        setChoosing(false)
        setSending(true)

        try {
            const { preferences } = await window.api.settings.get()
            const { tooLarge } = await window.api.transfer.emailInfo(lesson.lesson_id)

            for (const group of groups) {
                const names = group.map((student) => student.name).join(', ')

                await window.api.transfer.draft({
                    lessonId: lesson.lesson_id,
                    recipients: [
                        ...new Set(
                            group.map((student) => student.email || emailPlaceholder(student))
                        )
                    ],
                    subject: names ? `${lessonSubject(lesson)} (${names})` : lessonSubject(lesson),
                    message: lessonMessage(lesson, group, preferences.yourName ?? '', tooLarge)
                })
            }
        } catch (failure) {
            window.alert(errorMessage(failure))
        } finally {
            setSending(false)
        }
    }

    const commands: [LessonCommand, string, string][] = archived
        ? [['unarchive', 'Unarchive', 'secondary-button']]
        : [
              ['teach', lesson.storage_location === 0 ? 'Start' : 'Continue', 'primary-button'],
              ['open', 'Open', 'secondary-button'],
              ['edit', 'Edit', 'secondary-button'],
              ...(lesson.storage_location === 1
                  ? ([['archive', 'Archive', 'secondary-button']] as [
                        LessonCommand,
                        string,
                        string
                    ][])
                  : [])
          ]
    commands.push(['export', 'Export', 'secondary-button'], ['delete', 'Delete', 'delete-button'])

    return (
        <div
            className={selected ? 'lesson-row selected' : 'lesson-row'}
            aria-selected={selected}
            role="option"
            tabIndex={0}
            onClick={onClick}
        >
            <div className="lesson-info">
                <strong>{lesson.title}</strong>
                <span>
                    {lesson.date || 'No date assigned'}, {topicPath || 'Unassigned topic'}
                </span>
                <span>Status: {working || statuses[lesson.storage_location]}</span>
                <div className="lesson-students">
                    {lesson.students.length > 0 ? (
                        lesson.students.map((student) => (
                            <span className="lesson-student-tag" key={student.student_id}>
                                {student.name}
                            </span>
                        ))
                    ) : (
                        <span>No students assigned</span>
                    )}
                </div>
            </div>
            <div className="student-actions lesson-actions">
                {archived && (
                    <button
                        type="button"
                        className="secondary-button email-button"
                        disabled={Boolean(working) || sending}
                        aria-label="Email students"
                        title={sending ? 'Preparing email...' : 'Email students'}
                        onClick={() =>
                            recipients.length > 1
                                ? setChoosing(!choosing)
                                : void openDrafts([recipients])
                        }
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <path d="m3 7 9 6 9-6" />
                        </svg>
                    </button>
                )}
                {archived && choosing && (
                    <>
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() => void openDrafts([recipients])}
                        >
                            Email all
                        </button>
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() => void openDrafts(recipients.map((student) => [student]))}
                        >
                            Email separately
                        </button>
                    </>
                )}
                {commands.map(([command, label, style]) => (
                    <button
                        key={command}
                        type="button"
                        className={style}
                        disabled={Boolean(working)}
                        onClick={() => onCommand(command)}
                    >
                        {label}
                    </button>
                ))}
            </div>
        </div>
    )
}

export default LessonRow
