import { ipcRenderer } from 'electron'
import type { EmailInfo, EmailRequest, ExportKind } from '../../shared/types'

export const transfer = {
    archive: (id: number): Promise<void> => ipcRenderer.invoke('lessons:archive', id),
    unarchive: (id: number): Promise<void> => ipcRenderer.invoke('lessons:unarchive', id),
    exportLessons: (ids: number[], kind: ExportKind): Promise<boolean> =>
        ipcRenderer.invoke('lessons:export', ids, kind),
    emailInfo: (id: number): Promise<EmailInfo> => ipcRenderer.invoke('lessons:emailInfo', id),
    draft: (request: EmailRequest): Promise<void> => ipcRenderer.invoke('lessons:draft', request)
}

export type TransferAPI = typeof transfer
