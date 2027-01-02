import { newId } from './newId'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { applyPatch } from '../../../shared/patch'
import type { Board, BoardItem, BoardPatch, LessonLink, Workspace } from '../../../shared/types'
import { useHistory } from './useHistory'

export type Start = 'first' | 'last' | 'keep' | 'follow'

export function move<T>(list: T[], from: number, to: number): T[] {
    if (from === to || to < 0 || to >= list.length) return list

    const next = [...list]
    next.splice(to, 0, ...next.splice(from, 1))
    return next
}

export interface WorkspaceState {
    data: Workspace | null
    board: Board | null
    current: RefObject<string>
    error: string
    flush: () => Promise<unknown>
    select: (id: string) => void
    changeItems: (boardId: string, change: (items: BoardItem[]) => BoardItem[]) => void
    travel: (boardId: string, direction: 'undo' | 'redo') => void
    addBoard: () => void
    removeBoard: (id: string) => void
    moveBoard: (from: number, to: number) => void
    setImages: (change: (images: string[]) => string[]) => void
    removeImage: (name: string) => void
    setLinks: (links: LessonLink[]) => void
}

export function useWorkspace(lessonId: number, start: Start): WorkspaceState {
    const [data, setData] = useState<Workspace | null>(null)
    const [currentId, setCurrentId] = useState('')
    const [error, setError] = useState('')
    const latest = useRef<Workspace | null>(null)
    const current = useRef('')
    const queue = useRef<Promise<unknown>>(Promise.resolve())
    const revision = useRef(0)
    const refreshing = useRef(false)
    const stale = useRef(false)
    const history = useHistory()
    const teaching = start === 'first' || start === 'last'

    const persist = useCallback((task: () => Promise<unknown>) => {
        revision.current += 1
        queue.current = queue.current
            .then(task)
            .catch(() => setError('Could not save your latest change.'))
    }, [])

    const apply = useCallback((next: Workspace) => {
        latest.current = next
        setData(next)
    }, [])

    const saveManifest = useCallback(() => {
        const value = latest.current

        if (!value) return

        const manifest = {
            boardOrder: value.boards.map((board) => board.id),
            imageOrder: value.images,
            lastBoardId: teaching ? value.lastBoardId : undefined
        }
        persist(() => window.api.workspace.saveManifest(lessonId, manifest))
    }, [lessonId, teaching, persist])

    const select = useCallback(
        (id: string) => {
            current.current = id
            setCurrentId(id)

            if (teaching && latest.current) {
                apply({ ...latest.current, lastBoardId: id })
                saveManifest()
            }
        },
        [teaching, apply, saveManifest]
    )

    useEffect(() => {
        let cancelled = false

        window.api.workspace.load(lessonId).then(
            (loaded) => {
                if (cancelled) return
                apply(loaded)
                const resume = start === 'last' || start === 'follow'
                select(resume ? loaded.lastBoardId : loaded.boards[0].id)
            },
            () => setError('Could not open the lesson files.')
        )

        return () => {
            cancelled = true
        }
    }, [lessonId, start, apply, select])

    const refresh = useCallback(async (): Promise<void> => {
        stale.current = true

        if (refreshing.current) return

        refreshing.current = true

        try {
            while (stale.current) {
                stale.current = false
                await queue.current
                const seen = revision.current
                const loaded = await window.api.workspace.load(lessonId)

                if (seen !== revision.current) {
                    stale.current = true
                    continue
                }

                if (!loaded.boards.some((board) => board.id === current.current)) {
                    current.current = loaded.boards[0].id
                    setCurrentId(current.current)
                }

                apply({ ...loaded, lastBoardId: current.current })
            }
        } catch {
            setError('Could not load changes from the other device.')
        } finally {
            refreshing.current = false
        }
    }, [lessonId, apply])

    useEffect(
        () =>
            window.api.workspace.onChanged((changed) => {
                if (changed === lessonId) void refresh()
            }),
        [lessonId, refresh]
    )

    const itemsOf = (boardId: string): BoardItem[] =>
        latest.current?.boards.find((board) => board.id === boardId)?.items ?? []

    const writePatch = (boardId: string, patch: BoardPatch): void => {
        const value = latest.current

        if (!value || !value.boards.some((board) => board.id === boardId)) return

        const board = { id: boardId, items: applyPatch(itemsOf(boardId), patch) }
        apply({
            ...value,
            boards: value.boards.map((entry) => (entry.id === boardId ? board : entry))
        })
        persist(() => window.api.workspace.patchBoard(lessonId, boardId, patch))
    }

    const changeItems = (boardId: string, change: (items: BoardItem[]) => BoardItem[]): void => {
        const before = itemsOf(boardId)
        writePatch(boardId, history.record(boardId, before, change(before)))
    }

    const travel = (boardId: string, direction: 'undo' | 'redo'): void => {
        const patch = history.step(boardId, direction)

        if (patch) writePatch(boardId, patch)
    }

    const addBoard = (): void => {
        const value = latest.current

        if (!value) return

        const board: Board = { id: newId(), items: [] }
        const index = value.boards.findIndex((entry) => entry.id === current.current)
        const boards = [...value.boards]
        boards.splice(index + 1, 0, board)
        apply({ ...value, boards })
        persist(() => window.api.workspace.createBoard(lessonId, board))
        select(board.id)
        saveManifest()
    }

    const removeBoard = (id: string): void => {
        const value = latest.current

        if (!value || value.boards.length === 1) return

        const index = value.boards.findIndex((board) => board.id === id)
        const boards = value.boards.filter((board) => board.id !== id)
        const fallback = boards[Math.min(index, boards.length - 1)].id
        const lastBoardId = value.lastBoardId === id ? fallback : value.lastBoardId
        apply({ ...value, boards, lastBoardId })
        if (current.current === id) select(fallback)
        saveManifest()
        persist(() => window.api.workspace.deleteBoard(lessonId, id))
    }

    const moveBoard = (from: number, to: number): void => {
        if (!latest.current) return
        apply({ ...latest.current, boards: move(latest.current.boards, from, to) })
        saveManifest()
    }

    const setImages = (change: (images: string[]) => string[]): void => {
        if (!latest.current) return
        apply({ ...latest.current, images: change(latest.current.images) })
        saveManifest()
    }

    const removeImage = (name: string): void => {
        for (const board of latest.current?.boards ?? []) {
            const remove = board.items
                .filter((item) => item.type === 'image' && item.file === name)
                .map((item) => item.id)

            if (remove.length) writePatch(board.id, { upsert: [], remove })
        }

        history.clear()
        setImages((images) => images.filter((image) => image !== name))
        persist(() => window.api.images.remove(lessonId, name))
    }

    const setLinks = (links: LessonLink[]): void => {
        if (!latest.current) return
        apply({ ...latest.current, links })
        persist(() => window.api.workspace.saveLinks(lessonId, links))
    }

    return {
        data,
        board: data?.boards.find((board) => board.id === currentId) ?? null,
        current,
        error,
        flush: () => queue.current,
        select,
        changeItems,
        travel,
        addBoard,
        removeBoard,
        moveBoard,
        setImages,
        removeImage,
        setLinks
    }
}
