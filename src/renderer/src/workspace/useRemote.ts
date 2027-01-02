import { useEffect, useRef, useState } from 'react'
import type { Board, RemoteAction, RemoteSession } from '../../../shared/types'

export function useRemote(
    lessonId: number,
    board: Board | null,
    onAction: (action: RemoteAction) => void
): {
    session: RemoteSession | null
    error: string
    connect: () => Promise<boolean>
    disconnect: () => Promise<void>
} {
    const [session, setSession] = useState<RemoteSession | null>(null)
    const [error, setError] = useState('')
    const handler = useRef(onAction)

    useEffect(() => {
        handler.current = onAction
    })

    useEffect(() => window.api.remote.onAction((action) => handler.current(action)), [])
    useEffect(() => () => void window.api.remote.stop(), [])

    useEffect(() => {
        if (session && board) void window.api.remote.publish(board)
    }, [session, board])

    const connect = async (): Promise<boolean> => {
        try {
            setSession(await window.api.remote.start(lessonId))
            setError('')
            return true
        } catch {
            setError('Could not share the whiteboard. Check your network connection.')
            return false
        }
    }

    const disconnect = async (): Promise<void> => {
        await window.api.remote.stop()
        setSession(null)
    }

    return { session, error, connect, disconnect }
}
