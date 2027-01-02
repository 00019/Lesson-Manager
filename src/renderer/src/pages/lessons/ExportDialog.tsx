import Modal from '../../components/Modal'
import type { ExportKind } from '../../../../shared/types'

interface Props {
    count: number
    onChoose: (kind: ExportKind) => void
    onClose: () => void
}

function ExportDialog({ count, onChoose, onClose }: Props): React.JSX.Element {
    return (
        <Modal title={`Export ${count} ${count === 1 ? 'lesson' : 'lessons'}`} onClose={onClose}>
            <p>Choose a format, then a destination.</p>
            <div className="dialog-actions">
                <button type="button" className="cancel-button" onClick={onClose}>
                    Cancel
                </button>
                <button
                    type="button"
                    className="secondary-button"
                    onClick={() => onChoose('folder')}
                >
                    {count === 1 ? 'Folder' : 'Folders'}
                </button>
                <button type="button" className="secondary-button" onClick={() => onChoose('zip')}>
                    {count === 1 ? 'Zip file' : 'Zip files'}
                </button>
            </div>
        </Modal>
    )
}

export default ExportDialog
