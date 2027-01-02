import type { MirrorState } from '../../../shared/types'
import EditDeviceButton from './EditDeviceButton'

interface Props {
    lessonId: number
    session: MirrorState
    closing: boolean
    onClose: () => void
    onConnect: () => void
}

function WorkspaceHeader(props: Props): React.JSX.Element {
    const { lessonId, session, closing, onClose, onConnect } = props

    return (
        <header className="workspace-header">
            <button type="button" className="secondary-button" disabled={closing} onClick={onClose}>
                {session.teaching ? 'End lesson' : 'Done editing'}
            </button>
            <h1>{session.title}</h1>
            {session.recording && <span className="recording-badge">Recording</span>}
            <EditDeviceButton lessonId={lessonId} />
            {session.teaching && (
                <button type="button" className="secondary-button" onClick={onConnect}>
                    {session.student ? 'Device link' : 'Connect a device'}
                </button>
            )}
        </header>
    )
}

export default WorkspaceHeader
