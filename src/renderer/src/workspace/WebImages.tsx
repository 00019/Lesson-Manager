import { useState } from 'react'
import type { WebImage } from '../../../shared/types'

interface Props {
    onAdd: (address: string) => Promise<boolean>
    onGoogle: (query: string) => void
}

function WebImages({ onAdd, onGoogle }: Props): React.JSX.Element {
    const [query, setQuery] = useState('')
    const [address, setAddress] = useState('')
    const [results, setResults] = useState<WebImage[]>([])
    const [status, setStatus] = useState('')

    const search = async (event: React.FormEvent): Promise<void> => {
        event.preventDefault()

        if (!query.trim()) return

        setStatus('Searching...')

        try {
            const found = await window.api.images.webSearch(query.trim())
            setResults(found)
            setStatus(found.length ? 'Select a result to add it.' : 'No images found.')
        } catch {
            setStatus('Image search is unavailable right now.')
        }
    }

    return (
        <div className="stack">
            <form className="inline-form" onSubmit={search}>
                <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search web images"
                />
                <button type="submit" className="secondary-button">
                    Search
                </button>
            </form>
            {status && <p className="form-description">{status}</p>}
            {results.length > 0 && (
                <>
                    <div className="image-grid web-results">
                        {results.map((image) => (
                            <button
                                key={image.url}
                                type="button"
                                className="thumb-open"
                                title={image.title}
                                onClick={() => void onAdd(image.url)}
                            >
                                <img src={image.url} alt={image.title} />
                            </button>
                        ))}
                    </div>
                    <button type="button" className="cancel-button" onClick={() => setResults([])}>
                        Close results
                    </button>
                </>
            )}
            <form
                className="inline-form"
                onSubmit={(event) => {
                    event.preventDefault()
                    void onAdd(address.trim()).then((added) => added && setAddress(''))
                }}
            >
                <input
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="Image address"
                    required
                />
                <button type="submit" className="secondary-button">
                    Add
                </button>
            </form>
            <button type="button" className="secondary-button" onClick={() => onGoogle(query)}>
                Open Google Images
            </button>
        </div>
    )
}

export default WebImages
