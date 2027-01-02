import { Fragment, useEffect, useState } from 'react'
import type { Student, StudentDetails } from '../../../shared/types'
import { parentName } from '../../../shared/names'
import StudentEmailDialog from './StudentEmailDialog'

const views = [
    ['active', 'Active'],
    ['inactive', 'Inactive'],
    ['all', 'All']
] as const

const emptyForm: StudentDetails = {
    first_name: '',
    middle_name: '',
    last_name: '',
    parent_first_name: '',
    parent_middle_name: '',
    parent_last_name: '',
    email: '',
    is_parent_email: 0,
    is_active: 1
}

const studentFields = [
    ['first_name', 'First name', true],
    ['middle_name', 'Middle name (optional)', false],
    ['last_name', 'Last name', true]
] as const

const parentFields = [
    ['parent_first_name', 'Parent first name', true],
    ['parent_middle_name', 'Parent middle name (optional)', false],
    ['parent_last_name', 'Parent last name', true]
] as const

function Students(): React.JSX.Element {
    const [students, setStudents] = useState<Student[]>([])
    const [form, setForm] = useState(emptyForm)
    const [showParent, setShowParent] = useState(false)
    const [emailing, setEmailing] = useState<Student | null>(null)
    const [search, setSearch] = useState('')
    const [view, setView] = useState<(typeof views)[number][0]>('active')
    const [editingId, setEditingId] = useState<number | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const loadStudents = async () => {
        try {
            setStudents(await window.api.students.getAll())
            setError('')
        } catch {
            setError('Could not load students.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        void loadStudents()
    }, [])

    const setField = (
        field: Exclude<keyof StudentDetails, 'is_parent_email' | 'is_active'>,
        value: string
    ): void => {
        setForm((previous) => ({ ...previous, [field]: value }))
    }

    const resetForm = (): void => {
        setForm(emptyForm)
        setShowParent(false)
        setEditingId(null)
    }

    const saveStudent = async (event: React.FormEvent) => {
        event.preventDefault()

        if (!form.first_name.trim() || !form.last_name.trim()) return

        const details = showParent
            ? form
            : { ...form, parent_first_name: '', parent_middle_name: '', parent_last_name: '' }

        try {
            if (editingId !== null) {
                await window.api.students.update(editingId, details)
            } else {
                await window.api.students.add(details)
            }

            resetForm()
            await loadStudents()
        } catch {
            setError('Could not save student.')
        }
    }

    const editStudent = (student: Student): void => {
        setEditingId(student.student_id)
        setForm({ ...student, email: student.email ?? '' })
        setShowParent(Boolean(parentName(student)))
    }

    const renderFields = (
        fields: readonly (readonly [
            Exclude<keyof StudentDetails, 'email' | 'is_parent_email' | 'is_active'>,
            string,
            boolean
        ])[]
    ): React.JSX.Element[] =>
        fields.map(([field, label, required]) => (
            <Fragment key={field}>
                <label htmlFor={field}>{label}</label>
                <input
                    id={field}
                    value={form[field]}
                    onChange={(e) => setField(field, e.target.value)}
                    required={required}
                />
            </Fragment>
        ))

    const deleteStudent = async (id: number) => {
        const student = students.find((item) => item.student_id === id)
        if (!student) return

        if (
            !window.confirm(
                `Delete ${student.name}? This removes their lesson assignments. Lessons and lesson files are kept.`
            )
        ) {
            return
        }

        try {
            await window.api.students.delete(id)
            await loadStudents()
        } catch {
            setError('Could not delete student.')
        }
    }

    const filteredStudents = students.filter(
        (student) =>
            (view === 'all' || Boolean(student.is_active) === (view === 'active')) &&
            `${student.name} ${parentName(student)} ${student.email ?? ''}`
                .toLowerCase()
                .includes(search.toLowerCase())
    )

    return (
        <main className="main-content">
            <header className="page-header">
                <div>
                    <h1>Students</h1>
                    <p>Manage your students and their information.</p>
                </div>
                <span className="student-count">
                    {students.length} {students.length === 1 ? 'student' : 'students'}
                </span>
            </header>

            <section className="content-grid">
                <div className="student-panel">
                    <div className="panel-header">
                        <h2>{views.find(([value]) => value === view)![1]} students</h2>
                        <input
                            className="search-input"
                            placeholder="Search students..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <div className="view-bar">
                        <div className="status-switch" role="group" aria-label="Student status">
                            {views.map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-pressed={view === value}
                                    onClick={() => setView(value)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {error && <p className="error-message">{error}</p>}

                    {loading ? (
                        <p className="empty-state">Loading students...</p>
                    ) : filteredStudents.length === 0 ? (
                        <p className="empty-state">
                            {students.length === 0
                                ? 'No students yet. Add your first student.'
                                : 'No students match your filters.'}
                        </p>
                    ) : (
                        <div className="student-list">
                            {filteredStudents.map((student) => (
                                <div className="student-row" key={student.student_id}>
                                    <div className="student-avatar">
                                        {student.name.charAt(0).toUpperCase()}
                                    </div>

                                    <div className="student-info">
                                        <strong>
                                            {student.name}{' '}
                                            {!student.is_active && (
                                                <span className="lesson-student-tag">Inactive</span>
                                            )}
                                        </strong>
                                        <span>
                                            {student.email
                                                ? `${student.email} (${student.is_parent_email ? 'parent' : 'student'})`
                                                : 'No email provided'}
                                        </span>
                                        {parentName(student) && (
                                            <span>Parent: {parentName(student)}</span>
                                        )}
                                    </div>

                                    <div className="student-actions">
                                        <button
                                            className="secondary-button email-button"
                                            aria-label={`Email ${student.name}`}
                                            title={`Email ${student.name}`}
                                            onClick={() => setEmailing(student)}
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
                                        <button
                                            className="secondary-button"
                                            onClick={() => editStudent(student)}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            className="delete-button"
                                            onClick={() => deleteStudent(student.student_id)}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="form-panel">
                    <h2>{editingId !== null ? 'Edit student' : 'Add student'}</h2>
                    <p className="form-description">Enter the student's details.</p>

                    <form onSubmit={saveStudent}>
                        {renderFields(studentFields)}

                        <label className="student-checkbox-row">
                            <input
                                type="checkbox"
                                checked={showParent}
                                onChange={(e) => setShowParent(e.target.checked)}
                            />
                            Add parent name
                        </label>
                        {showParent && renderFields(parentFields)}

                        <label htmlFor="student-email">Email</label>
                        <input
                            id="student-email"
                            type="email"
                            value={form.email ?? ''}
                            onChange={(e) => setField('email', e.target.value)}
                            placeholder="name@example.com"
                        />
                        <label className="student-checkbox-row">
                            <input
                                type="checkbox"
                                checked={Boolean(form.is_parent_email)}
                                onChange={(e) =>
                                    setForm((previous) => ({
                                        ...previous,
                                        is_parent_email: e.target.checked ? 1 : 0
                                    }))
                                }
                            />
                            Parent’s email
                        </label>

                        {editingId !== null && (
                            <label className="student-checkbox-row">
                                <input
                                    type="checkbox"
                                    checked={Boolean(form.is_active)}
                                    onChange={(e) =>
                                        setForm((previous) => ({
                                            ...previous,
                                            is_active: e.target.checked ? 1 : 0
                                        }))
                                    }
                                />
                                Active
                            </label>
                        )}

                        <button className="primary-button" type="submit">
                            {editingId !== null ? 'Save changes' : 'Add student'}
                        </button>

                        {editingId !== null && (
                            <button className="cancel-button" type="button" onClick={resetForm}>
                                Cancel editing
                            </button>
                        )}
                    </form>
                </div>
            </section>

            {emailing && (
                <StudentEmailDialog student={emailing} onClose={() => setEmailing(null)} />
            )}
        </main>
    )
}

export default Students
