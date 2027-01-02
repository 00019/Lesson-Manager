import type {
    Board,
    BoardPatch,
    LessonLink,
    ManifestUpdate,
    MirrorCommand,
    MirrorState,
    RemoteSession,
    WebImage,
    Workspace
} from '../../../shared/types'
import { newId } from '../workspace/newId'

const client = newId()
const nothing = (): void => undefined
const unsubscribe = (): (() => void) => nothing
const done = async (): Promise<void> => undefined

async function request<T>(path: string, body: BodyInit, type: string): Promise<T> {
    const response = await fetch(`${path}?client=${client}`, {
        method: 'POST',
        headers: { 'Content-Type': type },
        body
    })

    if (!response.ok) throw new Error('The computer did not accept the change.')

    return response.json() as Promise<T>
}

function call<T>(method: string, ...args: unknown[]): Promise<T> {
    return request<T>('/rpc', JSON.stringify({ method, args }), 'application/json')
}

function chooseFiles(): Promise<File[]> {
    return new Promise((resolve) => {
        const input = document.createElement('input')
        const finish = (): void => {
            resolve([...(input.files ?? [])])
            input.remove()
        }
        input.type = 'file'
        input.accept = 'image/png,image/jpeg,image/gif,image/webp'
        input.multiple = true
        input.hidden = true
        input.onchange = finish
        input.oncancel = finish
        document.body.append(input)
        input.click()
    })
}

export function installRemoteApi(onConnection: (connected: boolean) => void): void {
    const listeners = new Set<(lessonId: number) => void>()
    const stateListeners = new Set<(state: MirrorState) => void>()
    let latest: MirrorState | null = null
    const lessonId = Number(new URLSearchParams(location.search).get('lesson'))
    const events = new EventSource(`/events?client=${client}`)
    const notify = (): void => listeners.forEach((listener) => listener(lessonId))

    events.onopen = () => {
        onConnection(true)
        notify()
    }
    events.onerror = () => onConnection(false)
    events.onmessage = notify
    events.addEventListener('state', (event) => {
        const state = JSON.parse((event as MessageEvent<string>).data) as MirrorState
        latest = state
        stateListeners.forEach((listener) => listener(state))
    })

    const api = {
        workspace: {
            load: () => call<Workspace>('load'),
            createBoard: (_: number, board: Board) => call('createBoard', board),
            patchBoard: (_: number, boardId: string, patch: BoardPatch) =>
                call('patchBoard', boardId, patch),
            deleteBoard: (_: number, boardId: string) => call('deleteBoard', boardId),
            saveManifest: (_: number, update: ManifestUpdate) => call('saveManifest', update),
            saveLinks: (_: number, links: LessonLink[]) => call('saveLinks', links),
            onChanged: (callback: (id: number) => void) => {
                listeners.add(callback)
                return () => {
                    listeners.delete(callback)
                }
            }
        },
        images: {
            read: async (_: number, name: string) => `/image?name=${encodeURIComponent(name)}`,
            remove: (_: number, name: string) => call('removeImage', name),
            pick: async () => {
                const names: string[] = []

                for (const file of await chooseFiles()) {
                    try {
                        names.push(await request<string>('/upload', file, file.type))
                    } catch {
                        window.alert(`Could not add ${file.name}.`)
                    }
                }

                return names
            },
            search: async (_: number, query: string) => {
                const url = new URL('https://www.google.com/search')
                url.search = new URLSearchParams({ q: query, udm: '2', safe: 'active' }).toString()
                window.open(url, '_blank', 'noopener')
            },
            webSearch: (query: string) => call<WebImage[]>('webSearch', query),
            addUrl: (_: number, address: string) => call<string>('addUrl', address),
            addData: (_: number, data: ArrayBuffer, type: string) =>
                request<string>('/upload', data, type),
            onAdded: unsubscribe
        },
        remote: { onAction: unsubscribe, publish: done, stop: done },
        editor: {
            start: () => call<RemoteSession>('session'),
            stop: () => call('command', 'stopEditing'),
            command: (command: MirrorCommand) => call('command', command),
            onState: (callback: (state: MirrorState) => void) => {
                stateListeners.add(callback)
                if (latest) callback(latest)
                return () => {
                    stateListeners.delete(callback)
                }
            }
        },
        lessons: {
            update: (
                _: number,
                title: string,
                date: string | undefined,
                topicId: number | undefined,
                studentIds: number[]
            ) => call('updateLesson', title, date, topicId, studentIds)
        }
    }

    Object.assign(window, { api })
}
