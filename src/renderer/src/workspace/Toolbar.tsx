import type { Tool } from './BoardCanvas'

interface Props {
    tool: Tool
    setTool: (tool: Tool) => void
    color: string
    setColor: (color: string) => void
    size: number
    setSize: (size: number) => void
    undo: () => void
    redo: () => void
    clear: () => void
}

const colors = ['#1d2736', '#c93c3c', '#2563b8', '#27834a', '#e08a00']
const tools: [Tool, string][] = [
    ['pen', 'Pen'],
    ['eraser', 'Eraser'],
    ['move', 'Move images']
]

function Toolbar(props: Props): React.JSX.Element {
    return (
        <div className="toolbar">
            {tools.map(([value, label]) => (
                <button
                    key={value}
                    type="button"
                    className={props.tool === value ? 'tool-button on' : 'tool-button'}
                    onClick={() => props.setTool(value)}
                >
                    {label}
                </button>
            ))}
            {colors.map((color) => (
                <button
                    key={color}
                    type="button"
                    aria-label={`Pen color ${color}`}
                    className={props.color === color ? 'swatch on' : 'swatch'}
                    style={{ background: color }}
                    onClick={() => {
                        props.setColor(color)
                        props.setTool('pen')
                    }}
                />
            ))}
            <input
                type="color"
                className="color-picker"
                aria-label="Custom pen color"
                value={props.color}
                onChange={(event) => {
                    props.setColor(event.target.value)
                    props.setTool('pen')
                }}
            />
            <input
                type="range"
                min="2"
                max="24"
                aria-label="Line thickness"
                value={props.size}
                onChange={(event) => props.setSize(Number(event.target.value))}
            />
            <button type="button" className="secondary-button" onClick={props.undo}>
                Undo
            </button>
            <button type="button" className="secondary-button" onClick={props.redo}>
                Redo
            </button>
            <button type="button" className="secondary-button" onClick={props.clear}>
                Clear board
            </button>
        </div>
    )
}

export default Toolbar
