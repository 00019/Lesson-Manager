import { X509Certificate } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { app } from 'electron'
import { generate } from 'selfsigned'

export interface Certificate {
    key: string
    cert: string
    fingerprint: string
}

const day = 24 * 60 * 60 * 1000

function describe(key: string, cert: string): Certificate {
    return { key, cert, fingerprint: new X509Certificate(cert).fingerprint256 }
}

async function readStored(file: string, addresses: string[]): Promise<Certificate | null> {
    try {
        const { key, cert } = JSON.parse(await readFile(file, 'utf8')) as Certificate
        const parsed = new X509Certificate(cert)
        const current = Date.parse(parsed.validTo) - Date.now() > 7 * day
        const covered = addresses.every((address) => parsed.checkIP(address))

        return current && covered ? describe(key, cert) : null
    } catch {
        return null
    }
}

export async function getCertificate(addresses: string[]): Promise<Certificate> {
    const file = path.join(app.getPath('userData'), 'remote-certificate.json')
    const stored = await readStored(file, addresses)

    if (stored) return stored

    const created = await generate([{ name: 'commonName', value: 'Lesson Manager' }], {
        keySize: 2048,
        algorithm: 'sha256',
        notAfterDate: new Date(Date.now() + 365 * day),
        extensions: [
            { name: 'basicConstraints', cA: false, critical: true },
            { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, critical: true },
            { name: 'extKeyUsage', serverAuth: true },
            {
                name: 'subjectAltName',
                altNames: addresses.map((ip) => ({ type: 7 as const, ip }))
            }
        ]
    })
    const value = { key: created.private, cert: created.cert }

    await writeFile(file, JSON.stringify(value), { mode: 0o600 })
    return describe(value.key, value.cert)
}
