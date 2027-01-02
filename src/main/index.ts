import { app, shell, BrowserWindow, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { initializeDatabase } from './database/database'
import { registerIpcHandlers } from './ipc/handlers'
import { registerSettingsHandlers } from './ipc/settingsHandlers'
import { hasActiveRecording } from './lessonFiles/recordings'
import { stopRemote } from './remote/server'
import { stopEditor } from './remote/editor/server'

function createWindow(): void {
    const mainWindow = new BrowserWindow({
        width: 900,
        height: 670,
        show: false,
        autoHideMenuBar: true,
        ...(process.platform !== 'darwin' ? { icon } : {}),
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            sandbox: false,
            backgroundThrottling: false
        }
    })

    mainWindow.on('ready-to-show', () => {
        mainWindow.show()
    })

    mainWindow.on('close', (event) => {
        if (!hasActiveRecording()) return

        const choice = dialog.showMessageBoxSync(mainWindow, {
            type: 'warning',
            message: 'A lesson is being recorded.',
            detail: 'Closing now stops the recording. The part already recorded is kept.',
            buttons: ['Keep teaching', 'Close anyway'],
            defaultId: 0,
            cancelId: 0
        })

        if (choice === 0) event.preventDefault()
    })

    mainWindow.on('closed', () => {
        stopRemote()
        stopEditor()
    })

    mainWindow.webContents.setWindowOpenHandler((details) => {
        if (/^(https?|mailto):/i.test(details.url)) shell.openExternal(details.url)
        return { action: 'deny' }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
        mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
        mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
    }
}

app.whenReady().then(() => {
    app.setName('Lesson Manager')

    if (is.dev) app.dock?.setIcon(icon)

    initializeDatabase()
    registerIpcHandlers()
    registerSettingsHandlers()

    electronApp.setAppUserModelId('com.lessonmanager.app')

    app.on('browser-window-created', (_, window) => {
        optimizer.watchWindowShortcuts(window)
    })

    createWindow()

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})
