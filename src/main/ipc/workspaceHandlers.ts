import { BrowserWindow, dialog, ipcMain, session, systemPreferences } from 'electron'
import type { Board, BoardPatch, LessonLink, ManifestUpdate } from '../../shared/types'
import { imageExtensions, importImageFile, readImageDataUrl } from '../lessonFiles/images'
import { appendRecording, beginRecording, endRecording } from '../lessonFiles/recordings'
import * as operations from '../lessonFiles/operations'
import { searchWebImages } from '../services/webImages'
import { openImageSearch } from '../services/imageSearch'
import { getLessonRecord } from '../archive/archiveService'

function requireLocalLesson(id: number): void {
    if (getLessonRecord(id).storage_location === 2) {
        throw new Error('Unarchive this lesson before opening it.')
    }
}

export function registerWorkspaceHandlers(): void {
    let systemAudioRequested = false

    session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
        if (!systemAudioRequested || !request.frame) {
            callback({})
            return
        }

        systemAudioRequested = false
        callback({ video: request.frame, audio: 'loopback' })
    })

    ipcMain.handle('session:prepare', async (_, systemAudio: boolean, microphone: boolean) => {
        systemAudioRequested = systemAudio

        if (microphone && process.platform === 'darwin') {
            return systemPreferences.askForMediaAccess('microphone')
        }

        return true
    })

    ipcMain.handle('workspace:load', (_, id: number) => {
        requireLocalLesson(id)
        return operations.loadWorkspace(id)
    })

    ipcMain.handle('workspace:createBoard', (_, id: number, board: Board) => {
        requireLocalLesson(id)
        return operations.createBoard(id, 'desktop', board)
    })

    ipcMain.handle('workspace:patchBoard', (_, id: number, boardId: string, patch: BoardPatch) => {
        requireLocalLesson(id)
        return operations.patchBoard(id, 'desktop', boardId, patch)
    })

    ipcMain.handle('workspace:deleteBoard', (_, id: number, boardId: string) => {
        requireLocalLesson(id)
        return operations.deleteBoard(id, 'desktop', boardId)
    })

    ipcMain.handle('workspace:saveManifest', (_, id: number, update: ManifestUpdate) => {
        requireLocalLesson(id)
        return operations.saveManifest(id, 'desktop', update)
    })

    ipcMain.handle('workspace:saveLinks', (_, id: number, links: LessonLink[]) => {
        requireLocalLesson(id)
        return operations.saveLinks(id, 'desktop', links)
    })

    ipcMain.handle('images:pick', async (event, id: number) => {
        requireLocalLesson(id)

        const window = BrowserWindow.fromWebContents(event.sender)!
        const result = await dialog.showOpenDialog(window, {
            title: 'Add images',
            properties: ['openFile', 'multiSelections'],
            filters: [{ name: 'Images', extensions: imageExtensions }]
        })
        const added: string[] = []

        for (const file of result.filePaths) added.push(await importImageFile(id, file))

        if (added.length) operations.changes.emit('changed', id, 'desktop')

        return added
    })

    ipcMain.handle('images:read', (_, id: number, name: string) => readImageDataUrl(id, name))
    ipcMain.handle('images:remove', (_, id: number, name: string) =>
        operations.deleteImage(id, 'desktop', name)
    )

    ipcMain.handle('images:webSearch', (_, query: string) => searchWebImages(query))

    ipcMain.handle('images:addUrl', (_, id: number, address: string) => {
        requireLocalLesson(id)
        return operations.addImageFromUrl(id, 'desktop', address)
    })

    ipcMain.handle('images:addData', (_, id: number, data: ArrayBuffer, type: string) => {
        requireLocalLesson(id)
        return operations.addImageData(id, 'desktop', Buffer.from(data), type)
    })

    ipcMain.handle('images:search', (event, id: number, query: string) => {
        requireLocalLesson(id)

        const window = BrowserWindow.fromWebContents(event.sender)!
        openImageSearch(window, id, query, (file) => {
            event.sender.send('images:added', id, file)
            operations.changes.emit('changed', id, 'desktop')
        })
    })

    ipcMain.handle('recording:begin', (_, id: number, extension: string) => {
        requireLocalLesson(id)
        return beginRecording(id, extension)
    })

    ipcMain.handle('recording:append', (_, recordingId: string, data: ArrayBuffer) =>
        appendRecording(recordingId, data)
    )

    ipcMain.handle('recording:end', (_, recordingId: string) => endRecording(recordingId))
}
