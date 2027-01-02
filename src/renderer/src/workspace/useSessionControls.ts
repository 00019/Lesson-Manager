import { useEffect, useRef, useState } from 'react'
import type { MirrorCommand, MirrorState } from '../../../shared/types'

export function useSessionControls(
    remoteDevice: boolean,
    local: Omit<MirrorState, 'theme'>,
    onCommand: (command: MirrorCommand) => void
): MirrorState {
    const { title, teaching, recording, student } = local
    const [mirrored, setMirrored] = useState<MirrorState | null>(null)
    const handler = useRef(onCommand)
    const theme = document.documentElement.dataset.theme ?? ''

    useEffect(() => {
        handler.current = onCommand
    })

    useEffect(() => {
        if (remoteDevice) {
            return window.api.editor.onState((state) => {
                document.documentElement.dataset.theme = state.theme
                setMirrored(state)
            })
        }

        return window.api.editor.onCommand((command) => handler.current(command))
    }, [remoteDevice])

    useEffect(() => {
        if (!remoteDevice) {
            void window.api.editor.publish({ title, teaching, recording, theme, student })
        }
    }, [remoteDevice, title, teaching, recording, theme, student])

    return remoteDevice && mirrored ? mirrored : { ...local, theme }
}
