export type Service = 'drive' | 'gmail'

export interface Connection {
    connected: boolean
    email: string
}

export interface SettingsData {
    preferences: Record<string, string>
    googleClientIdConfigured: boolean
    googleClientSecretConfigured: boolean
    drive: Connection
    gmail: Connection
    storage: {
        userDataPath: string
        databasePath: string
        defaultLessonFolder: string
    }
    secureStorageAvailable: boolean | undefined
}
