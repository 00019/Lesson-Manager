import { createServer, type Server } from 'node:https'
import { getCertificate } from '../certificate'
import { randomBytes } from 'node:crypto'
import { type IncomingMessage, type ServerResponse } from 'node:http'
import QRCode from 'qrcode'
import { EventEmitter } from 'node:events'
import type { MirrorCommand, MirrorState, RemoteSession } from '../../../shared/types'
import { imageMimeType, readImage, saveImageData } from '../../lessonFiles/images'
import { changes } from '../../lessonFiles/operations'
import { localAddresses, readBody } from '../network'
import { serveInterface } from './assets'
import { callOperation } from './rpc'

interface Session {
    server: Server
    lessonId: number
    key: string
    cookie: string
    clients: Map<ServerResponse, string>
    info: RemoteSession
}

let current: Session | null = null
let mirrored: MirrorState | null = null

export const commands = new EventEmitter<{ command: [command: MirrorCommand] }>()

function sendState(response: ServerResponse): void {
    if (mirrored) response.write(`event: state\ndata: ${JSON.stringify(mirrored)}\n\n`)
}

export function publishState(state: MirrorState): void {
    mirrored = state

    for (const response of current?.clients.keys() ?? []) sendState(response)
}

async function handle(
    active: Session,
    request: IncomingMessage,
    response: ServerResponse
): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://localhost')
    const client = url.searchParams.get('client') ?? 'remote'

    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('Referrer-Policy', 'no-referrer')

    if (url.pathname === '/' && url.searchParams.get('key') === active.key) {
        response.writeHead(302, {
            'Set-Cookie': `${active.cookie}; Secure; HttpOnly; SameSite=Strict; Path=/`,
            Location: `/remote.html?lesson=${active.lessonId}`
        })
        response.end()
        return
    }

    if (!request.headers.cookie?.split('; ').includes(active.cookie)) {
        response.writeHead(403).end('Open the editing link again.')
        return
    }

    if (url.pathname === '/events') {
        response.writeHead(200, { 'Content-Type': 'text/event-stream' })
        response.write('\n')
        active.clients.set(response, client)
        response.on('close', () => active.clients.delete(response))
        sendState(response)
    } else if (url.pathname === '/image') {
        const name = url.searchParams.get('name') ?? ''
        const data = await readImage(active.lessonId, name)
        response.writeHead(200, { 'Content-Type': imageMimeType(name) }).end(data)
    } else if (url.pathname === '/upload' && request.method === 'POST') {
        const body = await readBody(request, 30 * 1024 * 1024)
        const type = request.headers['content-type'] ?? ''
        const name = await saveImageData(active.lessonId, body, type)
        changes.emit('changed', active.lessonId, client)
        response.writeHead(200, { 'Content-Type': 'application/json' })
        response.end(JSON.stringify(name))
    } else if (url.pathname === '/rpc' && request.method === 'POST') {
        const body = await readBody(request, 20 * 1024 * 1024)
        const { method, args } = JSON.parse(body.toString()) as { method: string; args: unknown[] }
        let result: unknown

        if (method === 'session') result = active.info
        else if (method === 'command') commands.emit('command', args[0] as MirrorCommand)
        else {
            result = await callOperation(active.lessonId, client, method, args)

            if (method === 'updateLesson') changes.emit('changed', active.lessonId, client)
        }

        response.writeHead(200, { 'Content-Type': 'application/json' })
        response.end(JSON.stringify(result ?? null))
    } else if (request.method === 'GET') {
        await serveInterface(url, response)
    } else {
        response.writeHead(404).end()
    }
}

changes.on('changed', (lessonId, origin) => {
    if (current?.lessonId !== lessonId) return

    for (const [response, client] of current.clients) {
        if (client !== origin) response.write('data: changed\n\n')
    }
})

export async function startEditor(lessonId: number): Promise<RemoteSession> {
    if (current?.lessonId === lessonId) return current.info

    stopEditor()

    const addresses = localAddresses()

    if (addresses.length === 0) throw new Error('This computer is not connected to a network.')

    const certificate = await getCertificate(addresses)
    const server = createServer({ key: certificate.key, cert: certificate.cert })
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '0.0.0.0', resolve)
    })

    const port = (server.address() as { port: number }).port
    const key = randomBytes(24).toString('hex')
    const urls = addresses.map((address) => `https://${address}:${port}/?key=${key}`)
    const info = {
        urls,
        qr: await QRCode.toDataURL(urls[0], { width: 220, margin: 1 }),
        fingerprint: certificate.fingerprint
    }
    const active: Session = {
        server,
        lessonId,
        key,
        cookie: `edit_${port}=${key}`,
        clients: new Map(),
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

export function stopEditor(): void {
    if (!current) return

    for (const response of current.clients.keys()) response.end()

    current.server.closeAllConnections()
    current.server.close()
    current = null
}
