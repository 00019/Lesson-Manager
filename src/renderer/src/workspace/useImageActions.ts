import { useEffect, useRef, useState } from 'react'

export interface ImageActions {
    error: string
    pickFiles: () => void
    addUrl: (address: string) => Promise<boolean>
}

export function useImageActions(
    lessonId: number,
    onAdded: (names: string[]) => void
): ImageActions {
    const [error, setError] = useState('')
    const handler = useRef(onAdded)

    useEffect(() => {
        handler.current = onAdded
    })

    useEffect(
        () =>
            window.api.images.onAdded((id, file) => {
                if (id === lessonId) handler.current([file])
            }),
        [lessonId]
    )

    useEffect(() => {
        const paste = async (event: ClipboardEvent): Promise<void> => {
            const files = [...(event.clipboardData?.files ?? [])].filter((file) =>
                file.type.startsWith('image/')
            )

            if (!files.length) return

            event.preventDefault()

            try {
                for (const file of files) {
                    const data = await file.arrayBuffer()
                    handler.current([await window.api.images.addData(lessonId, data, file.type)])
                }
                setError('')
            } catch {
                setError('Could not paste that image.')
            }
        }

        window.addEventListener('paste', paste)
        return () => window.removeEventListener('paste', paste)
    }, [lessonId])

    return {
        error,
        pickFiles: () => void window.api.images.pick(lessonId).then(handler.current),
        addUrl: async (address) => {
            try {
                handler.current([await window.api.images.addUrl(lessonId, address)])
                setError('')
                return true
            } catch {
                setError('Could not add that image. Try another one.')
                return false
            }
        }
    }
}
