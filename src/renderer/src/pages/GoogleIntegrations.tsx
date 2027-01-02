import type { Connection, Service } from './settingsTypes'

interface GoogleIntegrationsProps {
    googleClientId: string
    setGoogleClientId: (value: string) => void
    googleClientIdConfigured: boolean
    googleClientSecret: string
    setGoogleClientSecret: (value: string) => void
    googleClientSecretConfigured: boolean
    secureStorageAvailable: boolean
    savingGoogleCredentials: boolean
    saveGoogleCredentials: () => void
    drive: Connection
    gmail: Connection
    busyService: Service | null
    connect: (service: Service) => void
    testConnection: (service: Service) => void
    disconnect: (service: Service) => void
}

function GoogleIntegrations({
    googleClientId,
    setGoogleClientId,
    googleClientIdConfigured,
    googleClientSecret,
    setGoogleClientSecret,
    googleClientSecretConfigured,
    secureStorageAvailable,
    savingGoogleCredentials,
    saveGoogleCredentials,
    drive,
    gmail,
    busyService,
    connect,
    testConnection,
    disconnect
}: GoogleIntegrationsProps): React.JSX.Element {
    const renderConnection = (service: Service, connection: Connection): React.JSX.Element => {
        const label = service === 'drive' ? 'Google Drive' : 'Gmail'
        const busy = busyService === service

        return (
            <section className="settings-card" key={service}>
                <div className="settings-card-header">
                    <div>
                        <h2>{label}</h2>
                        <p>
                            {service === 'drive'
                                ? 'Connect to store and retrieve archived lesson files.'
                                : 'Connect to email lesson materials to students.'}
                        </p>
                    </div>

                    <span
                        className={`connection-status ${connection.connected ? 'connected' : ''}`}
                    >
                        {connection.connected ? 'Connected' : 'Not connected'}
                    </span>
                </div>

                {connection.connected && <p className="connected-account">{connection.email}</p>}

                <div className="settings-actions">
                    {!connection.connected ? (
                        <button
                            className="primary-button"
                            type="button"
                            disabled={
                                busy ||
                                !googleClientIdConfigured ||
                                !googleClientSecretConfigured ||
                                !secureStorageAvailable
                            }
                            onClick={() => connect(service)}
                        >
                            {busy ? 'Connecting...' : `Connect ${label}`}
                        </button>
                    ) : (
                        <>
                            <button
                                className="secondary-button"
                                type="button"
                                disabled={busy}
                                onClick={() => testConnection(service)}
                            >
                                {busy ? 'Testing...' : 'Test connection'}
                            </button>

                            <button
                                className="delete-button"
                                type="button"
                                disabled={busy}
                                onClick={() => disconnect(service)}
                            >
                                Disconnect
                            </button>
                        </>
                    )}
                </div>
            </section>
        )
    }

    return (
        <section className="settings-section">
            <h2>Google integrations</h2>

            <p className="settings-description">
                Connect your Google account to enable Drive archiving and Gmail sending.
            </p>

            <div className="settings-card">
                <h3>Google OAuth Credentials</h3>

                <p>
                    Save your Google Cloud Desktop application's credentials once. Both Drive and
                    Gmail will use these credentials.
                </p>

                <label htmlFor="google-client-id">OAuth Client ID</label>

                <input
                    id="google-client-id"
                    type="password"
                    value={googleClientId}
                    onChange={(event) => setGoogleClientId(event.target.value)}
                    placeholder={
                        googleClientIdConfigured
                            ? 'Already saved. Enter a new value to replace it.'
                            : 'Paste your Google OAuth Client ID'
                    }
                    autoComplete="new-password"
                />

                <label htmlFor="google-client-secret">OAuth Client Secret</label>

                <input
                    id="google-client-secret"
                    type="password"
                    value={googleClientSecret}
                    onChange={(event) => setGoogleClientSecret(event.target.value)}
                    placeholder={
                        googleClientSecretConfigured
                            ? 'Already saved. Leave blank to keep the existing value.'
                            : 'Enter your Google OAuth Client Secret'
                    }
                    autoComplete="new-password"
                />

                <p className="settings-note">
                    The Client ID is required when saving. If a Client Secret is already saved,
                    leave its field blank to keep it. Both fields clear after a successful save.
                </p>

                <button
                    className="primary-button"
                    type="button"
                    disabled={
                        savingGoogleCredentials ||
                        !googleClientId.trim() ||
                        (!googleClientSecret.trim() && !googleClientSecretConfigured) ||
                        !secureStorageAvailable
                    }
                    onClick={() => saveGoogleCredentials()}
                >
                    {savingGoogleCredentials ? 'Saving credentials...' : 'Save Google credentials'}
                </button>
            </div>

            {renderConnection('drive', drive)}
            {renderConnection('gmail', gmail)}

            <p className="settings-note">
                Drive and Gmail are authorized separately. You can connect different Google accounts
                to each service.
            </p>
        </section>
    )
}

export default GoogleIntegrations
