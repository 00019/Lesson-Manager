import { useEffect, useRef, useState } from 'react'

interface Props {
    id?: string
    label: string
    children: React.ReactNode | ((close: () => void) => React.ReactNode)
}

function FilterDropdown({ id, label, children }: Props): React.JSX.Element {
    const [open, setOpen] = useState(false)
    const container = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return

        const closeOutside = (event: MouseEvent): void => {
            if (!container.current?.contains(event.target as Node)) setOpen(false)
        }
        const closeOnEscape = (event: KeyboardEvent): void => {
            if (event.key === 'Escape') setOpen(false)
        }

        document.addEventListener('mousedown', closeOutside)
        document.addEventListener('keydown', closeOnEscape)

        return () => {
            document.removeEventListener('mousedown', closeOutside)
            document.removeEventListener('keydown', closeOnEscape)
        }
    }, [open])

    return (
        <div className="filter-dropdown" ref={container}>
            <button
                id={id}
                type="button"
                className="filter-button"
                aria-expanded={open}
                onClick={() => setOpen((previous) => !previous)}
            >
                <span>{label}</span>
                <span aria-hidden="true">▾</span>
            </button>
            {open && (
                <div className="filter-menu">
                    {typeof children === 'function' ? children(() => setOpen(false)) : children}
                </div>
            )}
        </div>
    )
}

export default FilterDropdown
