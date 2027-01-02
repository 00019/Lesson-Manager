import { useEffect, useState } from 'react'
import TopicDeleteDialogs from './TopicDeleteDialogs'
import type { DeleteMode, Topic, TopicDeleteInfo } from './topicTypes'

function Topics(): React.JSX.Element {
    const [topics, setTopics] = useState<Topic[]>([])
    const [name, setName] = useState('')
    const [parentId, setParentId] = useState<number | null>(null)
    const [expanded, setExpanded] = useState<number[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [editingId, setEditingId] = useState<number | null>(null)
    const [editingName, setEditingName] = useState('')

    const [pendingDelete, setPendingDelete] = useState<Topic | null>(null)
    const [deleteMode, setDeleteMode] = useState<DeleteMode | null>(null)
    const [deleteInfo, setDeleteInfo] = useState<TopicDeleteInfo | null>(null)
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)
    const [deleting, setDeleting] = useState(false)

    const loadTopics = async () => {
        try {
            setTopics(await window.api.topics.getAll())
            setError('')
        } catch {
            setError('Could not load topics.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        void loadTopics()
    }, [])

    const addTopic = async (event: React.FormEvent) => {
        event.preventDefault()

        const trimmedName = name.trim()
        if (!trimmedName) return

        try {
            await window.api.topics.add(trimmedName, parentId ?? undefined)

            const selectedParentId = parentId

            if (selectedParentId !== null) {
                setExpanded((previous) =>
                    previous.includes(selectedParentId) ? previous : [...previous, selectedParentId]
                )
            }

            setName('')
            setParentId(null)
            await loadTopics()
        } catch {
            setError('Could not add topic.')
        }
    }

    const startRename = (topic: Topic) => {
        setEditingId(topic.topic_id)
        setEditingName(topic.name)
        setError('')
    }

    const cancelRename = () => {
        setEditingId(null)
        setEditingName('')
    }

    const saveRename = async (event: React.FormEvent) => {
        event.preventDefault()

        const trimmedName = editingName.trim()

        if (!trimmedName || editingId === null) return

        try {
            const updated = await window.api.topics.update(editingId, trimmedName)

            if (!updated) {
                setError('Topic could not be found.')
                return
            }

            cancelRename()
            await loadTopics()
        } catch {
            setError('Could not rename topic.')
        }
    }

    const startDelete = (topic: Topic) => {
        setPendingDelete(topic)
        setDeleteMode(null)
        setDeleteInfo(null)
        setShowDeleteConfirmation(false)
        setError('')

        const children = topics.filter((item) => item.parent_id === topic.topic_id)

        if (children.length > 0) {
            setDeleteMode(null)
        } else {
            void prepareDelete(topic, 'promote')
        }
    }

    const prepareDelete = async (topic: Topic, mode: DeleteMode) => {
        try {
            setPendingDelete(topic)
            setDeleteMode(mode)
            setDeleteInfo(null)
            setShowDeleteConfirmation(false)

            const info = await window.api.topics.getDeleteInfo(topic.topic_id, mode)

            setDeleteInfo(info)
            setShowDeleteConfirmation(true)
        } catch {
            setError('Could not retrieve deletion information.')
            setPendingDelete(null)
            setDeleteMode(null)
        }
    }

    const cancelDelete = () => {
        setPendingDelete(null)
        setDeleteMode(null)
        setDeleteInfo(null)
        setShowDeleteConfirmation(false)
    }

    const confirmDelete = async () => {
        if (!pendingDelete || !deleteMode) return

        setDeleting(true)
        setError('')

        try {
            const deleted = await window.api.topics.delete(pendingDelete.topic_id, deleteMode)

            if (!deleted) {
                setError('Could not delete topic.')
                return
            }

            const deletedIds = deleteInfo?.topics.map((topic) => topic.topic_id) ?? [
                pendingDelete.topic_id
            ]

            setExpanded((previous) => previous.filter((id) => !deletedIds.includes(id)))

            cancelDelete()
            await loadTopics()
        } catch {
            setError('Could not delete topic.')
        } finally {
            setDeleting(false)
        }
    }

    const toggleExpanded = (id: number) => {
        setExpanded((previous) =>
            previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
        )
    }

    const renderTopic = (topic: Topic, depth = 0): React.JSX.Element => {
        const children = topics.filter((item) => item.parent_id === topic.topic_id)

        const isExpanded = expanded.includes(topic.topic_id)
        const isEditing = editingId === topic.topic_id

        return (
            <div key={topic.topic_id}>
                <div className="topic-row" style={{ paddingLeft: depth * 25 }}>
                    <button
                        className="topic-toggle"
                        onClick={() => toggleExpanded(topic.topic_id)}
                        title={isExpanded ? 'Collapse' : 'Expand'}
                        type="button"
                    >
                        {children.length > 0 ? (isExpanded ? '▼' : '▶') : '·'}
                    </button>

                    {isEditing ? (
                        <form className="topic-rename-form" onSubmit={saveRename}>
                            <input
                                className="topic-rename-input"
                                autoFocus
                                value={editingName}
                                onChange={(event) => setEditingName(event.target.value)}
                                aria-label="New topic name"
                                required
                            />
                            <button className="primary-button" type="submit">
                                Save
                            </button>
                            <button className="cancel-button" type="button" onClick={cancelRename}>
                                Cancel
                            </button>
                        </form>
                    ) : (
                        <>
                            <span className="topic-name">{topic.name}</span>

                            <div className="topic-actions">
                                <button
                                    className="secondary-button"
                                    type="button"
                                    onClick={() => {
                                        setParentId(topic.topic_id)
                                        setName('')
                                    }}
                                >
                                    + Subtopic
                                </button>

                                <button
                                    className="secondary-button"
                                    type="button"
                                    onClick={() => startRename(topic)}
                                >
                                    Rename
                                </button>

                                <button
                                    className="delete-button"
                                    type="button"
                                    onClick={() => startDelete(topic)}
                                >
                                    Delete
                                </button>
                            </div>
                        </>
                    )}
                </div>

                {isExpanded && children.map((child) => renderTopic(child, depth + 1))}
            </div>
        )
    }

    const rootTopics = topics.filter((topic) => topic.parent_id === null)

    const hasChildren = pendingDelete
        ? topics.some((topic) => topic.parent_id === pendingDelete.topic_id)
        : false

    return (
        <main className="main-content">
            <header className="page-header">
                <div>
                    <h1>Topics</h1>
                    <p>Organize your lessons into subjects and subtopics.</p>
                </div>

                <span className="student-count">
                    {topics.length} {topics.length === 1 ? 'topic' : 'topics'}
                </span>
            </header>

            <section className="content-grid">
                <div className="student-panel">
                    <div className="panel-header">
                        <h2>Topic hierarchy</h2>
                    </div>

                    {error && <p className="error-message">{error}</p>}

                    {loading ? (
                        <p className="empty-state">Loading topics...</p>
                    ) : rootTopics.length === 0 ? (
                        <p className="empty-state">No topics yet. Create your first topic.</p>
                    ) : (
                        <div className="topic-tree">
                            {rootTopics.map((topic) => renderTopic(topic))}
                        </div>
                    )}
                </div>

                <div className="form-panel">
                    <h2>{parentId === null ? 'Add topic' : 'Add subtopic'}</h2>

                    <p className="form-description">
                        {parentId === null
                            ? 'Create a new top-level topic.'
                            : `Parent: ${
                                  topics.find((topic) => topic.topic_id === parentId)?.name ?? ''
                              }`}
                    </p>

                    <form onSubmit={addTopic}>
                        <label htmlFor="topic-name">Name</label>
                        <input
                            id="topic-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Topic name"
                            required
                        />

                        <button className="primary-button" type="submit">
                            Add topic
                        </button>

                        {parentId !== null && (
                            <button
                                className="cancel-button"
                                type="button"
                                onClick={() => setParentId(null)}
                            >
                                Create top-level topic instead
                            </button>
                        )}
                    </form>
                </div>
            </section>

            <TopicDeleteDialogs
                pendingDelete={pendingDelete}
                hasChildren={hasChildren}
                deleteMode={deleteMode}
                prepareDelete={(topic, mode) => void prepareDelete(topic, mode)}
                cancelDelete={cancelDelete}
                showDeleteConfirmation={showDeleteConfirmation}
                deleteInfo={deleteInfo}
                deleting={deleting}
                confirmDelete={() => void confirmDelete()}
            />
        </main>
    )
}

export default Topics
