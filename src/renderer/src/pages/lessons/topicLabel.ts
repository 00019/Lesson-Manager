export interface Topic {
    topic_id: number
    name: string
    parent_id: number | null
    parent_name: string | null
}

export function topicLineage(topics: Topic[], id: number | null): Topic[] {
    const lineage: Topic[] = []
    let topic = topics.find((item) => item.topic_id === id)

    while (topic && !lineage.includes(topic)) {
        lineage.unshift(topic)
        const parentId: number | null = topic.parent_id
        topic = topics.find((item) => item.topic_id === parentId)
    }

    return lineage
}

export function topicPath(topics: Topic[], id: number | null): string {
    return topicLineage(topics, id)
        .map((topic) => topic.name)
        .join(' / ')
}
