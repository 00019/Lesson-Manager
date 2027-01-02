import { useState } from 'react'
import type { RemoteSession } from '../../../shared/types'
import EditDeviceDialog from './EditDeviceDialog'

function EditDeviceButton({ lessonId }: { lessonId: number }): React.JSX.Element {
    const [session, setSession] = useState<RemoteSession | null>(null)
    const [open, setOpen] = useState(false)
    const [failed, setFailed] = useState(false)

    const show = async (): Promise<void> => {
        try {
            setSession(await window.api.editor.start(lessonId))
            setOpen(true)
            setFailed(false)
        } catch {
            setFailed(true)
        }
    }

    return (
        <>
            {failed && <span className="recording-badge">Check your network connection</span>}
            <button type="button" className="secondary-button" onClick={() => void show()}>
                Edit from other device
            </button>
            {open && session && (
                <EditDeviceDialog
                    session={session}
                    onHide={() => setOpen(false)}
                    onDisconnect={() => {
                        setOpen(false)
                        setSession(null)
                        void window.api.editor.stop()
                    }}
                />
            )}
        </>
    )
}

export default EditDeviceButton
