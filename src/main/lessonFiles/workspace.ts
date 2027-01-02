import { randomUUID } from 'node:crypto'
import { readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { applyPatch } from '../../shared/patch'
import type { Board, BoardPatch, LessonLink, ManifestUpdate, Workspace } from '../../shared/types'
import { listImageFiles } from './images'
import { ensureLessonStructure, safeChild, writeJson } from './paths'

interface Manifest {
    boardOrder: string[]
    imageOrder: string[]
    lastBoardId: string
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
    try {
        return JSON.parse(await readFile(file, 'utf8')) as T
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback
        throw error
    }
}

function boardFile(root: string, id: string): string {
    return safeChild(path.join(root, 'whiteboards'), `${id}.json`)
}

function readManifest(root: string): Promise<Manifest> {
    return readJson<Manifest>(path.join(root, 'manifest.json'), {
        boardOrder: [],
        imageOrder: [],
        lastBoardId: ''
    })
}

export async function loadWorkspace(lessonId: number): Promise<Workspace> {
    const root = ensureLessonStructure(lessonId)
    const manifest = await readManifest(root)
    const boards: Board[] = []

    const stored = (await readdir(path.join(root, 'whiteboards')))
        .filter((name) => name.endsWith('.json'))
        .map((name) => name.slice(0, -5))

    for (const id of new Set([...manifest.boardOrder, ...stored])) {
        const board = await readJson<Board | null>(boardFile(root, id), null)
        if (board) boards.push(board)
    }

    if (boards.length === 0) {
        const board: Board = { id: randomUUID(), items: [] }
        await writeJson(boardFile(root, board.id), board)
        boards.push(board)
        await writeJson(path.join(root, 'manifest.json'), {
            ...manifest,
            boardOrder: [board.id],
            lastBoardId: board.id
        })
    }

    const files = await listImageFiles(lessonId)
    const ordered = manifest.imageOrder.filter((name) => files.includes(name))
    const images = [...ordered, ...files.filter((name) => !ordered.includes(name))]
    const links = await readJson<LessonLink[]>(path.join(root, 'links.json'), [])
    const lastBoardId = boards.some((board) => board.id === manifest.lastBoardId)
        ? manifest.lastBoardId
        : boards[0].id

    return { boards, images, links, lastBoardId }
}

export async function saveBoard(lessonId: number, board: Board): Promise<void> {
    await writeJson(boardFile(ensureLessonStructure(lessonId), board.id), board)
}

export async function deleteBoard(lessonId: number, boardId: string): Promise<void> {
    await rm(boardFile(ensureLessonStructure(lessonId), boardId), { force: true })
}

export async function patchBoard(
    lessonId: number,
    boardId: string,
    patch: BoardPatch
): Promise<void> {
    const file = boardFile(ensureLessonStructure(lessonId), boardId)
    const board = await readJson<Board | null>(file, null)

    if (board) await writeJson(file, { id: board.id, items: applyPatch(board.items, patch) })
}

export async function saveManifest(lessonId: number, update: ManifestUpdate): Promise<void> {
    const root = ensureLessonStructure(lessonId)
    const previous = await readManifest(root)

    await writeJson(path.join(root, 'manifest.json'), {
        ...update,
        lastBoardId: update.lastBoardId ?? previous.lastBoardId
    })
}

export async function saveLinks(lessonId: number, links: LessonLink[]): Promise<void> {
    await writeJson(path.join(ensureLessonStructure(lessonId), 'links.json'), links)
}
