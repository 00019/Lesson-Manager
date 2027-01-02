import type { StudentDetails } from './types'

export function joinName(first: string, middle: string, last: string): string {
    return [first, middle, last]
        .map((part) => part.trim())
        .filter(Boolean)
        .join(' ')
}

export function emailPlaceholder(student: StudentDetails): string {
    return `[${student.first_name}'s email]`
}

export function parentName(student: StudentDetails): string {
    return joinName(student.parent_first_name, student.parent_middle_name, student.parent_last_name)
}
