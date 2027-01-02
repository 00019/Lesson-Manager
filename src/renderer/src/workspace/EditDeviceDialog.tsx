import { useState } from 'react'
import Modal from '../components/Modal'
import CertificateNote from './CertificateNote'
import CopyButton from './CopyButton'
import type { RemoteSession } from '../../../shared/types'

interface Props {
    session: RemoteSession
    onHide: () => void
    onDisconnect: () => void
}

function EditDeviceDialog({ session, onHide, onDisconnect }: Props): React.JSX.Element {
    const [revealed, setRevealed] = useState(false)

    return (
        <Modal title="Edit from other device" onClose={onHide}>
            <p>
                This private link gives full editing of this lesson’s whiteboards, images and links.
                It is hidden so students watching your screen do not see it.
            </p>
            <button
                type="button"
                className="secondary-button"
                onClick={() => setRevealed(!revealed)}
            >
                {revealed ? 'Hide link and QR code' : 'Show link and QR code'}
            </button>
            {revealed && <img className="qr-code" src={session.qr} alt="QR code to edit" />}
            {session.urls.map((url) => (
                <div className="link-row" key={url}>
                    <span className="settings-path">
                        {revealed ? url : `Link for ${new URL(url).hostname}`}
                    </span>
                    <CopyButton text={url} />
                </div>
            ))}
            <CertificateNote fingerprint={session.fingerprint} />
            <div className="dialog-actions">
                <button type="button" className="delete-button" onClick={onDisconnect}>
                    Turn off editing link
                </button>
                <button type="button" className="secondary-button" onClick={onHide}>
                    Done
                </button>
            </div>
        </Modal>
    )
}

export default EditDeviceDialog
