import { registerLessonHandlers } from './lessonsHandlers'
import { registerStudentHandlers } from './studentsHandlers'
import { registerTopicHandlers } from './topicsHandlers'
import { registerRemoteHandlers } from './remoteHandlers'
import { registerTransferHandlers } from './transferHandlers'
import { registerWorkspaceHandlers } from './workspaceHandlers'

export function registerIpcHandlers(): void {
    registerStudentHandlers()
    registerTopicHandlers()
    registerLessonHandlers()
    registerWorkspaceHandlers()
    registerTransferHandlers()
    registerRemoteHandlers()
}
