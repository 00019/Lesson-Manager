import { randomUUID } from 'node:crypto'
import { copyFile, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ensureLessonStructure, safeChild } from './paths'

const types: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
    '.svg': 'image/svg+xml',
    '.avif': 'image/avif'
}

export const imageExtensions = Object.keys(types).map((extension) => extension.slice(1))

const maximumBytes = 30 * 1024 * 1024

export function imageMimeType(name: string): string {
    return types[path.extname(name).toLowerCase()] ?? 'application/octet-stream'
}

function imagesDirectory(lessonId: number): string {
    return path.join(ensureLessonStructure(lessonId), 'images')
}

export async function listImageFiles(lessonId: number): Promise<string[]> {
    const names = await readdir(imagesDirectory(lessonId))
    return names.filter((name) => types[path.extname(name).toLowerCase()])
}

export async function importImageFile(lessonId: number, source: string): Promise<string> {
    const extension = path.extname(source).toLowerCase()

    if (!types[extension]) throw new Error('That file is not a supported image.')

    const name = `${randomUUID()}${extension}`
    await copyFile(source, path.join(imagesDirectory(lessonId), name))
    return name
}

export async function saveImageData(
    lessonId: number,
    data: Buffer,
    mimeType: string
): Promise<string> {
    const extension = Object.keys(types).find((key) => types[key] === mimeType.split(';')[0])

    if (!extension) throw new Error('That file is not a supported image.')
    if (data.length > maximumBytes) throw new Error('Images must be smaller than 30 MB.')

    const name = `${randomUUID()}${extension}`
    await writeFile(path.join(imagesDirectory(lessonId), name), data)
    return name
}

export async function readImageDataUrl(lessonId: number, name: string): Promise<string> {
    const data = await readFile(safeChild(imagesDirectory(lessonId), name))
    return `data:${imageMimeType(name)};base64,${data.toString('base64')}`
}

export function readImage(lessonId: number, name: string): Promise<Buffer> {
    return readFile(safeChild(imagesDirectory(lessonId), name))
}

export async function removeImage(lessonId: number, name: string): Promise<void> {
    await rm(safeChild(imagesDirectory(lessonId), name), { force: true })
}
