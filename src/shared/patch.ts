import type { BoardItem, BoardPatch } from './types'

export function applyPatch(items: BoardItem[], patch: BoardPatch): BoardItem[] {
    const changes = new Map(patch.upsert.map((item) => [item.id, item]))
    const next = items
        .filter((item) => !patch.remove.includes(item.id))
        .map((item) => changes.get(item.id) ?? item)
    const existing = new Set(next.map((item) => item.id))

    return [...next, ...patch.upsert.filter((item) => !existing.has(item.id))]
}

export function diffItems(before: BoardItem[], after: BoardItem[]): BoardPatch {
    const previous = new Map(before.map((item) => [item.id, item]))
    const kept = new Set(after.map((item) => item.id))

    return {
        upsert: after.filter((item) => previous.get(item.id) !== item),
        remove: before.filter((item) => !kept.has(item.id)).map((item) => item.id)
    }
}
