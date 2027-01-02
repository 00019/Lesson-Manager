import { randomUUID } from 'node:crypto'
import { getAccessToken } from './google'

export interface Attachment {
    name: string
    data: Buffer
}

export const emailPattern = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/

function encodeHeader(value: string): string {
    const clean = value.replace(/[\r\n]+/g, ' ')
    const chunks = clean.match(/.{1,30}/gu) ?? ['']

    return chunks
        .map((chunk) => `=?UTF-8?B?${Buffer.from(chunk).toString('base64')}?=`)
        .join('\r\n ')
}

function formatRecipient(recipient: string, index: number): string {
    if (emailPattern.test(recipient)) return recipient

    return `${encodeHeader(recipient)} <add-email-${index + 1}@example.com>`
}

function wrapBase64(data: Buffer): string {
    return data.toString('base64').replace(/.{76}/g, '$&\r\n')
}

export async function createDraft(
    recipients: string[],
    subject: string,
    message: string,
    attachment?: Attachment
): Promise<string> {
    const boundary = `lesson-${randomUUID()}`
    const header = recipients.length > 1 ? 'Bcc' : 'To'
    const parts = [
        ...(recipients.length > 0
            ? [`${header}: ${recipients.map(formatRecipient).join(',\r\n ')}`]
            : []),
        `Subject: ${encodeHeader(subject)}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64(Buffer.from(message))
    ]

    if (attachment) {
        parts.push(
            `--${boundary}`,
            `Content-Type: application/zip; name="${attachment.name}"`,
            `Content-Disposition: attachment; filename="${attachment.name}"`,
            'Content-Transfer-Encoding: base64',
            '',
            wrapBase64(attachment.data)
        )
    }

    parts.push(`--${boundary}--`, '')

    const response = await fetch(
        'https://gmail.googleapis.com/upload/gmail/v1/users/me/drafts?uploadType=media',
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${await getAccessToken('gmail')}`,
                'Content-Type': 'message/rfc822'
            },
            body: parts.join('\r\n')
        }
    )

    if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
            error?: { message?: string }
        } | null
        throw new Error(
            body?.error?.message ?? `Gmail could not create the draft (${response.status}).`
        )
    }

    const result = (await response.json()) as { message?: { id: string } }

    return result.message?.id ?? ''
}
