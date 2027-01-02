import { useEffect, useMemo, useRef, useState } from 'react'
import type { ExportKind, Lesson, Student } from '../../../shared/types'
import LessonWorkspace from '../workspace/LessonWorkspace'
import CheckFilter, { type FilterKey, type FilterNode } from './lessons/CheckFilter'
import DateFilter from './lessons/DateFilter'
import { errorMessage } from './lessons/errorMessage'
import ExportDialog from './lessons/ExportDialog'
import LessonForm from './lessons/LessonForm'
import LessonRow, { type LessonCommand } from './lessons/LessonRow'
import StartDialog from './lessons/StartDialog'
import { topicPath, type Topic } from './lessons/topicLabel'
import { useRemembered } from './lessons/useRemembered'
import { useSelection } from './lessons/useSelection'
import '../assets/dialogs.css'

type SortOrder = 'newest' | 'oldest' | 'title'

const nothingExcluded = new Set<FilterKey>()

function compareLessons(order: SortOrder): (first: Lesson, second: Lesson) => number {
    return (first, second) => {
        const byTitle = first.title.localeCompare(second.title)

        if (order === 'title') return byTitle
        if (!first.date || !second.date) {
            return Number(!first.date) - Number(!second.date) || byTitle
        }

        const byDate = first.date.localeCompare(second.date)

        return (order === 'oldest' ? byDate : -byDate) || byTitle
    }
}

interface Teaching {
    lesson: Lesson
    start: 'first' | 'last'
    audio: MediaStream[]
}

function topicNodes(topics: Topic[], parentId: number | null): FilterNode[] {
    return topics
        .filter((topic) => topic.parent_id === parentId)
        .map((topic) => ({
            key: topic.topic_id,
            label: topic.name,
            children: topicNodes(topics, topic.topic_id)
        }))
}

function Lessons(): React.JSX.Element {
    const [lessons, setLessons] = useState<Lesson[]>([])
    const [students, setStudents] = useState<Student[]>([])
    const [topics, setTopics] = useState<Topic[]>([])
    const [search, setSearch] = useRemembered('lessons.search', '')
    const [excludedTopics, setExcludedTopics] = useRemembered('lessons.topics', nothingExcluded)
    const [excludedStudents, setExcludedStudents] = useRemembered(
        'lessons.students',
        nothingExcluded
    )
    const [after, setAfter] = useRemembered('lessons.after', '')
    const [before, setBefore] = useRemembered('lessons.before', '')
    const [showArchived, setShowArchived] = useRemembered('lessons.archived', false)
    const [sortOrder, setSortOrder] = useRemembered<SortOrder>('lessons.sort', 'newest')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [working, setWorking] = useState<Record<number, string>>({})
    const [editing, setEditing] = useState<Lesson | null>(null)
    const [opened, setOpened] = useState<Lesson | null>(null)
    const [starting, setStarting] = useState<Lesson | null>(null)
    const [teaching, setTeaching] = useState<Teaching | null>(null)
    const [exporting, setExporting] = useState<number[] | null>(null)
    const locked = useRef(new Set<number>())

    const lock = (ids: number[]): boolean => {
        if (ids.some((id) => locked.current.has(id))) return false

        ids.forEach((id) => locked.current.add(id))
        return true
    }

    const unlock = (ids: number[]): void => ids.forEach((id) => locked.current.delete(id))

    const loadData = async (): Promise<void> => {
        try {
            const [lessonData, studentData, topicData] = await Promise.all([
                window.api.lessons.getAll(),
                window.api.students.getAll(),
                window.api.topics.getAll()
            ])

            setLessons(lessonData)
            setStudents(studentData)
            setTopics(topicData)
        } catch {
            setError('Could not load lesson information.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        void loadData()
    }, [])

    const filtered = useMemo(
        () =>
            lessons
                .filter(
                    (lesson) =>
                        lesson.title.toLowerCase().includes(search.toLowerCase()) &&
                        !excludedTopics.has(lesson.topic_id ?? 'none') &&
                        (lesson.students.length === 0
                            ? !excludedStudents.has('none')
                            : lesson.students.some(
                                  (student) => !excludedStudents.has(student.student_id)
                              )) &&
                        (!after || (!!lesson.date && lesson.date >= after)) &&
                        (!before || (!!lesson.date && lesson.date <= before)) &&
                        (lesson.storage_location === 2) === showArchived
                )
                .sort(compareLessons(sortOrder)),
        [lessons, search, excludedTopics, excludedStudents, after, before, showArchived, sortOrder]
    )

    const selection = useSelection(filtered.map((lesson) => lesson.lesson_id))

    const run = async (
        ids: number[],
        label: string,
        task: () => Promise<unknown>
    ): Promise<void> => {
        const mark = (value: string): void =>
            setWorking((previous) => ({
                ...previous,
                ...Object.fromEntries(ids.map((id) => [id, value]))
            }))

        mark(label)
        setError('')
        setMessage('')

        try {
            await task()
        } catch (failure) {
            setError(errorMessage(failure))
        } finally {
            mark('')
            await loadData()
        }
    }

    const archive = async (lesson: Lesson): Promise<void> => {
        const ids = [lesson.lesson_id]

        if (!lock(ids)) return

        try {
            const settings = await window.api.settings.get()
            const question = `Archive "${lesson.title}" to Google Drive and remove it from this computer?`

            if (settings.preferences.confirmArchive !== 'false' && !window.confirm(question)) return

            await run(ids, 'Archiving...', () => window.api.transfer.archive(lesson.lesson_id))
        } catch (failure) {
            setError(errorMessage(failure))
        } finally {
            unlock(ids)
        }
    }

    const unarchive = async (id: number): Promise<void> => {
        if (!lock([id])) return

        try {
            await run([id], 'Unarchiving...', () => window.api.transfer.unarchive(id))
        } finally {
            unlock([id])
        }
    }

    const remove = async (lesson: Lesson): Promise<void> => {
        const id = lesson.lesson_id

        if (!lock([id])) return

        try {
            const question = `Permanently delete "${lesson.title}" and its files?${
                lesson.storage_location === 2 ? ' Its Drive archive will be trashed.' : ''
            }`

            if (!window.confirm(question)) return

            await run([id], 'Deleting...', () => window.api.lessons.delete(id))
        } finally {
            unlock([id])
        }
    }

    const chooseExport = (ids: number[]): void => {
        if (lock(ids)) setExporting(ids)
    }

    const cancelExport = (): void => {
        unlock(exporting ?? [])
        setExporting(null)
    }

    const command = (lesson: Lesson, name: LessonCommand): void => {
        const id = lesson.lesson_id

        if (name === 'teach') setStarting(lesson)
        if (name === 'open') setOpened(lesson)
        if (name === 'edit') setEditing(lesson)
        if (name === 'archive') void archive(lesson)
        if (name === 'unarchive') void unarchive(id)
        if (name === 'export') {
            chooseExport(selection.selected.includes(id) ? selection.selected : [id])
        }
        if (name === 'delete') void remove(lesson)
    }

    const exportChosen = (kind: ExportKind): void => {
        const ids = exporting!
        setExporting(null)
        void run(ids, 'Exporting...', async () => {
            if (await window.api.transfer.exportLessons(ids, kind)) setMessage('Export finished.')
        }).finally(() => unlock(ids))
    }

    const editedLesson = lessons.find(
        (item) => item.lesson_id === editing?.lesson_id && item.storage_location !== 2
    )

    const beginTeaching = async (lesson: Lesson, audio: MediaStream[]): Promise<void> => {
        const start = lesson.storage_location === 0 ? 'first' : 'last'
        await window.api.lessons.start(lesson.lesson_id)
        setStarting(null)
        setTeaching({ lesson, start, audio })
    }

    const changeStatus = (archived: boolean): void => {
        selection.clear()
        setShowArchived(archived)
    }

    const isFiltered =
        search !== '' ||
        after !== '' ||
        before !== '' ||
        excludedTopics.has('none') ||
        topics.some((topic) => excludedTopics.has(topic.topic_id)) ||
        excludedStudents.has('none') ||
        students.some((student) => excludedStudents.has(student.student_id))

    const resetFilters = (): void => {
        setSearch('')
        setAfter('')
        setBefore('')
        setExcludedTopics(nothingExcluded)
        setExcludedStudents(nothingExcluded)
    }

    const topicFilterNodes: FilterNode[] = [
        { key: 'none', label: 'No topic', children: [] },
        ...topicNodes(topics, null)
    ]
    const studentFilterNodes: FilterNode[] = [
        { key: 'none', label: 'No students', children: [] },
        ...students.map((student) => ({
            key: student.student_id,
            label: student.is_active ? student.name : `${student.name} (inactive)`,
            children: []
        }))
    ]

    const closeWorkspace = (): void => {
        setTeaching(null)
        setEditing(null)
        setOpened(null)
        void loadData()
    }

    if (teaching) {
        return <LessonWorkspace {...teaching} onClose={closeWorkspace} />
    }

    if (opened) {
        return (
            <LessonWorkspace
                lesson={lessons.find((item) => item.lesson_id === opened.lesson_id) ?? opened}
                start="keep"
                audio={null}
                onClose={closeWorkspace}
                details={
                    <LessonForm
                        lesson={opened}
                        students={students}
                        topics={topics}
                        onSaved={loadData}
                    />
                }
            />
        )
    }

    return (
        <main className="main-content">
            <header className="page-header">
                <div>
                    <h1>Lessons</h1>
                    <p>Create lessons and organize them by topic and student.</p>
                </div>
                <span className="student-count">
                    {filtered.length} {filtered.length === 1 ? 'lesson' : 'lessons'}
                </span>
            </header>

            <section className="content-grid">
                <div className="student-panel">
                    <div className="panel-header">
                        <h2>{showArchived ? 'Archived lessons' : 'Active lessons'}</h2>
                        <input
                            className="search-input"
                            placeholder="Search lessons..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    <div className="lesson-filters">
                        <div className="status-switch" role="group" aria-label="Lesson status">
                            <button
                                type="button"
                                aria-pressed={!showArchived}
                                onClick={() => changeStatus(false)}
                            >
                                Active
                            </button>
                            <button
                                type="button"
                                aria-pressed={showArchived}
                                onClick={() => changeStatus(true)}
                            >
                                Archived
                            </button>
                        </div>
                        <CheckFilter
                            title="Topics"
                            nodes={topicFilterNodes}
                            excluded={excludedTopics}
                            onChange={setExcludedTopics}
                        />
                        <CheckFilter
                            title="Students"
                            nodes={studentFilterNodes}
                            excluded={excludedStudents}
                            onChange={setExcludedStudents}
                        />
                        <DateFilter
                            after={after}
                            before={before}
                            onAfter={setAfter}
                            onBefore={setBefore}
                        />
                        <select
                            className="sort-select"
                            aria-label="Sort lessons"
                            value={sortOrder}
                            onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                        >
                            <option value="newest">Sort: Newest</option>
                            <option value="oldest">Sort: Oldest</option>
                            <option value="title">Sort: Title</option>
                        </select>
                        {isFiltered && (
                            <button
                                type="button"
                                className="cancel-button reset-filters"
                                onClick={resetFilters}
                            >
                                Reset filters
                            </button>
                        )}
                    </div>

                    {selection.selected.length > 0 && (
                        <div className="list-actions">
                            <span>{selection.selected.length} selected</span>
                            <button
                                className="secondary-button"
                                type="button"
                                onClick={() => chooseExport(selection.selected)}
                            >
                                Export selected
                            </button>
                            <button
                                className="cancel-button"
                                type="button"
                                onClick={selection.clear}
                            >
                                Clear selection
                            </button>
                        </div>
                    )}

                    {error && <p className="error-message">{error}</p>}
                    {message && <p className="settings-success">{message}</p>}

                    {loading ? (
                        <p className="empty-state">Loading lessons...</p>
                    ) : filtered.length === 0 ? (
                        <p className="empty-state">
                            {lessons.length === 0
                                ? 'No lessons yet. Create your first lesson.'
                                : 'No lessons match your filters.'}
                        </p>
                    ) : (
                        <div className="lesson-list" role="listbox" aria-multiselectable="true">
                            {filtered.map((lesson) => (
                                <LessonRow
                                    key={lesson.lesson_id}
                                    lesson={lesson}
                                    topicPath={topicPath(topics, lesson.topic_id)}
                                    selected={selection.selected.includes(lesson.lesson_id)}
                                    working={working[lesson.lesson_id] ?? ''}
                                    onClick={(event) => selection.click(lesson.lesson_id, event)}
                                    onCommand={(name) => command(lesson, name)}
                                />
                            ))}
                        </div>
                    )}
                </div>

                <LessonForm
                    key={editedLesson?.lesson_id ?? 'new'}
                    lesson={editedLesson}
                    students={students}
                    topics={topics}
                    onSaved={loadData}
                    onClose={() => setEditing(null)}
                />
            </section>

            {starting && (
                <StartDialog
                    lesson={starting}
                    onCancel={() => setStarting(null)}
                    onReady={(audio) => void beginTeaching(starting, audio)}
                />
            )}
            {exporting && (
                <ExportDialog
                    count={exporting.length}
                    onChoose={exportChosen}
                    onClose={cancelExport}
                />
            )}
        </main>
    )
}

export default Lessons
