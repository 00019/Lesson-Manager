import { useState, type MouseEvent } from 'react'

export function useSelection(visible: number[]): {
    selected: number[]
    click: (id: number, event: MouseEvent) => void
    clear: () => void
} {
    const [stored, setStored] = useState<number[]>([])
    const [anchor, setAnchor] = useState<number | null>(null)
    const selected = stored.filter((id) => visible.includes(id))

    const click = (id: number, event: MouseEvent): void => {
        if ((event.target as HTMLElement).closest('button')) return

        const additive = event.ctrlKey || event.metaKey

        if (event.shiftKey && anchor !== null && visible.includes(anchor)) {
            const [from, to] = [visible.indexOf(anchor), visible.indexOf(id)].sort((a, b) => a - b)
            const range = visible.slice(from, to + 1)
            setStored(additive ? [...new Set([...selected, ...range])] : range)
            return
        }

        setAnchor(id)

        if (additive) {
            setStored(
                selected.includes(id) ? selected.filter((entry) => entry !== id) : [...selected, id]
            )
        } else {
            setStored([id])
        }
    }

    return { selected, click, clear: () => setStored([]) }
}
