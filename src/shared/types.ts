export interface Point {
    x: number
    y: number
}

export interface Stroke {
    id: string
    type: 'stroke'
    color: string
    width: number
    erase: boolean
    points: Point[]
}

export interface BoardImage {
    id: string
    type: 'image'
    file: string
    x: number
    y: number
    width: number
    height: number
}

export type BoardItem = Stroke | BoardImage

export interface Board {
    id: string
    items: BoardItem[]
}

export interface BoardPatch {
    upsert: BoardItem[]
    remove: string[]
}

export interface ManifestUpdate {
    boardOrder: string[]
    imageOrder: string[]
    lastBoardId?: string
}

export interface LessonLink {
    id: string
    title: string
    url: string
}

export interface Workspace {
    boards: Board[]
    images: string[]
    links: LessonLink[]
    lastBoardId: string
}

export interface StudentDetails {
    first_name: string
    middle_name: string
    last_name: string
    parent_first_name: string
    parent_middle_name: string
    parent_last_name: string
    email: string | null
    is_parent_email: number
    is_active: number
}

export interface Student extends StudentDetails {
    student_id: number
    name: string
}

export interface Lesson {
    lesson_id: number
    topic_id: number | null
    title: string
    date: string | null
    storage_location: number
    taught: number
    topic_name: string | null
    students: Student[]
}

export type ExportKind = 'folder' | 'zip'

export interface EmailInfo {
    attachmentName: string
    size: number
    tooLarge: boolean
}

export interface EmailRequest {
    lessonId: number
    recipients: string[]
    subject: string
    message: string
}

export interface RemoteSession {
    urls: string[]
    qr: string
    fingerprint: string
}

export interface WebImage {
    title: string
    url: string
}

export interface MirrorState {
    title: string
    teaching: boolean
    recording: boolean
    theme: string
    student: RemoteSession | null
}

export type MirrorCommand = 'close' | 'connect' | 'disconnect' | 'stopEditing'

export type RemoteAction =
    | { type: 'stroke'; boardId: string; stroke: Stroke }
    | { type: 'image'; file: string }
    | { type: 'undo'; boardId: string }

export const BOARD_WIDTH = 1600
export const BOARD_HEIGHT = 900
