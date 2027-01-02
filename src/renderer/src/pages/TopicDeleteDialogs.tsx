import type { DeleteMode, Topic, TopicDeleteInfo } from './topicTypes'

interface TopicDeleteDialogsProps {
    pendingDelete: Topic | null
    hasChildren: boolean
    deleteMode: DeleteMode | null
    prepareDelete: (topic: Topic, mode: DeleteMode) => void
    cancelDelete: () => void
    showDeleteConfirmation: boolean
    deleteInfo: TopicDeleteInfo | null
    deleting: boolean
    confirmDelete: () => void
}

function TopicDeleteDialogs({
    pendingDelete,
    hasChildren,
    deleteMode,
    prepareDelete,
    cancelDelete,
    showDeleteConfirmation,
    deleteInfo,
    deleting,
    confirmDelete
}: TopicDeleteDialogsProps): React.JSX.Element {
    return (
        <>
            {pendingDelete && hasChildren && !deleteMode && (
                <div style={modalOverlay}>
                    <div style={modalContent}>
                        <h2>Delete "{pendingDelete.name}"?</h2>

                        <p>This topic has subtopics. How would you like to handle them?</p>

                        <button
                            className="delete-button"
                            style={modalButton}
                            type="button"
                            onClick={() => void prepareDelete(pendingDelete, 'all')}
                        >
                            Delete all subtopics
                        </button>

                        <p className="form-description">
                            Delete this topic and all its descendants.
                        </p>

                        <button
                            className="secondary-button"
                            style={modalButton}
                            type="button"
                            onClick={() => void prepareDelete(pendingDelete, 'promote')}
                        >
                            Promote subtopics
                        </button>

                        <p className="form-description">
                            Move its immediate subtopics up one level, preserving their own
                            descendants.
                        </p>

                        <button
                            className="cancel-button"
                            style={modalButton}
                            type="button"
                            onClick={cancelDelete}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {pendingDelete && showDeleteConfirmation && deleteInfo && (
                <div style={modalOverlay}>
                    <div style={modalContent}>
                        <h2>Are you sure?</h2>

                        <p>You are about to delete "{pendingDelete.name}".</p>

                        {deleteMode === 'all' && (
                            <p>
                                This will delete {deleteInfo.topics.length}{' '}
                                {deleteInfo.topics.length === 1 ? 'topic' : 'topics'}, including all
                                its subtopics.
                            </p>
                        )}

                        {deleteMode === 'promote' && hasChildren && (
                            <p>
                                Its immediate subtopics will be moved up one level. Their
                                descendants will remain attached.
                            </p>
                        )}

                        {deleteInfo.lessons.length > 0 ? (
                            <div style={lessonWarning}>
                                <strong>
                                    <span style={{ color: '#b45309' }}>
                                        Warning: {deleteInfo.lessons.length}{' '}
                                        {deleteInfo.lessons.length === 1
                                            ? 'lesson will'
                                            : 'lessons will'}{' '}
                                        become unassigned.
                                    </span>
                                </strong>

                                <p>
                                    The following lessons will have their topic assignment cleared.
                                    They will not be deleted.
                                </p>

                                <ul style={{ paddingLeft: 22 }}>
                                    {deleteInfo.lessons.map((lesson) => (
                                        <li key={lesson.lesson_id}>
                                            <strong>{lesson.title}</strong>
                                            {lesson.date && ` (${lesson.date})`}
                                            <span style={{ color: '#64748b' }}>
                                                {' '}
                                                · {lesson.topic_name}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : (
                            <p>No lessons will become unassigned.</p>
                        )}

                        <div style={modalActions}>
                            <button
                                className="delete-button"
                                type="button"
                                disabled={deleting}
                                onClick={() => void confirmDelete()}
                            >
                                {deleting ? 'Deleting...' : 'Yes, delete topic'}
                            </button>

                            <button
                                className="cancel-button"
                                type="button"
                                disabled={deleting}
                                onClick={cancelDelete}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}

const modalOverlay: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    zIndex: 1000
}

const modalContent: React.CSSProperties = {
    background: '#ffffff',
    borderRadius: 12,
    padding: 24,
    width: '100%',
    maxWidth: 520,
    maxHeight: '85vh',
    overflowY: 'auto',
    boxShadow: '0 15px 40px rgba(0, 0, 0, 0.2)'
}

const modalButton: React.CSSProperties = {
    width: '100%',
    marginTop: 8
}

const lessonWarning: React.CSSProperties = {
    background: '#fff7ed',
    border: '1px solid #fed7aa',
    borderRadius: 8,
    padding: 14,
    marginTop: 16,
    marginBottom: 16,
    maxHeight: 220,
    overflowY: 'auto'
}

const modalActions: React.CSSProperties = {
    display: 'flex',
    gap: 10,
    marginTop: 20
}

export default TopicDeleteDialogs
