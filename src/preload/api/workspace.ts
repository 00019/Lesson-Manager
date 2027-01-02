import { ipcRenderer } from 'electron'
import type {
    Board,
    BoardPatch,
    LessonLink,
    ManifestUpdate,
    MirrorCommand,
    MirrorState,
    RemoteAction,
    RemoteSession,
    WebImage,
    Workspace
} from '../../shared/types'

function listen<T extends unknown[]>(channel: string, callback: (...args: T) => void): () => void {
    const listener = (_: unknown, ...args: unknown[]): void => callback(...(args as T))
    ipcRenderer.on(channel, listener)
    return () => {
        ipcRenderer.removeListener(channel, listener)
    }
}

export const workspace = {
    load: (id: number): Promise<Workspace> => ipcRenderer.invoke('workspace:load', id),
    createBoard: (id: number, board: Board): Promise<void> =>
        ipcRenderer.invoke('workspace:createBoard', id, board),
    patchBoard: (id: number, boardId: string, patch: BoardPatch): Promise<void> =>
        ipcRenderer.invoke('workspace:patchBoard', id, boardId, patch),
    deleteBoard: (id: number, boardId: string): Promise<void> =>
        ipcRenderer.invoke('workspace:deleteBoard', id, boardId),
    saveManifest: (id: number, update: ManifestUpdate): Promise<void> =>
        ipcRenderer.invoke('workspace:saveManifest', id, update),
    saveLinks: (id: number, links: LessonLink[]): Promise<void> =>
        ipcRenderer.invoke('workspace:saveLinks', id, links),
    onChanged: (callback: (lessonId: number) => void) => listen('workspace:changed', callback)
}

export const images = {
    pick: (id: number): Promise<string[]> => ipcRenderer.invoke('images:pick', id),
    read: (id: number, name: string): Promise<string> =>
        ipcRenderer.invoke('images:read', id, name),
    remove: (id: number, name: string): Promise<void> =>
        ipcRenderer.invoke('images:remove', id, name),
    search: (id: number, query: string): Promise<void> =>
        ipcRenderer.invoke('images:search', id, query),
    webSearch: (query: string): Promise<WebImage[]> =>
        ipcRenderer.invoke('images:webSearch', query),
    addUrl: (id: number, address: string): Promise<string> =>
        ipcRenderer.invoke('images:addUrl', id, address),
    addData: (id: number, data: ArrayBuffer, type: string): Promise<string> =>
        ipcRenderer.invoke('images:addData', id, data, type),
    onAdded: (callback: (lessonId: number, file: string) => void) =>
        listen('images:added', callback)
}

export const recording = {
    prepare: (systemAudio: boolean, microphone: boolean): Promise<boolean> =>
        ipcRenderer.invoke('session:prepare', systemAudio, microphone),
    begin: (id: number, extension: string): Promise<string> =>
        ipcRenderer.invoke('recording:begin', id, extension),
    append: (recordingId: string, data: ArrayBuffer): Promise<void> =>
        ipcRenderer.invoke('recording:append', recordingId, data),
    end: (recordingId: string): Promise<void> => ipcRenderer.invoke('recording:end', recordingId)
}

export const remote = {
    start: (lessonId: number): Promise<RemoteSession> =>
        ipcRenderer.invoke('remote:start', lessonId),
    publish: (board: Board): Promise<void> => ipcRenderer.invoke('remote:publish', board),
    stop: (): Promise<void> => ipcRenderer.invoke('remote:stop'),
    onAction: (callback: (action: RemoteAction) => void) => listen('remote:action', callback)
}

export const editor = {
    start: (lessonId: number): Promise<RemoteSession> =>
        ipcRenderer.invoke('editor:start', lessonId),
    stop: (): Promise<void> => ipcRenderer.invoke('editor:stop'),
    command: (command: MirrorCommand): Promise<void> =>
        ipcRenderer.invoke('editor:command', command),
    publish: (state: MirrorState): Promise<void> => ipcRenderer.invoke('editor:publish', state),
    onCommand: (callback: (command: MirrorCommand) => void) => listen('editor:command', callback),
    onState: (callback: (state: MirrorState) => void): (() => void) => {
        void callback
        return () => undefined
    }
}

export type EditorAPI = typeof editor
export type WorkspaceAPI = typeof workspace
export type ImagesAPI = typeof images
export type RecordingAPI = typeof recording
export type RemoteAPI = typeof remote
