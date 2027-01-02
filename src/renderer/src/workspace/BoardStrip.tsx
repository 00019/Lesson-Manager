import { useEffect, useRef } from 'react'
import type { Board } from '../../../shared/types'
import { drawBoard, type ImageCache } from './drawBoard'
import type { WorkspaceState } from './useWorkspace'

function Thumbnail(props: {
    board: Board
    images: ImageCache
    version: number
}): React.JSX.Element {
    const ref = useRef<HTMLCanvasElement>(null)

    useEffect(() => {
        if (ref.current) drawBoard(ref.current, props.board, props.images)
    }, [props.board, props.images, props.version])

    return <canvas ref={ref} width={160} height={90} />
}

interface Props {
    state: WorkspaceState
    images: ImageCache
    version: number
}

function BoardStrip({ state, images, version }: Props): React.JSX.Element {
    const boards = state.data?.boards ?? []

    return (
        <nav className="board-strip" aria-label="Whiteboards">
            {boards.map((board, index) => (
                <div
                    key={board.id}
                    className={board.id === state.board?.id ? 'board-thumb on' : 'board-thumb'}
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData('board', String(index))}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                        const from = event.dataTransfer.getData('board')
                        if (from) state.moveBoard(Number(from), index)
                    }}
                >
                    <button
                        type="button"
                        className="thumb-open"
                        aria-label={`Whiteboard ${index + 1}`}
                        onClick={() => state.select(board.id)}
                    >
                        <Thumbnail board={board} images={images} version={version} />
                    </button>
                    <div className="thumb-actions">
                        <span>{index + 1}</span>
                        <button
                            type="button"
                            aria-label="Move up"
                            disabled={index === 0}
                            onClick={() => state.moveBoard(index, index - 1)}
                        >
                            ↑
                        </button>
                        <button
                            type="button"
                            aria-label="Move down"
                            disabled={index === boards.length - 1}
                            onClick={() => state.moveBoard(index, index + 1)}
                        >
                            ↓
                        </button>
                        <button
                            type="button"
                            disabled={boards.length === 1}
                            onClick={() => {
                                if (window.confirm(`Delete whiteboard ${index + 1}?`)) {
                                    state.removeBoard(board.id)
                                }
                            }}
                        >
                            Delete
                        </button>
                    </div>
                </div>
            ))}
            <button type="button" className="secondary-button" onClick={state.addBoard}>
                Add whiteboard
            </button>
        </nav>
    )
}

export default BoardStrip
