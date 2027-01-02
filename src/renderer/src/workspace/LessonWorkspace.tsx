import { newId } from './newId'
import { useRef, useState, type ReactNode } from 'react'
import { BOARD_HEIGHT, BOARD_WIDTH, type Lesson } from '../../../shared/types'
import BoardCanvas, { type Tool } from './BoardCanvas'
import BoardStrip from './BoardStrip'
import ConnectDialog from './ConnectDialog'
import ImagePanel from './ImagePanel'
import LinksPanel from './LinksPanel'
import Toolbar from './Toolbar'
import { useImageActions } from './useImageActions'
import { useSessionControls } from './useSessionControls'
import WorkspaceHeader from './WorkspaceHeader'
import { useImageCache } from './useImageCache'
import { useRecorder } from './useRecorder'
import { useRemote } from './useRemote'
import { move, useWorkspace, type Start } from './useWorkspace'
import '../assets/workspace.css'

interface Props {
    lesson: Lesson
    start: Start
    audio: MediaStream[] | null
    details?: ReactNode
    remoteDevice?: boolean
    onClose?: () => void
}

const none: string[] = []

function LessonWorkspace(props: Props): React.JSX.Element {
    const { lesson, start, audio, details, remoteDevice, onClose } = props
    const id = lesson.lesson_id
    const local = start === 'first' || start === 'last'
    const state = useWorkspace(id, start)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [tool, setTool] = useState<Tool>('pen')
    const [color, setColor] = useState('#1d2736')
    const [size, setSize] = useState(5)
    const [tab, setTab] = useState('Images')
    const [showConnect, setShowConnect] = useState(false)
    const [closing, setClosing] = useState(false)
    const { cache, version } = useImageCache(id, state.data?.images ?? none)
    const recorder = useRecorder(id, canvasRef, audio, Boolean(state.board))

    const place = (name: string): void => {
        const boardId = state.current.current
        const insert = (width: number, height: number): void => {
            const scale = Math.min(1, (BOARD_WIDTH * 0.6) / width, (BOARD_HEIGHT * 0.6) / height)
            state.changeItems(boardId, (items) => [
                ...items,
                {
                    id: newId(),
                    type: 'image',
                    file: name,
                    x: (BOARD_WIDTH - width * scale) / 2,
                    y: (BOARD_HEIGHT - height * scale) / 2,
                    width: width * scale,
                    height: height * scale
                }
            ])
            setTool('move')
        }
        const loaded = cache.get(name)

        if (loaded?.naturalWidth) {
            insert(loaded.naturalWidth, loaded.naturalHeight)
            return
        }

        void window.api.images.read(id, name).then((source) => {
            const image = new Image()
            image.onload = () => insert(image.naturalWidth || 600, image.naturalHeight || 400)
            image.src = source
        })
    }

    const addImages = (names: string[]): void => {
        state.setImages((images) => [...images, ...names.filter((name) => !images.includes(name))])
        if (session.teaching) names.forEach(place)
    }

    const images = useImageActions(id, addImages)

    const remote = useRemote(id, state.board, (action) => {
        if (action.type === 'stroke') {
            state.changeItems(action.boardId, (items) => [...items, action.stroke])
        } else if (action.type === 'undo') {
            state.travel(action.boardId, 'undo')
        } else {
            state.setImages((images) => [...images, action.file])
            place(action.file)
        }
    })

    const close = async (): Promise<void> => {
        setClosing(true)
        await recorder.stop()
        await state.flush()
        await window.api.editor.stop()
        onClose?.()
    }

    const session = useSessionControls(
        Boolean(remoteDevice),
        {
            title: lesson.title,
            teaching: local,
            recording: recorder.recording,
            student: remote.session
        },
        (command) => {
            if (command === 'close') void close()
            else if (command === 'connect') void remote.connect()
            else if (command === 'disconnect') void remote.disconnect()
            else void window.api.editor.stop()
        }
    )

    const requestClose = (): void => {
        if (!remoteDevice) void close()
        else if (window.confirm('Close this lesson on the computer too?')) {
            void window.api.editor.command('close')
        }
    }

    const connect = (): void => {
        if (!remoteDevice) void remote.connect().then(setShowConnect)
        else {
            if (!session.student) void window.api.editor.command('connect')
            setShowConnect(true)
        }
    }

    const disconnect = (): void => {
        setShowConnect(false)
        if (remoteDevice) void window.api.editor.command('disconnect')
        else void remote.disconnect()
    }

    const showDetails = details && !session.teaching
    const tabs = showDetails ? ['Images', 'Links', 'Details'] : ['Images', 'Links']
    const error = state.error || recorder.error || remote.error

    return (
        <div className="workspace">
            <WorkspaceHeader
                lessonId={id}
                session={session}
                closing={closing}
                onClose={requestClose}
                onConnect={connect}
            />
            {error && <p className="error-message workspace-error">{error}</p>}
            {state.data && state.board ? (
                <div className="workspace-body">
                    <BoardStrip state={state} images={cache} version={version} />
                    <main className="board-area">
                        <Toolbar
                            tool={tool}
                            setTool={setTool}
                            color={color}
                            setColor={setColor}
                            size={size}
                            setSize={setSize}
                            undo={() => state.travel(state.current.current, 'undo')}
                            redo={() => state.travel(state.current.current, 'redo')}
                            clear={() => state.changeItems(state.current.current, () => [])}
                        />
                        <BoardCanvas
                            canvasRef={canvasRef}
                            board={state.board}
                            images={cache}
                            version={version}
                            tool={tool}
                            color={color}
                            size={size}
                            onChange={state.changeItems}
                        />
                    </main>
                    <aside className="side-panel">
                        <div className="tabs">
                            {tabs.map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    className={tab === name ? 'tool-button on' : 'tool-button'}
                                    onClick={() => setTab(name)}
                                >
                                    {name}
                                </button>
                            ))}
                        </div>
                        {tab === 'Images' && (
                            <ImagePanel
                                actions={images}
                                names={state.data.images}
                                cache={cache}
                                onPlace={place}
                                onMove={(from, to) =>
                                    state.setImages((images) => move(images, from, to))
                                }
                                onDelete={state.removeImage}
                                onGoogle={(query) => void window.api.images.search(id, query)}
                            />
                        )}
                        {tab === 'Links' && (
                            <LinksPanel links={state.data.links} onChange={state.setLinks} />
                        )}
                        {tab === 'Details' && showDetails && details}
                    </aside>
                </div>
            ) : (
                <p className="empty-state">{state.error ? '' : 'Opening lesson...'}</p>
            )}
            {showConnect && session.student && (
                <ConnectDialog
                    session={session.student}
                    onHide={() => setShowConnect(false)}
                    onDisconnect={disconnect}
                />
            )}
        </div>
    )
}

export default LessonWorkspace
