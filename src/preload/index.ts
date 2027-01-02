import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { editor, images, recording, remote, workspace } from './api/workspace'
import { transfer } from './api/transfer'
import type { StudentDetails } from '../shared/types'

const api = {
    workspace,
    editor,
    images,
    recording,
    remote,
    transfer,

    students: {
        getAll: () => ipcRenderer.invoke('students:getAll'),
        add: (details: StudentDetails) => ipcRenderer.invoke('students:add', details),
        update: (id: number, details: StudentDetails) =>
            ipcRenderer.invoke('students:update', id, details),
        compose: (id: number) => ipcRenderer.invoke('students:compose', id),
        delete: (id: number) => ipcRenderer.invoke('students:delete', id)
    },

    topics: {
        getAll: () => ipcRenderer.invoke('topics:getAll'),
        add: (name: string, parentId?: number) => ipcRenderer.invoke('topics:add', name, parentId),
        update: (id: number, name: string) => ipcRenderer.invoke('topics:update', id, name),
        getDeleteInfo: (id: number, mode: 'all' | 'promote') =>
            ipcRenderer.invoke('topics:getDeleteInfo', id, mode),
        delete: (id: number, mode: 'all' | 'promote') =>
            ipcRenderer.invoke('topics:delete', id, mode)
    },

    lessons: {
        getAll: () => ipcRenderer.invoke('lessons:getAll'),
        start: (id: number) => ipcRenderer.invoke('lessons:start', id),
        add: (
            title: string,
            date: string | undefined,
            topicId: number | undefined,
            studentIds: number[]
        ) => ipcRenderer.invoke('lessons:add', title, date, topicId, studentIds),
        update: (
            id: number,
            title: string,
            date: string | undefined,
            topicId: number | undefined,
            studentIds: number[]
        ) => ipcRenderer.invoke('lessons:update', id, title, date, topicId, studentIds),
        delete: (id: number) => ipcRenderer.invoke('lessons:delete', id)
    },

    settings: {
        get: () => ipcRenderer.invoke('settings:get'),

        save: (values: Record<string, string>) => ipcRenderer.invoke('settings:save', values),

        exportDatabase: () => ipcRenderer.invoke('settings:exportDatabase'),

        exportBackup: () => ipcRenderer.invoke('settings:exportBackup')
    },

    google: {
        saveCredentials: (clientId: string, clientSecret: string) =>
            ipcRenderer.invoke('google:saveCredentials', clientId, clientSecret),

        connect: (service: 'drive' | 'gmail') => ipcRenderer.invoke('google:connect', service),

        test: (service: 'drive' | 'gmail') => ipcRenderer.invoke('google:test', service),

        disconnect: (service: 'drive' | 'gmail') => ipcRenderer.invoke('google:disconnect', service)
    }
}

if (process.contextIsolated) {
    try {
        contextBridge.exposeInMainWorld('electron', electronAPI)
        contextBridge.exposeInMainWorld('api', api)
    } catch (error) {
        console.error(error)
    }
} else {
    const windowWithApi = window as Window &
        typeof globalThis & {
            electron: typeof electronAPI
            api: typeof api
        }

    windowWithApi.electron = electronAPI
    windowWithApi.api = api
}
