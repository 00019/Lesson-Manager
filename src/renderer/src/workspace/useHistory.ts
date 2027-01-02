import { useState } from 'react'
import { diffItems } from '../../../shared/patch'
import type { BoardItem, BoardPatch } from '../../../shared/types'

interface Entry {
    undo: BoardPatch
    redo: BoardPatch
}

export interface History {
    record: (boardId: string, before: BoardItem[], after: BoardItem[]) => BoardPatch
    step: (boardId: string, direction: 'undo' | 'redo') => BoardPatch | null
    clear: () => void
}

export function useHistory(): History {
    const [history] = useState((): History => {
        const stacks = {
            undo: new Map<string, Entry[]>(),
            redo: new Map<string, Entry[]>()
        }
        const push = (map: Map<string, Entry[]>, boardId: string, entry: Entry): void => {
            map.set(boardId, [...(map.get(boardId) ?? []), entry])
        }

        return {
            record: (boardId, before, after) => {
                const redo = diffItems(before, after)
                push(stacks.undo, boardId, { redo, undo: diffItems(after, before) })
                stacks.redo.delete(boardId)
                return redo
            },
            step: (boardId, direction) => {
                const entry = stacks[direction].get(boardId)?.pop()

                if (!entry) return null

                push(stacks[direction === 'undo' ? 'redo' : 'undo'], boardId, entry)
                return entry[direction]
            },
            clear: () => {
                stacks.undo.clear()
                stacks.redo.clear()
            }
        }
    })

    return history
}
