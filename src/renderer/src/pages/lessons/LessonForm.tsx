import { useState } from 'react'
import type { Lesson, Student } from '../../../../shared/types'
import TopicPicker from './TopicPicker'
import type { Topic } from './topicLabel'

interface Props {
    lesson?: Lesson
    students: Student[]
    topics: Topic[]
    onSaved: () => Promise<void>
    onClose?: () => void
}

function LessonForm({ lesson, students, topics, onSaved, onClose }: Props): React.JSX.Element {
    const [title, setTitle] = useState(lesson?.title ?? '')
    const [date, setDate] = useState(lesson?.date ?? '')
    const [topicId, setTopicId] = useState(lesson?.topic_id?.toString() ?? '')
    const [selected, setSelected] = useState(
        () => lesson?.students.map((student) => student.student_id) ?? []
    )
    const [status, setStatus] = useState('')

    const save = async (event: React.FormEvent): Promise<void> => {
        event.preventDefault()

        if (!title.trim()) return

        const values = [
            title.trim(),
            date || undefined,
            topicId ? Number(topicId) : undefined,
            selected
        ] as const

        try {
            if (lesson) {
                await window.api.lessons.update(lesson.lesson_id, ...values)
            } else {
                await window.api.lessons.add(...values)
                setTitle('')
                setDate('')
                setTopicId('')
                setSelected([])
            }

            await onSaved()
            setStatus(lesson && !onClose ? 'Changes saved.' : '')

            if (lesson) onClose?.()
        } catch {
            setStatus('Could not save lesson.')
        }
    }

    return (
        <div className="form-panel">
            <h2>{lesson ? 'Edit lesson' : 'Add lesson'}</h2>
            <form onSubmit={save}>
                <label htmlFor="lesson-title">Title</label>
                <input
                    id="lesson-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Lesson title"
                    autoFocus={Boolean(lesson)}
                    required
                />
                <label htmlFor="lesson-date">Date</label>
                <input
                    id="lesson-date"
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                />
                <label htmlFor="lesson-topic">Topic</label>
                <TopicPicker
                    id="lesson-topic"
                    topics={topics}
                    value={topicId}
                    onChange={setTopicId}
                />
                <label>Students</label>
                <div className="student-selection">
                    {students.length === 0 ? (
                        <p className="form-description">
                            Add students before assigning them to lessons.
                        </p>
                    ) : (
                        students.map((student) => (
                            <label className="student-checkbox-row" key={student.student_id}>
                                <input
                                    type="checkbox"
                                    checked={selected.includes(student.student_id)}
                                    onChange={() =>
                                        setSelected((previous) =>
                                            previous.includes(student.student_id)
                                                ? previous.filter((id) => id !== student.student_id)
                                                : [...previous, student.student_id]
                                        )
                                    }
                                />
                                {student.name}
                            </label>
                        ))
                    )}
                </div>
                {status && <p className="form-description">{status}</p>}
                <button className="primary-button" type="submit">
                    {lesson ? 'Save changes' : 'Add lesson'}
                </button>
                {lesson && onClose && (
                    <button className="cancel-button" type="button" onClick={onClose}>
                        Cancel editing
                    </button>
                )}
            </form>
        </div>
    )
}

export default LessonForm
