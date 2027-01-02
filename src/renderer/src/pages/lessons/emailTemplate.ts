import type { EmailInfo, Lesson, Student } from '../../../../shared/types'

function joinList(names: string[]): string {
    if (names.length < 2) return names[0] ?? 'there'

    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function greetingName(student: Student): string {
    if (student.is_parent_email) return student.parent_first_name || 'there'

    return student.first_name
}

export function lessonSubject(lesson: Lesson): string {
    return `Lesson materials: ${lesson.title}`
}

export function lessonMessage(
    lesson: Lesson,
    recipients: Student[],
    yourName: string,
    linked: boolean
): string {
    const [only] = recipients
    const owner = recipients.length === 1 && only.is_parent_email ? `${only.first_name}’s` : 'our'
    const date = lesson.date ? ` on ${lesson.date}` : ''
    const delivery = linked
        ? 'Use the link below to download the zip file of materials'
        : 'I’ve attached a zip file of the materials'

    return [
        `Hi ${joinList(recipients.map(greetingName))},`,
        `${delivery} from ${owner} lesson “${lesson.title}”${date}. Unzip it to open the files.`,
        'If you have any questions, just reply to this email.',
        `Best,\n${yourName}`
    ].join('\n\n')
}

export function attachmentNote(lesson: Lesson, info: EmailInfo | null): string {
    if (!info) return 'Checking the attachment...'

    if (!info.tooLarge) {
        return `Attachment: ${info.attachmentName} (${(info.size / 1e6).toFixed(1)} MB)`
    }

    const size = `${info.attachmentName} is ${Math.ceil(info.size / 1e6)} MB, over Gmail’s 25 MB limit.`

    return lesson.storage_location === 2
        ? `${size} Each recipient will get a private Google Drive download link instead. The link stops working if you unarchive or delete this lesson.`
        : `${size} Archive the lesson first so it can be sent as a Google Drive link.`
}
