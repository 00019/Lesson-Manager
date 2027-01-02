interface SidebarProps {
    currentPage: string
    onNavigate: (page: string) => void
}

function Sidebar({ currentPage, onNavigate }: SidebarProps): React.JSX.Element {
    const pages = ['Students', 'Topics', 'Lessons', 'Settings']

    return (
        <aside className="sidebar">
            <div className="brand">Lesson Manager</div>

            <nav>
                {pages.map((page) => (
                    <button
                        key={page}
                        type="button"
                        className={`nav-item ${currentPage === page ? 'active' : ''}`}
                        onClick={() => onNavigate(page)}
                    >
                        {page}
                    </button>
                ))}
            </nav>

            <div className="sidebar-footer">Tutoring workspace</div>
        </aside>
    )
}

export default Sidebar
