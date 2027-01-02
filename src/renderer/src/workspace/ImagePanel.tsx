import type { ImageCache } from './drawBoard'
import type { ImageActions } from './useImageActions'
import WebImages from './WebImages'

interface Props {
    actions: ImageActions
    names: string[]
    cache: ImageCache
    onPlace: (name: string) => void
    onMove: (from: number, to: number) => void
    onDelete: (name: string) => void
    onGoogle: (query: string) => void
}

function ImagePanel(props: Props): React.JSX.Element {
    return (
        <div className="panel-body">
            <button type="button" className="secondary-button" onClick={props.actions.pickFiles}>
                Add images from files
            </button>
            <WebImages onAdd={props.actions.addUrl} onGoogle={props.onGoogle} />
            {props.actions.error && <p className="error-message">{props.actions.error}</p>}
            <p className="form-description">
                You can also paste a copied image. Select one below to put it on the whiteboard.
            </p>
            <div className="image-grid">
                {props.names.map((name, index) => (
                    <div
                        key={name}
                        className="image-card"
                        draggable
                        onDragStart={(event) =>
                            event.dataTransfer.setData('image-index', String(index))
                        }
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                            const from = event.dataTransfer.getData('image-index')
                            if (from) props.onMove(Number(from), index)
                        }}
                    >
                        <button
                            type="button"
                            className="thumb-open"
                            aria-label={`Add image ${index + 1} to the board`}
                            onClick={() => props.onPlace(name)}
                        >
                            <img src={props.cache.get(name)?.src || undefined} alt="" />
                        </button>
                        <div className="thumb-actions">
                            <button
                                type="button"
                                aria-label="Move earlier"
                                disabled={index === 0}
                                onClick={() => props.onMove(index, index - 1)}
                            >
                                ↑
                            </button>
                            <button
                                type="button"
                                aria-label="Move later"
                                disabled={index === props.names.length - 1}
                                onClick={() => props.onMove(index, index + 1)}
                            >
                                ↓
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            'Delete this image? It will also be removed from every whiteboard.'
                                        )
                                    ) {
                                        props.onDelete(name)
                                    }
                                }}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default ImagePanel
