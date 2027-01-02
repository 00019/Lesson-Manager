import { createServer, type Server } from 'node:https'
import { getCertificate } from './certificate'
import { randomBytes } from 'node:crypto'
import { type IncomingMessage, type ServerResponse } from 'node:http'
import QRCode from 'qrcode'
import type { Board, RemoteAction, RemoteSession } from '../../shared/types'
import { imageMimeType, readImage, saveImageData } from '../lessonFiles/images'
import { localAddresses, readBody } from './network'
import clientScript from './client/client.js?raw'
import clientPage from './client/index.html?raw'
import clientStyles from './client/styles.css?raw'

interface Session {
    server: Server
    lessonId: number
    token: string
    board: Board | null
    viewers: Set<ServerResponse>
    onAction: (action: RemoteAction) => void
    info: RemoteSession
}

let current: Session | null = null

const assets: Record<string, [string, string]> = {
    '/': ['text/html; charset=utf-8', clientPage],
    '/styles.css': ['text/css', clientStyles],
    '/client.js': ['text/javascript', clientScript]
}

function sendBoard(viewer: ServerResponse, board: Board): void {
    viewer.write(`data: ${JSON.stringify(board)}\n\n`)
}

async function handle(
    active: Session,
    request: IncomingMessage,
    response: ServerResponse
): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://localhost')
    const asset = request.method === 'GET' ? assets[url.pathname] : undefined

    if (asset) {
        response.writeHead(200, { 'Content-Type': asset[0], 'Cache-Control': 'no-store' })
        response.end(asset[1])
        return
    }

    if (url.searchParams.get('token') !== active.token) {
        response.writeHead(403).end()
        return
    }

    if (url.pathname === '/events') {
        response.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-store'
        })
        response.write('\n')
        active.viewers.add(response)
        response.on('close', () => active.viewers.delete(response))
        if (active.board) sendBoard(response, active.board)
    } else if (url.pathname === '/asset') {
        const name = url.searchParams.get('name') ?? ''
        const data = await readImage(active.lessonId, name)
        response.writeHead(200, { 'Content-Type': imageMimeType(name) }).end(data)
    } else if (url.pathname === '/action' && request.method === 'POST') {
        const body = await readBody(request, 2 * 1024 * 1024)
        active.onAction(JSON.parse(body.toString()) as RemoteAction)
        response.writeHead(204).end()
    } else if (url.pathname === '/upload' && request.method === 'POST') {
        const body = await readBody(request, 30 * 1024 * 1024)
        const type = request.headers['content-type'] ?? ''
        const file = await saveImageData(active.lessonId, body, type)
        active.onAction({ type: 'image', file })
        response.writeHead(204).end()
    } else {
        response.writeHead(404).end()
    }
}

export async function startRemote(
    lessonId: number,
    onAction: (action: RemoteAction) => void
): Promise<RemoteSession> {
    if (current?.lessonId === lessonId) return current.info

    stopRemote()

    const addresses = localAddresses()

    if (addresses.length === 0) throw new Error('This computer is not connected to a network.')

    const certificate = await getCertificate(addresses)
    const server = createServer({ key: certificate.key, cert: certificate.cert })
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '0.0.0.0', resolve)
    })

    const port = (server.address() as { port: number }).port
    const token = randomBytes(16).toString('hex')
    const urls = addresses.map((address) => `https://${address}:${port}/#${token}`)
    const info = {
        urls,
        qr: await QRCode.toDataURL(urls[0], { width: 220, margin: 1 }),
        fingerprint: certificate.fingerprint
    }
    const active: Session = {
        server,
        lessonId,
        token,
        board: null,
        viewers: new Set(),
        onAction,
        info
    }

    server.on('request', (request, response) => {
        handle(active, request, response).catch(() => {
            if (!response.headersSent) response.writeHead(400)
            response.end()
        })
    })

    current = active
    return info
}

export function publishBoard(board: Board): void {
    if (!current) return

    current.board = board

    for (const viewer of current.viewers) sendBoard(viewer, board)
}

export function stopRemote(): void {
    if (!current) return

    for (const viewer of current.viewers) viewer.end()

    current.server.closeAllConnections()
    current.server.close()
    current = null
}
