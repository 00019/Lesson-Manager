import { useState } from 'react'

function CopyButton({ text }: { text: string }): React.JSX.Element {
    const [label, setLabel] = useState('Copy link')

    return (
        <button
            type="button"
            className="secondary-button"
            onClick={() =>
                void navigator.clipboard.writeText(text).then(
                    () => setLabel('Copied'),
                    () => setLabel('Copy failed')
                )
            }
        >
            {label}
        </button>
    )
}

export default CopyButton
