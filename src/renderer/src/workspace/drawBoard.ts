import { BOARD_HEIGHT, BOARD_WIDTH, type Board, type Stroke } from '../../../shared/types'

export type ImageCache = Map<string, HTMLImageElement>

const ink = document.createElement('canvas')
ink.width = BOARD_WIDTH
ink.height = BOARD_HEIGHT

function paintStroke(context: CanvasRenderingContext2D, stroke: Stroke): void {
    context.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over'
    context.strokeStyle = stroke.color
    context.lineWidth = stroke.width
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    stroke.points.forEach((point, index) => {
        if (index) context.lineTo(point.x, point.y)
        else context.moveTo(point.x, point.y)
    })
    if (stroke.points.length === 1) {
        context.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y)
    }
    context.stroke()
}

export function drawBoard(
    canvas: HTMLCanvasElement,
    board: Board,
    images: ImageCache,
    pending?: Stroke | null
): void {
    const context = canvas.getContext('2d')
    const inkContext = ink.getContext('2d')

    if (!context || !inkContext) return

    context.setTransform(canvas.width / BOARD_WIDTH, 0, 0, canvas.height / BOARD_HEIGHT, 0, 0)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT)
    inkContext.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT)

    for (const item of board.items) {
        if (item.type === 'stroke') {
            paintStroke(inkContext, item)
            continue
        }

        const image = images.get(item.file)

        if (image?.naturalWidth) {
            context.drawImage(image, item.x, item.y, item.width, item.height)
        }
    }

    if (pending) paintStroke(inkContext, pending)

    context.drawImage(ink, 0, 0)
}
