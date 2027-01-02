import { createReadStream, createWriteStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'
import { getAccessToken } from './google'

const api = 'https://www.googleapis.com/drive/v3/files'

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${await getAccessToken('drive')}`)

    const response = await fetch(url, { ...init, headers })

    if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
            error?: { message?: string }
        } | null
        throw new Error(body?.error?.message ?? `Google Drive request failed (${response.status}).`)
    }

    return response
}

export async function uploadZip(file: string, name: string): Promise<string> {
    const { size } = await stat(file)
    const session = await driveFetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Upload-Content-Type': 'application/zip',
                'X-Upload-Content-Length': String(size)
            },
            body: JSON.stringify({ name, mimeType: 'application/zip' })
        }
    )
    const location = session.headers.get('location')

    if (!location) throw new Error('Google Drive did not start the upload.')

    const response = await driveFetch(location, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/zip', 'Content-Length': String(size) },
        body: Readable.toWeb(createReadStream(file)) as unknown as BodyInit,
        duplex: 'half'
    } as RequestInit)
    const uploaded = (await response.json()) as { id: string; size?: string }

    if (Number(uploaded.size) !== size) {
        await trashDriveFile(uploaded.id)
        throw new Error('The upload was incomplete. The local lesson was kept.')
    }

    return uploaded.id
}

export async function downloadFile(fileId: string, destination: string): Promise<void> {
    const response = await driveFetch(`${api}/${encodeURIComponent(fileId)}?alt=media`)

    if (!response.body) throw new Error('Google Drive returned an empty file.')

    await pipeline(
        Readable.fromWeb(response.body as unknown as ReadableStream),
        createWriteStream(destination)
    )
}

export async function getDriveFileSize(fileId: string): Promise<number> {
    const response = await driveFetch(`${api}/${encodeURIComponent(fileId)}?fields=size`)
    return Number(((await response.json()) as { size: string }).size)
}

export async function trashDriveFile(fileId: string): Promise<void> {
    await driveFetch(`${api}/${encodeURIComponent(fileId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true })
    })
}

export async function shareWithReader(fileId: string, email: string): Promise<string> {
    const base = `${api}/${encodeURIComponent(fileId)}`
    const request = (notify: boolean): Promise<Response> =>
        driveFetch(`${base}/permissions?sendNotificationEmail=${notify}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'reader', type: 'user', emailAddress: email })
        })

    await request(false).catch(() => request(true))

    const response = await driveFetch(`${base}?fields=webViewLink`)
    return ((await response.json()) as { webViewLink: string }).webViewLink
}
