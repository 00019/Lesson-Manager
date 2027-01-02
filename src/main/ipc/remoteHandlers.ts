import { BrowserWindow, ipcMain } from 'electron'
import type { Board, MirrorCommand, MirrorState } from '../../shared/types'
import { changes } from '../lessonFiles/operations'
import { commands, publishState, startEditor, stopEditor } from '../remote/editor/server'
import { publishBoard, startRemote, stopRemote } from '../remote/server'

export function registerRemoteHandlers(): void {
    ipcMain.handle('editor:start', (_, lessonId: number) => startEditor(lessonId))
    ipcMain.handle('editor:stop', () => stopEditor())
    ipcMain.handle('editor:publish', (_, state: MirrorState) => publishState(state))

    ipcMain.handle('editor:command', (event, command: MirrorCommand) => {
        event.sender.send('editor:command', command)
    })

    commands.on('command', (command) => {
        for (const window of BrowserWindow.getAllWindows()) {
            window.webContents.send('editor:command', command)
        }
    })

    changes.on('changed', (lessonId, origin) => {
        if (origin === 'desktop') return

        for (const window of BrowserWindow.getAllWindows()) {
            window.webContents.send('workspace:changed', lessonId)
        }
    })

    ipcMain.handle('remote:start', (event, lessonId: number) =>
        startRemote(lessonId, (action) => {
            if (!event.sender.isDestroyed()) event.sender.send('remote:action', action)
        })
    )
    ipcMain.handle('remote:publish', (_, board: Board) => publishBoard(board))
    ipcMain.handle('remote:stop', () => stopRemote())
}
