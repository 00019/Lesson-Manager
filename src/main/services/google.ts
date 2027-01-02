import { safeStorage, shell } from 'electron'
import { createServer } from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
import { getDatabase } from '../database/database'

export type GoogleService = 'drive' | 'gmail'

interface GoogleTokens {
    access_token: string
    refresh_token?: string
    expires_in: number
    expiry_date: number
    token_type: string
    scope: string
}

const scopes: Record<GoogleService, string[]> = {
    drive: ['openid', 'email', 'https://www.googleapis.com/auth/drive.file'],
    gmail: ['openid', 'email', 'https://www.googleapis.com/auth/gmail.compose']
}

function getClientId(): string {
    const row = getDatabase()
        .prepare('SELECT setting_value FROM APP_SETTING WHERE setting_key = ?')
        .get('googleClientId') as { setting_value: string } | undefined

    return row?.setting_value ?? ''
}

function saveSetting(key: string, value: string): void {
    getDatabase()
        .prepare(
            `
    INSERT INTO APP_SETTING (setting_key, setting_value)
    VALUES (?, ?)
    ON CONFLICT(setting_key)
    DO UPDATE SET setting_value = excluded.setting_value
  `
        )
        .run(key, value)
}

function saveEncryptedSecret(key: string, value: string): void {
    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Secure credential storage is unavailable on this computer.')
    }

    const encrypted = safeStorage.encryptString(value).toString('base64')

    getDatabase()
        .prepare(
            `
    INSERT INTO APP_SECRET (secret_key, encrypted_value)
    VALUES (?, ?)
    ON CONFLICT(secret_key)
    DO UPDATE SET encrypted_value = excluded.encrypted_value
  `
        )
        .run(key, encrypted)
}

function readEncryptedSecret(key: string): string | null {
    const row = getDatabase()
        .prepare(
            `
    SELECT encrypted_value
    FROM APP_SECRET
    WHERE secret_key = ?
  `
        )
        .get(key) as { encrypted_value: string } | undefined

    if (!row) return null

    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Secure credential storage is unavailable.')
    }

    return safeStorage.decryptString(Buffer.from(row.encrypted_value, 'base64'))
}

function getClientSecret(): string {
    const secret = readEncryptedSecret('google_client_secret')

    if (!secret) {
        throw new Error('Enter your Google OAuth Client Secret in Settings first.')
    }

    return secret
}

export function saveGoogleCredentials(
    clientId: string,
    clientSecret: string
): {
    googleClientIdConfigured: boolean
    googleClientSecretConfigured: boolean
} {
    const trimmedClientId = clientId.trim()
    const trimmedClientSecret = clientSecret.trim()
    const resolvedClientId = trimmedClientId || getClientId()

    if (!resolvedClientId) {
        throw new Error('Enter your Google OAuth Client ID first.')
    }

    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Secure credential storage is unavailable on this computer.')
    }

    if (trimmedClientSecret) {
        saveEncryptedSecret('google_client_secret', trimmedClientSecret)
    }

    const existingSecret = readEncryptedSecret('google_client_secret')

    if (!existingSecret) {
        throw new Error('Enter your Google OAuth Client Secret first.')
    }

    saveSetting('googleClientId', resolvedClientId)

    return {
        googleClientIdConfigured: true,
        googleClientSecretConfigured: true
    }
}

function saveTokens(service: GoogleService, tokens: GoogleTokens): void {
    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Secure credential storage is unavailable on this computer.')
    }

    const encrypted = safeStorage.encryptString(JSON.stringify(tokens)).toString('base64')

    getDatabase()
        .prepare(
            `
    INSERT INTO APP_SECRET (secret_key, encrypted_value)
    VALUES (?, ?)
    ON CONFLICT(secret_key)
    DO UPDATE SET encrypted_value = excluded.encrypted_value
  `
        )
        .run(`google_${service}`, encrypted)
}

function readTokens(service: GoogleService): GoogleTokens | null {
    const row = getDatabase()
        .prepare(
            `
    SELECT encrypted_value
    FROM APP_SECRET
    WHERE secret_key = ?
  `
        )
        .get(`google_${service}`) as { encrypted_value: string } | undefined

    if (!row) return null

    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Secure credential storage is unavailable.')
    }

    const decrypted = safeStorage.decryptString(Buffer.from(row.encrypted_value, 'base64'))

    return JSON.parse(decrypted) as GoogleTokens
}

async function refreshAccessToken(service: GoogleService): Promise<GoogleTokens> {
    const tokens = readTokens(service)

    if (!tokens) {
        throw new Error('This Google account is not connected.')
    }

    if (tokens.expiry_date > Date.now() + 60_000) {
        return tokens
    }

    if (!tokens.refresh_token) {
        throw new Error('No refresh token is available. Reconnect the account.')
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            client_id: getClientId(),
            client_secret: getClientSecret(),
            refresh_token: tokens.refresh_token,
            grant_type: 'refresh_token'
        })
    })

    const result = (await response.json()) as Partial<GoogleTokens> & {
        error?: string
        error_description?: string
    }

    if (!response.ok || !result.access_token) {
        throw new Error(result.error_description || 'Google token refresh failed.')
    }

    const updated: GoogleTokens = {
        ...tokens,
        ...result,
        refresh_token: tokens.refresh_token,
        expiry_date: Date.now() + (result.expires_in ?? 3600) * 1000
    }

    saveTokens(service, updated)
    return updated
}

async function authorize(service: GoogleService): Promise<string> {
    const clientId = getClientId()
    const clientSecret = getClientSecret()

    if (!clientId) {
        throw new Error('Enter your Google OAuth Client ID first.')
    }

    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Secure credential storage is unavailable. Google connection is disabled.')
    }

    const verifier = randomBytes(32).toString('base64url')
    const challenge = createHash('sha256').update(verifier).digest('base64url')

    const state = randomBytes(24).toString('hex')

    const server = createServer()
    let resolveCode!: (code: string) => void
    let rejectCode!: (error: Error) => void

    const codePromise = new Promise<string>((resolve, reject) => {
        resolveCode = resolve
        rejectCode = reject
    })

    server.on('request', (request, response) => {
        const url = new URL(request.url ?? '/', 'http://127.0.0.1')

        if (url.pathname !== '/oauth2callback') {
            response.writeHead(404).end()
            return
        }

        if (url.searchParams.get('state') !== state) {
            response.writeHead(400).end('Invalid OAuth state.')
            server.close()
            rejectCode(new Error('Google authorization state did not match.'))
            return
        }

        const error = url.searchParams.get('error')
        const code = url.searchParams.get('code')

        response.writeHead(error || !code ? 400 : 200, {
            'Content-Type': 'text/html; charset=utf-8'
        })

        response.end(
            error
                ? 'Google authorization was cancelled. You may close this window.'
                : 'Google authorization received. Return to the app while it completes the connection.'
        )

        server.close()

        if (error || !code) {
            rejectCode(new Error(error ?? 'Google did not return an authorization code.'))
        } else {
            resolveCode(code)
        }
    })

    await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', resolve)
    })

    const address = server.address()

    if (!address || typeof address === 'string') {
        server.close()
        throw new Error('Could not start the OAuth callback server.')
    }

    const redirectUri = `http://127.0.0.1:${address.port}/oauth2callback`

    const authorizationUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')

    authorizationUrl.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: scopes[service].join(' '),
        access_type: 'offline',
        prompt: 'consent',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256'
    }).toString()

    const timeout = setTimeout(
        () => {
            server.close()
            rejectCode(new Error('Google authorization timed out.'))
        },
        5 * 60 * 1000
    )

    try {
        await shell.openExternal(authorizationUrl.toString())

        const code = await codePromise

        const response = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                code,
                code_verifier: verifier,
                redirect_uri: redirectUri,
                grant_type: 'authorization_code'
            })
        })

        const result = (await response.json()) as Partial<GoogleTokens> & {
            error?: string
            error_description?: string
        }

        if (!response.ok || !result.access_token) {
            throw new Error(result.error_description || 'Google token exchange failed.')
        }

        const tokens: GoogleTokens = {
            access_token: result.access_token,
            refresh_token: result.refresh_token,
            expires_in: result.expires_in ?? 3600,
            expiry_date: Date.now() + (result.expires_in ?? 3600) * 1000,
            token_type: result.token_type ?? 'Bearer',
            scope: result.scope ?? scopes[service].join(' ')
        }

        saveTokens(service, tokens)
        return await getGoogleEmail(service)
    } finally {
        clearTimeout(timeout)
        server.close()
    }
}

async function getGoogleEmail(service: GoogleService): Promise<string> {
    const tokens = await refreshAccessToken(service)

    const response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokens.access_token}` }
    })

    if (!response.ok) {
        throw new Error('Could not retrieve the connected Google account.')
    }

    const user = (await response.json()) as { email?: string }
    return user.email ?? 'Connected Google account'
}

export async function connectGoogle(service: GoogleService): Promise<{ email: string }> {
    const email = await authorize(service)
    saveSetting(`google_${service}_email`, email)

    return { email }
}

export function getGoogleAccountEmail(service: GoogleService): string {
    if (!readTokens(service)) return ''

    const row = getDatabase()
        .prepare('SELECT setting_value FROM APP_SETTING WHERE setting_key = ?')
        .get(`google_${service}_email`) as { setting_value: string } | undefined

    return row?.setting_value ?? ''
}

export async function testGoogleConnection(
    service: GoogleService
): Promise<{ email: string; message: string }> {
    const tokens = await refreshAccessToken(service)

    const endpoint =
        service === 'drive'
            ? 'https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id,name)'
            : 'https://gmail.googleapis.com/gmail/v1/users/me/drafts?maxResults=1'

    const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${tokens.access_token}` }
    })

    if (!response.ok) {
        throw new Error(`Google ${service} API test failed (${response.status}).`)
    }

    const emailRow = getDatabase()
        .prepare(
            `
    SELECT setting_value
    FROM APP_SETTING
    WHERE setting_key = ?
  `
        )
        .get(`google_${service}_email`) as { setting_value: string } | undefined

    return {
        email: emailRow?.setting_value ?? 'Connected account',
        message: `${service === 'drive' ? 'Google Drive' : 'Gmail'} connection is working.`
    }
}

export async function disconnectGoogle(service: GoogleService): Promise<void> {
    const tokens = readTokens(service)

    if (tokens) {
        try {
            await fetch('https://oauth2.googleapis.com/revoke', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    token: tokens.refresh_token ?? tokens.access_token
                })
            })
        } catch {}
    }

    getDatabase().prepare('DELETE FROM APP_SECRET WHERE secret_key = ?').run(`google_${service}`)

    getDatabase()
        .prepare('DELETE FROM APP_SETTING WHERE setting_key = ?')
        .run(`google_${service}_email`)
}

export async function getAccessToken(service: GoogleService): Promise<string> {
    if (!readTokens(service)) {
        const label = service === 'drive' ? 'Google Drive' : 'Gmail'
        throw new Error(`Connect ${label} in Settings first.`)
    }

    return (await refreshAccessToken(service)).access_token
}
