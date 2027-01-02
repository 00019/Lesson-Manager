import type { IncomingMessage } from 'node:http'
import { networkInterfaces } from 'node:os'

export async function readBody(request: IncomingMessage, limit: number): Promise<Buffer> {
    const chunks: Buffer[] = []
    let size = 0

    for await (const chunk of request) {
        size += chunk.length
        if (size > limit) throw new Error('Too large')
        chunks.push(chunk)
    }

    return Buffer.concat(chunks)
}

export function localAddresses(): string[] {
    return Object.values(networkInterfaces())
        .flatMap((entries) => entries ?? [])
        .filter((entry) => entry.family === 'IPv4' && !entry.internal)
        .map((entry) => entry.address)
}
