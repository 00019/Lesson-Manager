import { useEffect, useState } from 'react'

import GoogleIntegrations from './GoogleIntegrations'
import { errorMessage } from './lessons/errorMessage'
import type { Connection, Service, SettingsData } from './settingsTypes'

function Settings(): React.JSX.Element {
    const [preferences, setPreferences] = useState<Record<string, string>>({})

    const [googleClientId, setGoogleClientId] = useState('')
    const [googleClientIdConfigured, setGoogleClientIdConfigured] = useState(false)

    const [googleClientSecret, setGoogleClientSecret] = useState('')
    const [googleClientSecretConfigured, setGoogleClientSecretConfigured] = useState(false)

    const [savingGoogleCredentials, setSavingGoogleCredentials] = useState(false)

    const [drive, setDrive] = useState<Connection>({
        connected: false,
        email: ''
    })

    const [gmail, setGmail] = useState<Connection>({
        connected: false,
        email: ''
    })

    const [secureStorageAvailable, setSecureStorageAvailable] = useState(false)

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [busyService, setBusyService] = useState<Service | null>(null)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')

    const loadSettings = async (): Promise<void> => {
        try {
            const result: SettingsData = await window.api.settings.get()

            setPreferences(result.preferences)

            setGoogleClientIdConfigured(result.googleClientIdConfigured)

            setGoogleClientSecretConfigured(result.googleClientSecretConfigured)

            setDrive(result.drive)
            setGmail(result.gmail)
            setSecureStorageAvailable(result.secureStorageAvailable ?? false)
        } catch {
            setError('Could not load settings.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        void loadSettings()
    }, [])

    useEffect(() => {
        if (preferences.theme) {
            document.documentElement.dataset.theme = preferences.theme
        }
    }, [preferences.theme])

    const updatePreference = (key: string, value: string): void => {
        setPreferences((previous) => ({
            ...previous,
            [key]: value
        }))
    }

    const saveSettings = async (): Promise<void> => {
        setSaving(true)
        setError('')
        setMessage('')

        try {
            const saved = await window.api.settings.save(preferences)
            setPreferences(saved)
            setMessage('Settings saved.')
        } catch {
            setError('Could not save settings.')
        } finally {
            setSaving(false)
        }
    }

    const saveGoogleCredentials = async (): Promise<void> => {
        setSavingGoogleCredentials(true)
        setError('')
        setMessage('')

        try {
            const result = await window.api.google.saveCredentials(
                googleClientId,
                googleClientSecret
            )

            setGoogleClientId('')
            setGoogleClientSecret('')

            setGoogleClientIdConfigured(result.googleClientIdConfigured)
            setGoogleClientSecretConfigured(result.googleClientSecretConfigured)

            setMessage('Google credentials saved securely.')
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not save Google credentials.')
        } finally {
            setSavingGoogleCredentials(false)
        }
    }

    const connect = async (service: Service): Promise<void> => {
        setBusyService(service)
        setError('')
        setMessage('')

        try {
            const result = await window.api.google.connect(service)

            const connection: Connection = {
                connected: true,
                email: result.email
            }

            if (service === 'drive') {
                setDrive(connection)
            } else {
                setGmail(connection)
            }

            setMessage(
                `${service === 'drive' ? 'Google Drive' : 'Gmail'} connected: ${result.email}`
            )
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Google connection failed.')
        } finally {
            setBusyService(null)
        }
    }

    const testConnection = async (service: Service): Promise<void> => {
        setBusyService(service)
        setError('')
        setMessage('')

        try {
            const result = await window.api.google.test(service)
            setMessage(result.message)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Connection test failed.')
        } finally {
            setBusyService(null)
        }
    }

    const disconnect = async (service: Service): Promise<void> => {
        const confirmed = window.confirm(
            `Disconnect ${service === 'drive' ? 'Google Drive' : 'Gmail'}?`
        )

        if (!confirmed) return

        setBusyService(service)
        setError('')
        setMessage('')

        try {
            await window.api.google.disconnect(service)

            if (service === 'drive') {
                setDrive({ connected: false, email: '' })
            } else {
                setGmail({ connected: false, email: '' })
            }

            setMessage('Google account disconnected.')
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not disconnect account.')
        } finally {
            setBusyService(null)
        }
    }

    const exportDatabase = async (): Promise<void> => {
        setError('')
        setMessage('')

        try {
            const exported = await window.api.settings.exportDatabase()

            if (exported) {
                setMessage('Database exported successfully.')
            }
        } catch {
            setError('Could not export the database.')
        }
    }

    const exportBackup = async (): Promise<void> => {
        setError('')
        setMessage('')

        try {
            if (await window.api.settings.exportBackup()) {
                setMessage('Full backup saved.')
            }
        } catch (err) {
            setError(errorMessage(err))
        }
    }

    if (loading) {
        return (
            <main className="main-content">
                <p className="empty-state">Loading settings...</p>
            </main>
        )
    }

    return (
        <main className="main-content">
            <header className="page-header">
                <div>
                    <h1>Settings</h1>
                    <p>Manage integrations, storage, and application preferences.</p>
                </div>
            </header>

            {error && <p className="error-message">{error}</p>}
            {message && <p className="settings-success">{message}</p>}

            <div className="settings-layout">
                <GoogleIntegrations
                    googleClientId={googleClientId}
                    setGoogleClientId={setGoogleClientId}
                    googleClientIdConfigured={googleClientIdConfigured}
                    googleClientSecret={googleClientSecret}
                    setGoogleClientSecret={setGoogleClientSecret}
                    googleClientSecretConfigured={googleClientSecretConfigured}
                    secureStorageAvailable={secureStorageAvailable}
                    savingGoogleCredentials={savingGoogleCredentials}
                    saveGoogleCredentials={() => void saveGoogleCredentials()}
                    drive={drive}
                    gmail={gmail}
                    busyService={busyService}
                    connect={(service) => void connect(service)}
                    testConnection={(service) => void testConnection(service)}
                    disconnect={(service) => void disconnect(service)}
                />

                <section className="settings-section">
                    <h2>About you</h2>

                    <div className="settings-card">
                        <label htmlFor="your-name">Your name</label>
                        <input
                            id="your-name"
                            value={preferences.yourName ?? ''}
                            onChange={(event) => updatePreference('yourName', event.target.value)}
                            placeholder="Used to sign lesson emails"
                        />
                        <p>Select Save settings to keep your change.</p>
                    </div>
                </section>

                <section className="settings-section">
                    <h2>Lesson management</h2>

                    <div className="settings-card">
                        <p>
                            Lessons are identified internally by their database ID. Lesson files are
                            stored in the app's private data directory and are not browsable from
                            the application. Lesson export is a separate operation from internal
                            storage.
                        </p>

                        <label className="settings-toggle">
                            <input
                                type="checkbox"
                                checked={preferences.confirmArchive !== 'false'}
                                onChange={(event) =>
                                    updatePreference('confirmArchive', String(event.target.checked))
                                }
                            />
                            Confirm before archiving lessons
                        </label>

                        <label className="settings-toggle">
                            <input
                                type="checkbox"
                                checked={preferences.confirmDelete !== 'false'}
                                onChange={(event) =>
                                    updatePreference('confirmDelete', String(event.target.checked))
                                }
                            />
                            Confirm before deleting records
                        </label>
                    </div>
                </section>

                <section className="settings-section">
                    <h2>Application</h2>

                    <div className="settings-card">
                        <label htmlFor="theme">Appearance</label>

                        <select
                            id="theme"
                            value={preferences.theme ?? 'system'}
                            onChange={(event) => updatePreference('theme', event.target.value)}
                        >
                            <option value="system">System default</option>
                            <option value="light">Light</option>
                            <option value="dark">Dark</option>
                        </select>

                        <label className="settings-toggle">
                            <input
                                type="checkbox"
                                checked={preferences.launchAtStartup === 'true'}
                                onChange={(event) =>
                                    updatePreference(
                                        'launchAtStartup',
                                        String(event.target.checked)
                                    )
                                }
                            />
                            Launch when I log in
                        </label>
                    </div>
                </section>

                <section className="settings-section">
                    <h2>Data and storage</h2>

                    <div className="settings-card">
                        <h3>Database</h3>

                        <p>
                            Your database is stored in the app's private data directory. Export a
                            backup when you need a separate copy.
                        </p>

                        <button
                            className="secondary-button"
                            type="button"
                            onClick={() => void exportDatabase()}
                        >
                            Export database backup
                        </button>

                        <h3>Full backup</h3>

                        <p>
                            Saves the database and all lesson files on this computer to a new
                            folder. Archived lessons stay in Google Drive.
                        </p>

                        <button
                            className="secondary-button"
                            type="button"
                            onClick={() => void exportBackup()}
                        >
                            Export full backup
                        </button>
                    </div>
                </section>

                <section className="settings-section">
                    <h2>Security</h2>

                    <div className="settings-card">
                        <p>
                            Google refresh tokens and the OAuth Client Secret are encrypted using
                            Electron's secure storage and are only accessed by the main process.
                        </p>

                        <p className="settings-note">
                            Secure storage: {secureStorageAvailable ? 'Available' : 'Unavailable'}
                        </p>

                        {!secureStorageAvailable && (
                            <p className="error-message">
                                Google account connections are disabled until secure storage is
                                available.
                            </p>
                        )}
                    </div>
                </section>
            </div>

            <div className="settings-save-bar">
                <button
                    className="primary-button"
                    type="button"
                    disabled={saving}
                    onClick={() => void saveSettings()}
                >
                    {saving ? 'Saving...' : 'Save settings'}
                </button>
            </div>
        </main>
    )
}

export default Settings
