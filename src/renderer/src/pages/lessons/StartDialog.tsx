import { useState } from 'react'
import Modal from '../../components/Modal'
import type { Lesson } from '../../../../shared/types'

interface Props {
    lesson: Lesson
    onReady: (audio: MediaStream[]) => void
    onCancel: () => void
}

function StartDialog({ lesson, onReady, onCancel }: Props): React.JSX.Element {
    const systemSupported = window.electron.process.platform !== 'linux'
    const [system, setSystem] = useState(systemSupported)
    const [microphone, setMicrophone] = useState(true)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const begin = async (): Promise<void> => {
        setBusy(true)
        setError('')
        const streams: MediaStream[] = []

        try {
            const allowed = await window.api.recording.prepare(system, microphone)

            if (system) {
                const display = await navigator.mediaDevices.getDisplayMedia({
                    video: true,
                    audio: true
                })
                display.getVideoTracks().forEach((track) => track.stop())
                streams.push(display)

                if (display.getAudioTracks()[0]?.readyState !== 'live') {
                    throw new Error('system')
                }
            }

            if (microphone) {
                if (!allowed) throw new Error('microphone')
                streams.push(await navigator.mediaDevices.getUserMedia({ audio: true }))
            }

            onReady(streams)
        } catch {
            streams.forEach((stream) => stream.getTracks().forEach((track) => track.stop()))
            setError(
                'Could not capture the selected audio. Check your computer’s privacy permissions, or clear the checkbox that fails.'
            )
            setBusy(false)
        }
    }

    return (
        <Modal title={`Record “${lesson.title}”`} onClose={onCancel}>
            <p>The whiteboard is recorded while you teach. Choose the sound to include.</p>
            <label className="settings-toggle">
                <input
                    type="checkbox"
                    checked={system}
                    disabled={!systemSupported}
                    onChange={(event) => setSystem(event.target.checked)}
                />
                System audio{systemSupported ? '' : ' (not available on Linux)'}
            </label>
            <label className="settings-toggle">
                <input
                    type="checkbox"
                    checked={microphone}
                    onChange={(event) => setMicrophone(event.target.checked)}
                />
                Microphone
            </label>
            {error && <p className="error-message">{error}</p>}
            <div className="dialog-actions">
                <button type="button" className="cancel-button" onClick={onCancel}>
                    Cancel
                </button>
                <button
                    type="button"
                    className="primary-button"
                    disabled={busy}
                    onClick={() => void begin()}
                >
                    Start recording
                </button>
            </div>
        </Modal>
    )
}

export default StartDialog
