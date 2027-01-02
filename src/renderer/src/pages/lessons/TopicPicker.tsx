import { useState } from 'react'
import FilterDropdown from './FilterDropdown'
import { topicLineage, topicPath, type Topic } from './topicLabel'

interface Props {
    id: string
    topics: Topic[]
    value: string
    onChange: (value: string) => void
}

function TopicPicker({ id, topics, value, onChange }: Props): React.JSX.Element {
    const selected = value ? Number(value) : null
    const [toggled, setToggled] = useState<Record<number, boolean>>({})
    const ancestors = topicLineage(topics, selected)
        .slice(0, -1)
        .map((topic) => topic.topic_id)

    const renderTopics = (
        parentId: number | null,
        depth: number,
        choose: (value: string) => void
    ): React.JSX.Element[] =>
        topics
            .filter((topic) => topic.parent_id === parentId)
            .map((topic) => {
                const hasChildren = topics.some((item) => item.parent_id === topic.topic_id)
                const open = toggled[topic.topic_id] ?? ancestors.includes(topic.topic_id)

                return (
                    <div key={topic.topic_id}>
                        <div className="filter-row" style={{ paddingLeft: depth * 20 }}>
                            {hasChildren ? (
                                <button
                                    type="button"
                                    className="filter-toggle"
                                    aria-label={`${open ? 'Collapse' : 'Expand'} ${topic.name}`}
                                    onClick={() =>
                                        setToggled((previous) => ({
                                            ...previous,
                                            [topic.topic_id]: !open
                                        }))
                                    }
                                >
                                    {open ? '▼' : '▶'}
                                </button>
                            ) : (
                                <span className="filter-toggle" />
                            )}
                            <button
                                type="button"
                                className="picker-option"
                                aria-pressed={selected === topic.topic_id}
                                onClick={() => choose(String(topic.topic_id))}
                            >
                                {topic.name}
                            </button>
                        </div>
                        {open && renderTopics(topic.topic_id, depth + 1, choose)}
                    </div>
                )
            })

    return (
        <FilterDropdown id={id} label={topicPath(topics, selected) || 'No topic assigned'}>
            {(close) => {
                const choose = (next: string): void => {
                    onChange(next)
                    close()
                }

                return (
                    <>
                        <div className="filter-row">
                            <span className="filter-toggle" />
                            <button
                                type="button"
                                className="picker-option"
                                aria-pressed={selected === null}
                                onClick={() => choose('')}
                            >
                                No topic assigned
                            </button>
                        </div>
                        {renderTopics(null, 0, choose)}
                    </>
                )
            }}
        </FilterDropdown>
    )
}

export default TopicPicker
