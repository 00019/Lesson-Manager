import { newId } from './newId'
import { useState } from 'react'
import type { LessonLink } from '../../../shared/types'

interface Props {
    links: LessonLink[]
    onChange: (links: LessonLink[]) => void
}

function normalize(value: string): string | null {
    const text = value.trim()

    try {
        const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`)
        return ['http:', 'https:'].includes(url.protocol) ? url.href : null
    } catch {
        return null
    }
}

function LinksPanel({ links, onChange }: Props): React.JSX.Element {
    const [editingId, setEditingId] = useState('')
    const [title, setTitle] = useState('')
    const [url, setUrl] = useState('')
    const [error, setError] = useState('')

    const reset = (): void => {
        setEditingId('')
        setTitle('')
        setUrl('')
        setError('')
    }

    const save = (event: React.FormEvent): void => {
        event.preventDefault()
        const address = normalize(url)

        if (!address) {
            setError('Enter a web address, such as example.com.')
            return
        }

        const link = {
            id: editingId || newId(),
            title: title.trim() || address,
            url: address
        }
        onChange(
            editingId
                ? links.map((entry) => (entry.id === editingId ? link : entry))
                : [...links, link]
        )
        reset()
    }

    return (
        <div className="panel-body">
            {links.map((link) => (
                <div className="link-row" key={link.id}>
                    <a href={link.url} target="_blank" rel="noreferrer">
                        {link.title}
                    </a>
                    <div className="settings-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() => {
                                setEditingId(link.id)
                                setTitle(link.title)
                                setUrl(link.url)
                            }}
                        >
                            Edit
                        </button>
                        <button
                            type="button"
                            className="delete-button"
                            onClick={() => {
                                onChange(links.filter((entry) => entry.id !== link.id))
                                reset()
                            }}
                        >
                            Delete
                        </button>
                    </div>
                </div>
            ))}
            <form className="stack" onSubmit={save}>
                <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Link name (optional)"
                />
                <input
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder="Web address"
                />
                {error && <p className="error-message">{error}</p>}
                <button type="submit" className="secondary-button">
                    {editingId ? 'Save link' : 'Add link'}
                </button>
                {editingId && (
                    <button type="button" className="cancel-button" onClick={reset}>
                        Cancel
                    </button>
                )}
            </form>
        </div>
    )
}

export default LinksPanel
