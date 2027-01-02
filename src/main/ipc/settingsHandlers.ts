import { app, dialog, safeStorage, ipcMain } from 'electron'
import { createFullBackup } from '../archive/backupService'
import { getDatabase } from '../database/database'
import {
    connectGoogle,
    testGoogleConnection,
    disconnectGoogle,
    saveGoogleCredentials,
    type GoogleService
} from '../services/google'

const defaults = {
    theme: 'system',
    confirmDelete: 'true',
    confirmArchive: 'true',
    launchAtStartup: 'false',
    yourName: ''
}

const allowedSettings = Object.keys(defaults)

function readSettings(): Record<string, string> {
    const rows = getDatabase()
        .prepare('SELECT setting_key, setting_value FROM APP_SETTING')
        .all() as { setting_key: string; setting_value: string }[]

    const values: Record<string, string> = { ...defaults }

    for (const row of rows) {
        if (allowedSettings.includes(row.setting_key)) {
            values[row.setting_key] = row.setting_value
        }
    }

    return values
}

export function registerSettingsHandlers(): void {
    getDatabase()
        .prepare('DELETE FROM APP_SETTING WHERE setting_key IN (?, ?)')
        .run('defaultLessonFolder', 'lessonFolderNaming')

    ipcMain.handle('google:saveCredentials', (_, clientId: string, clientSecret: string) => {
        return saveGoogleCredentials(clientId, clientSecret)
    })

    ipcMain.handle('settings:get', () => {
        const db = getDatabase()

        const clientId = db
            .prepare(
                `
      SELECT 1 FROM APP_SETTING
      WHERE setting_key = 'googleClientId' AND setting_value != ''
    `
            )
            .get()

        const driveEmail = db
            .prepare(
                `
      SELECT setting_value FROM APP_SETTING
      WHERE setting_key = 'google_drive_email'
    `
            )
            .get() as { setting_value: string } | undefined

        const gmailEmail = db
            .prepare(
                `
      SELECT setting_value FROM APP_SETTING
      WHERE setting_key = 'google_gmail_email'
    `
            )
            .get() as { setting_value: string } | undefined

        const driveConnected = db
            .prepare(
                `
      SELECT 1 FROM APP_SECRET WHERE secret_key = 'google_drive'
    `
            )
            .get()

        const gmailConnected = db
            .prepare(
                `
      SELECT 1 FROM APP_SECRET WHERE secret_key = 'google_gmail'
    `
            )
            .get()

        const clientSecretConfigured = db
            .prepare(
                `
      SELECT 1 FROM APP_SECRET WHERE secret_key = 'google_client_secret'
    `
            )
            .get()

        return {
            preferences: readSettings(),
            googleClientIdConfigured: Boolean(clientId),
            googleClientSecretConfigured: Boolean(clientSecretConfigured),
            drive: {
                connected: Boolean(driveConnected),
                email: driveEmail?.setting_value ?? ''
            },
            gmail: {
                connected: Boolean(gmailConnected),
                email: gmailEmail?.setting_value ?? ''
            },
            secureStorageAvailable: safeStorage.isEncryptionAvailable()
        }
    })

    ipcMain.handle('settings:save', (_, incoming: Record<string, string>) => {
        const db = getDatabase()

        const save = db.transaction(() => {
            for (const key of allowedSettings) {
                if (typeof incoming[key] !== 'string') continue

                db.prepare(
                    `
            INSERT INTO APP_SETTING (setting_key, setting_value)
            VALUES (?, ?)
            ON CONFLICT(setting_key)
            DO UPDATE SET setting_value = excluded.setting_value
          `
                ).run(key, incoming[key])
            }
        })

        save()

        app.setLoginItemSettings({
            openAtLogin: incoming.launchAtStartup === 'true'
        })

        return readSettings()
    })

    ipcMain.handle('settings:exportDatabase', async () => {
        const result = await dialog.showSaveDialog({
            title: 'Export tutoring database',
            defaultPath: 'tutoring-backup.sqlite',
            filters: [{ name: 'SQLite database', extensions: ['sqlite', 'db'] }]
        })

        if (result.canceled || !result.filePath) return false

        await getDatabase().backup(result.filePath)
        return true
    })

    ipcMain.handle('settings:exportBackup', async () => {
        const result = await dialog.showOpenDialog({
            title: 'Choose where to save the full backup',
            buttonLabel: 'Save backup here',
            properties: ['openDirectory', 'createDirectory']
        })

        if (result.canceled || !result.filePaths[0]) return false

        await createFullBackup(result.filePaths[0])
        return true
    })

    ipcMain.handle('google:connect', async (_, service: GoogleService) => {
        if (service !== 'drive' && service !== 'gmail') {
            throw new Error('Invalid Google service.')
        }

        return connectGoogle(service)
    })

    ipcMain.handle('google:test', async (_, service: GoogleService) => {
        if (service !== 'drive' && service !== 'gmail') {
            throw new Error('Invalid Google service.')
        }

        return testGoogleConnection(service)
    })

    ipcMain.handle('google:disconnect', async (_, service: GoogleService) => {
        if (service !== 'drive' && service !== 'gmail') {
            throw new Error('Invalid Google service.')
        }

        await disconnectGoogle(service)
        return true
    })
}
