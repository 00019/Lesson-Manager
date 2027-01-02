const token = location.hash.slice(1)
const canvas = document.getElementById('board')
const context = canvas.getContext('2d')
const ink = document.createElement('canvas')
ink.width = canvas.width
ink.height = canvas.height
const inkContext = ink.getContext('2d')
const images = new Map()
const status = document.getElementById('status')
let board = null
let stroke = null
let erasing = false

function image(name) {
    if (!images.has(name)) {
        const element = new Image()
        element.onload = draw
        element.src = `/asset?token=${token}&name=${encodeURIComponent(name)}`
        images.set(name, element)
    }
    return images.get(name)
}

function paint(target, item) {
    target.globalCompositeOperation = item.erase ? 'destination-out' : 'source-over'
    target.strokeStyle = item.color
    target.lineWidth = item.width
    target.lineCap = 'round'
    target.lineJoin = 'round'
    target.beginPath()
    item.points.forEach((point, index) =>
        index ? target.lineTo(point.x, point.y) : target.moveTo(point.x, point.y)
    )
    if (item.points.length === 1) target.lineTo(item.points[0].x + 0.1, item.points[0].y)
    target.stroke()
}

function draw() {
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    if (!board) return
    for (const item of board.items) {
        if (item.type !== 'image') continue
        const element = image(item.file)
        if (element.naturalWidth) {
            context.drawImage(element, item.x, item.y, item.width, item.height)
        }
    }
    inkContext.clearRect(0, 0, ink.width, ink.height)
    board.items.filter((item) => item.type === 'stroke').forEach((item) => paint(inkContext, item))
    if (stroke) paint(inkContext, stroke)
    context.drawImage(ink, 0, 0)
}

function send(path, body, type) {
    return fetch(`${path}?token=${token}`, {
        method: 'POST',
        headers: { 'Content-Type': type },
        body
    }).then((response) => {
        if (!response.ok) status.textContent = 'Not sent. Try again.'
    })
}

function action(value) {
    return send('/action', JSON.stringify(value), 'application/json')
}

function position(event) {
    const box = canvas.getBoundingClientRect()
    return {
        x: ((event.clientX - box.left) / box.width) * canvas.width,
        y: ((event.clientY - box.top) / box.height) * canvas.height
    }
}

canvas.addEventListener('pointerdown', (event) => {
    if (!board || stroke) return
    canvas.setPointerCapture(event.pointerId)
    stroke = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        type: 'stroke',
        color: document.getElementById('color').value,
        width: erasing ? 40 : 5,
        erase: erasing,
        points: [position(event)],
        boardId: board.id
    }
    draw()
})

canvas.addEventListener('pointermove', (event) => {
    if (!stroke) return
    stroke.points.push(position(event))
    draw()
})

function finish() {
    if (!stroke) return
    const { boardId, ...item } = stroke
    stroke = null
    if (board.id === boardId) board.items.push(item)
    action({ type: 'stroke', boardId, stroke: item })
    draw()
}

canvas.addEventListener('pointerup', finish)
canvas.addEventListener('pointercancel', finish)

for (const id of ['pen', 'eraser']) {
    document.getElementById(id).onclick = () => {
        erasing = id === 'eraser'
        document.getElementById('pen').classList.toggle('on', !erasing)
        document.getElementById('eraser').classList.toggle('on', erasing)
    }
}

document.getElementById('undo').onclick = () => board && action({ type: 'undo', boardId: board.id })

document.getElementById('photo').onchange = (event) => {
    const file = event.target.files[0]
    if (file) send('/upload', file, file.type)
    event.target.value = ''
}

const events = new EventSource(`/events?token=${token}`)
events.onmessage = (event) => {
    board = JSON.parse(event.data)
    status.textContent = 'Connected'
    draw()
}
events.onerror = () => {
    status.textContent = 'Disconnected'
}
