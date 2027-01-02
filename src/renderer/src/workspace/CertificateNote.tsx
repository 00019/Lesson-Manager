function CertificateNote({ fingerprint }: { fingerprint: string }): React.JSX.Element {
    return (
        <details>
            <summary>The other device shows a security warning</summary>
            <p>
                This is expected, because this computer signs its own certificate. To check that you
                reached this computer, view the certificate on the other device and compare its
                SHA-256 fingerprint with this one. Then choose to continue.
            </p>
            <p className="settings-path">{fingerprint}</p>
        </details>
    )
}

export default CertificateNote
