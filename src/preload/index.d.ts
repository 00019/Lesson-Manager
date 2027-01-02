import { ElectronAPI } from '@electron-toolkit/preload'
import type { Lesson, Student, StudentDetails } from '../shared/types'
import type { EditorAPI, ImagesAPI, RecordingAPI, RemoteAPI, WorkspaceAPI } from './api/workspace'
import type { TransferAPI } from './api/transfer'

interface StudentAPI {
    getAll: () => Promise<Student[]>
    add: (details: StudentDetails) => Promise<number>
    update: (id: number, details: StudentDetails) => Promise<boolean>
    compose: (id: number) => Promise<void>
    delete: (id: number) => Promise<boolean>
}

interface Topic {
    topic_id: number
    name: string
    parent_id: number | null
    parent_name: string | null
}

interface TopicDeleteInfo {
    topics: { topic_id: number; name: string }[]
    lessons: {
        lesson_id: number
        title: string
        date: string | null
        topic_name: string
    }[]
}

interface TopicAPI {
    getAll: () => Promise<Topic[]>
    add: (name: string, parentId?: number) => Promise<number>
    update: (id: number, name: string) => Promise<boolean>
    getDeleteInfo: (id: number, mode: 'all' | 'promote') => Promise<TopicDeleteInfo>
    delete: (id: number, mode: 'all' | 'promote') => Promise<boolean>
}

interface LessonAPI {
    start: (id: number) => Promise<boolean>
    getAll: () => Promise<Lesson[]>
    add: (
        title: string,
        date: string | undefined,
        topicId: number | undefined,
        studentIds: number[]
    ) => Promise<number>
    update: (
        id: number,
        title: string,
        date: string | undefined,
        topicId: number | undefined,
        studentIds: number[]
    ) => Promise<boolean>
    delete: (id: number) => Promise<boolean>
}

interface SettingsAPI {
    get: () => Promise<{
        preferences: Record<string, string>
        googleClientIdConfigured: boolean
        googleClientSecretConfigured: boolean
        drive: { connected: boolean; email: string }
        gmail: { connected: boolean; email: string }
        storage: {
            userDataPath: string
            databasePath: string
            defaultLessonFolder: string
        }
        secureStorageAvailable: boolean | undefined
    }>
    save: (values: Record<string, string>) => Promise<Record<string, string>>
    chooseLessonFolder: () => Promise<string | null>
    exportDatabase: () => Promise<boolean>
    exportBackup: () => Promise<boolean>
}

interface GoogleAPI {
    saveCredentials: (
        clientId: string,
        clientSecret: string
    ) => Promise<{
        googleClientIdConfigured: boolean
        googleClientSecretConfigured: boolean
    }>

    connect: (service: 'drive' | 'gmail') => Promise<{ email: string }>

    test: (service: 'drive' | 'gmail') => Promise<{ email: string; message: string }>

    disconnect: (service: 'drive' | 'gmail') => Promise<boolean>
}

declare global {
    interface Window {
        electron: ElectronAPI
        api: {
            students: StudentAPI
            topics: TopicAPI
            lessons: LessonAPI
            settings: SettingsAPI
            google: GoogleAPI
            workspace: WorkspaceAPI
            editor: EditorAPI
            images: ImagesAPI
            recording: RecordingAPI
            remote: RemoteAPI
            transfer: TransferAPI
        }
    }
}

export {}
