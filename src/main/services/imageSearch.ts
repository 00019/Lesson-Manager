import { BrowserWindow, Menu, session } from 'electron'
import { saveImageData } from '../lessonFiles/images'

const partition = 'persist:image-search'

async function downloadImage(source: string): Promise<{ data: Buffer; type: string }> {
    if (!/^(https?:|data:image\/)/i.test(source)) throw new Error('That image cannot be saved.')

    const response = source.startsWith('data:')
        ? await fetch(source)
        : await session.fromPartition(partition).fetch(source)

    if (!response.ok) throw new Error(`The website refused the download (${response.status}).`)

    return {
        data: Buffer.from(await response.arrayBuffer()),
        type: response.headers.get('content-type') ?? ''
    }
}

export function openImageSearch(
    parent: BrowserWindow,
    lessonId: number,
    query: string,
    onSaved: (file: string) => void
): void {
    const window = new BrowserWindow({
        parent,
        width: 1100,
        height: 750,
        autoHideMenuBar: true,
        title: 'Right-click an image to add it',
        webPreferences: { partition, sandbox: true }
    })
    const hint = 'Right-click an image to add it to the lesson'

    window.webContents.session.setPermissionRequestHandler((_, __, callback) => callback(false))
    window.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:/i.test(url)) void window.loadURL(url)
        return { action: 'deny' }
    })
    window.on('page-title-updated', (event) => {
        event.preventDefault()
        window.setTitle(hint)
    })

    window.webContents.on('context-menu', (_, params) => {
        if (params.mediaType !== 'image' || !params.srcURL) return

        Menu.buildFromTemplate([
            {
                label: 'Add to lesson',
                click: async () => {
                    try {
                        const image = await downloadImage(params.srcURL)
                        const file = await saveImageData(lessonId, image.data, image.type)
                        if (!parent.isDestroyed()) onSaved(file)
                        if (!window.isDestroyed()) window.setTitle('Added. Pick another or close.')
                    } catch (error) {
                        if (!window.isDestroyed()) {
                            window.setTitle(
                                error instanceof Error ? error.message : 'Could not add the image.'
                            )
                        }
                    }
                }
            }
        ]).popup({ window })
    })

    const url = new URL('https://www.google.com/search')
    url.search = new URLSearchParams({ q: query, udm: '2', safe: 'active' }).toString()
    void window.loadURL(url.toString())
}
