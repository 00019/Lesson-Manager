export interface Topic {
    topic_id: number
    name: string
    parent_id: number | null
    parent_name: string | null
}

export interface DeleteLesson {
    lesson_id: number
    title: string
    date: string | null
    topic_name: string
}

export interface TopicDeleteInfo {
    topics: { topic_id: number; name: string }[]
    lessons: DeleteLesson[]
}

export type DeleteMode = 'all' | 'promote'
