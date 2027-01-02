import type { ReactNode } from 'react'

interface Props {
    title: string
    onClose: () => void
    children: ReactNode
}

function Modal({ title, onClose, children }: Props): React.JSX.Element {
    return (
        <div className="modal-backdrop" onKeyDown={(event) => event.key === 'Escape' && onClose()}>
            <div
                className="confirmation-modal dialog"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                tabIndex={-1}
                ref={(element) => {
                    if (element && !element.contains(document.activeElement)) element.focus()
                }}
            >
                <h2>{title}</h2>
                {children}
            </div>
        </div>
    )
}

export default Modal
