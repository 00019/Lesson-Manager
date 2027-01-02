import Modal from '../components/Modal'
import CertificateNote from './CertificateNote'
import CopyButton from './CopyButton'
import type { RemoteSession } from '../../../shared/types'

interface Props {
    session: RemoteSession
    onHide: () => void
    onDisconnect: () => void
}

function ConnectDialog({ session, onHide, onDisconnect }: Props): React.JSX.Element {
    return (
        <Modal title="Connect another device" onClose={onHide}>
            <p>
                On a device on the same network, scan the code or open a link. Anyone with the link
                can draw on this lesson until you disconnect.
            </p>
            <img className="qr-code" src={session.qr} alt="QR code for the first link" />
            {session.urls.map((url) => (
                <div className="link-row" key={url}>
                    <span className="settings-path">{url}</span>
                    <CopyButton text={url} />
                </div>
            ))}
            <CertificateNote fingerprint={session.fingerprint} />
            <div className="dialog-actions">
                <button type="button" className="delete-button" onClick={onDisconnect}>
                    Disconnect devices
                </button>
                <button type="button" className="secondary-button" onClick={onHide}>
                    Done
                </button>
            </div>
        </Modal>
    )
}

export default ConnectDialog
