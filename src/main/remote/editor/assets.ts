import { readFile } from 'node:fs/promises'
import type { ServerResponse } from 'node:http'
import path from 'node:path'
import { is } from '@electron-toolkit/utils'

const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.png': 'image/png'
}

export async function serveInterface(url: URL, response: ServerResponse): Promise<void> {
    const development = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined

    if (development) {
        const source = await fetch(new URL(url.pathname + url.search, development))
        const type = source.headers.get('content-type') ?? 'application/octet-stream'
        response.writeHead(source.status, { 'Content-Type': type })
        response.end(Buffer.from(await source.arrayBuffer()))
        return
    }

    const root = path.join(__dirname, '../renderer')
    const file = path.join(root, path.normalize(decodeURIComponent(url.pathname)))

    if (!file.startsWith(root + path.sep)) {
        response.writeHead(404).end()
        return
    }

    const data = await readFile(file).catch(() => null)

    if (!data) {
        response.writeHead(404).end()
        return
    }

    response.writeHead(200, {
        'Content-Type': types[path.extname(file)] ?? 'application/octet-stream'
    })
    response.end(data)
}
