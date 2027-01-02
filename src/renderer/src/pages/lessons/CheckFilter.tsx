import { useState } from 'react'
import FilterDropdown from './FilterDropdown'

export type FilterKey = number | 'none'

export interface FilterNode {
    key: FilterKey
    label: string
    children: FilterNode[]
}

interface Props {
    title: string
    nodes: FilterNode[]
    excluded: ReadonlySet<FilterKey>
    onChange: (excluded: Set<FilterKey>) => void
}

function keysOf(node: FilterNode): FilterKey[] {
    return [node.key, ...node.children.flatMap(keysOf)]
}

function CheckFilter({ title, nodes, excluded, onChange }: Props): React.JSX.Element {
    const [expanded, setExpanded] = useState<FilterKey[]>([])
    const allKeys = nodes.flatMap(keysOf)
    const included = allKeys.filter((key) => !excluded.has(key)).length
    const summary =
        included === allKeys.length
            ? 'All'
            : included === 0
              ? 'None'
              : `${included} of ${allKeys.length}`

    const toggleExpanded = (key: FilterKey): void => {
        setExpanded((previous) =>
            previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key]
        )
    }

    const checkbox = (label: string, keys: FilterKey[]): React.JSX.Element => {
        const checked = keys.every((key) => !excluded.has(key))
        const mixed = !checked && keys.some((key) => !excluded.has(key))

        return (
            <label className="student-checkbox-row">
                <input
                    type="checkbox"
                    checked={checked}
                    ref={(input) => {
                        if (input) input.indeterminate = mixed
                    }}
                    onChange={() => {
                        const next = new Set(excluded)
                        keys.forEach((key) => (checked ? next.add(key) : next.delete(key)))
                        onChange(next)
                    }}
                />
                {label}
            </label>
        )
    }

    const renderNode = (node: FilterNode, depth: number): React.JSX.Element => {
        const open = expanded.includes(node.key)

        return (
            <div key={node.key}>
                <div className="filter-row" style={{ paddingLeft: depth * 20 }}>
                    {node.children.length > 0 ? (
                        <button
                            type="button"
                            className="filter-toggle"
                            aria-label={`${open ? 'Collapse' : 'Expand'} ${node.label}`}
                            onClick={() => toggleExpanded(node.key)}
                        >
                            {open ? '▼' : '▶'}
                        </button>
                    ) : (
                        <span className="filter-toggle" />
                    )}
                    {checkbox(node.label, keysOf(node))}
                </div>
                {open && node.children.map((child) => renderNode(child, depth + 1))}
            </div>
        )
    }

    return (
        <FilterDropdown label={`${title}: ${summary}`}>
            <div className="filter-row">
                <span className="filter-toggle" />
                {checkbox('All', allKeys)}
            </div>
            {nodes.map((node) => renderNode(node, 0))}
        </FilterDropdown>
    )
}

export default CheckFilter
