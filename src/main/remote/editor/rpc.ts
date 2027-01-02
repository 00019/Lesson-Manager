import type { Board, BoardPatch, LessonLink, ManifestUpdate } from '../../../shared/types'
import { getLessonDetails, updateLesson } from '../../database/lessons'
import { searchWebImages } from '../../services/webImages'
import * as operations from '../../lessonFiles/operations'

export function callOperation(
    lessonId: number,
    origin: string,
    method: string,
    args: unknown[]
): Promise<unknown> {
    switch (method) {
        case 'load':
            return operations.loadWorkspace(lessonId)
        case 'createBoard':
            return operations.createBoard(lessonId, origin, args[0] as Board)
        case 'patchBoard':
            return operations.patchBoard(lessonId, origin, args[0] as string, args[1] as BoardPatch)
        case 'deleteBoard':
            return operations.deleteBoard(lessonId, origin, args[0] as string)
        case 'saveManifest':
            return operations.saveManifest(lessonId, origin, args[0] as ManifestUpdate)
        case 'saveLinks':
            return operations.saveLinks(lessonId, origin, args[0] as LessonLink[])
        case 'removeImage':
            return operations.deleteImage(lessonId, origin, args[0] as string)
        case 'webSearch':
            return searchWebImages(args[0] as string)
        case 'addUrl':
            return operations.addImageFromUrl(lessonId, origin, args[0] as string)
        case 'details':
            return Promise.resolve(getLessonDetails(lessonId))
        case 'updateLesson':
            return Promise.resolve(
                updateLesson(
                    lessonId,
                    args[0] as string,
                    args[1] as string | undefined,
                    args[2] as number | undefined,
                    args[3] as number[]
                )
            )
        default:
            return Promise.reject(new Error('Unknown request.'))
    }
}
