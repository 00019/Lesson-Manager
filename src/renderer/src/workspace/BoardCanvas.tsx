import { newId } from './newId'
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import {
    BOARD_HEIGHT,
    BOARD_WIDTH,
    type Board,
    type BoardImage,
    type BoardItem,
    type Point,
    type Stroke
} from '../../../shared/types'
import { drawBoard, type ImageCache } from './drawBoard'

export type Tool = 'pen' | 'eraser' | 'move'

interface Props {
    canvasRef: RefObject<HTMLCanvasElement | null>
    board: Board
    images: ImageCache
    version: number
    tool: Tool
    color: string
    size: number
    onChange: (boardId: string, change: (items: BoardItem[]) => BoardItem[]) => void
}

interface Drag {
    start: Point
    original: BoardImage
    resize: boolean
}

function BoardCanvas(props: Props): React.JSX.Element {
    const { canvasRef, board, images, version, tool, color, size, onChange } = props
    const stroke = useRef<{ boardId: string; value: Stroke } | null>(null)
    const drag = useRef<Drag | null>(null)
    const [selected, setSelected] = useState<BoardImage | null>(null)

    const active =
        tool === 'move' && board.items.some((item) => item.id === selected?.id) ? selected : null

    const renderRef = useRef<() => void>(() => undefined)

    const render = (): void => renderRef.current()

    useEffect(() => {
        renderRef.current = () => {
            const canvas = canvasRef.current

            if (!canvas) return

            const items = board.items.map((item) => (item.id === active?.id ? active : item))
            const pending = stroke.current?.boardId === board.id ? stroke.current.value : null
            drawBoard(canvas, { ...board, items }, images, pending)
        }
        renderRef.current()
    }, [canvasRef, board, images, version, active])

    useEffect(() => {
        const timer = window.setInterval(() => renderRef.current(), 200)
        return () => window.clearInterval(timer)
    }, [])

    const position = (event: PointerEvent): Point => {
        const box = event.currentTarget.getBoundingClientRect()
        return {
            x: ((event.clientX - box.left) / box.width) * BOARD_WIDTH,
            y: ((event.clientY - box.top) / box.height) * BOARD_HEIGHT
        }
    }

    const down = (event: PointerEvent): void => {
        if (event.button !== 0 || stroke.current) return

        event.currentTarget.setPointerCapture(event.pointerId)
        const point = position(event)

        if (tool === 'move') {
            const near = (image: BoardImage): boolean =>
                Math.abs(point.x - image.x - image.width) < 30 &&
                Math.abs(point.y - image.y - image.height) < 30
            const hit =
                active && near(active)
                    ? active
                    : board.items.findLast(
                          (item): item is BoardImage =>
                              item.type === 'image' &&
                              point.x >= item.x &&
                              point.x <= item.x + item.width &&
                              point.y >= item.y &&
                              point.y <= item.y + item.height
                      )
            setSelected(hit ?? null)
            drag.current = hit ? { start: point, original: hit, resize: near(hit) } : null
            return
        }

        stroke.current = {
            boardId: board.id,
            value: {
                id: newId(),
                type: 'stroke',
                color,
                width: tool === 'eraser' ? size * 6 : size,
                erase: tool === 'eraser',
                points: [point]
            }
        }
        render()
    }

    const moved = (event: PointerEvent): void => {
        const point = position(event)

        if (stroke.current) {
            stroke.current.value.points.push(point)
            render()
            return
        }

        if (!drag.current) return

        const { original, start, resize } = drag.current
        const dx = point.x - start.x
        const scale = Math.max(40, original.width + dx) / original.width

        setSelected(
            resize
                ? { ...original, width: original.width * scale, height: original.height * scale }
                : { ...original, x: original.x + dx, y: original.y + point.y - start.y }
        )
    }

    const up = (): void => {
        if (stroke.current) {
            const { boardId, value } = stroke.current
            stroke.current = null
            onChange(boardId, (items) => [...items, value])
        } else if (drag.current && active) {
            onChange(board.id, (items) =>
                items.map((item) => (item.id === active.id ? active : item))
            )
        }

        drag.current = null
    }

    return (
        <div className="board-frame">
            <canvas
                ref={canvasRef}
                width={BOARD_WIDTH}
                height={BOARD_HEIGHT}
                className={`board-canvas tool-${tool}`}
                onPointerDown={down}
                onPointerMove={moved}
                onPointerUp={up}
                onPointerCancel={up}
            />
            {active && (
                <div
                    className="selection-box"
                    style={{
                        left: `${(active.x / BOARD_WIDTH) * 100}%`,
                        top: `${(active.y / BOARD_HEIGHT) * 100}%`,
                        width: `${(active.width / BOARD_WIDTH) * 100}%`,
                        height: `${(active.height / BOARD_HEIGHT) * 100}%`
                    }}
                >
                    <button
                        type="button"
                        className="delete-button"
                        onClick={() => {
                            onChange(board.id, (items) =>
                                items.filter((item) => item.id !== active.id)
                            )
                            setSelected(null)
                        }}
                    >
                        Remove from board
                    </button>
                </div>
            )}
        </div>
    )
}

export default BoardCanvas
