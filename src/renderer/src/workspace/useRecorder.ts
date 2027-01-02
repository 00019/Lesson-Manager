import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

const formats = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp8,opus',
    'video/webm'
]

export function useRecorder(
    lessonId: number,
    canvasRef: RefObject<HTMLCanvasElement | null>,
    audio: MediaStream[] | null,
    ready: boolean
): { recording: boolean; error: string; stop: () => Promise<void> } {
    const stopper = useRef<(() => Promise<void>) | null>(null)
    const [recording, setRecording] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        if (!audio || !ready) return

        const begin = async (): Promise<void> => {
            const canvas = canvasRef.current!
            const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format))!
            const extension = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'
            const stream = canvas.captureStream(15)
            const sources = audio.flatMap((source) => source.getAudioTracks())
            const context = sources.length ? new AudioContext() : null

            if (context) {
                const destination = context.createMediaStreamDestination()
                for (const track of sources) {
                    context.createMediaStreamSource(new MediaStream([track])).connect(destination)
                }
                stream.addTrack(destination.stream.getAudioTracks()[0])
                await context.resume()
            }

            const id = await window.api.recording.begin(lessonId, extension)
            const recorder = new MediaRecorder(stream, { mimeType })
            let queue: Promise<unknown> = Promise.resolve()

            recorder.ondataavailable = (event) => {
                queue = queue
                    .then(async () =>
                        window.api.recording.append(id, await event.data.arrayBuffer())
                    )
                    .catch(() => setError('Part of the recording could not be saved.'))
            }

            const finished = new Promise<void>((resolve) => {
                recorder.onstop = () => resolve()
            })

            recorder.start(1000)
            setRecording(true)

            stopper.current = async () => {
                stopper.current = null
                if (recorder.state !== 'inactive') recorder.stop()
                await finished
                await queue
                await window.api.recording.end(id)
                for (const source of [stream, ...audio]) {
                    source.getTracks().forEach((track) => track.stop())
                }
                await context?.close()
                setRecording(false)
            }
        }

        const timer = window.setTimeout(() => {
            begin().catch(() => setError('Recording could not start. The lesson is not recorded.'))
        }, 0)

        return () => {
            window.clearTimeout(timer)
            void stopper.current?.()
        }
    }, [lessonId, canvasRef, audio, ready])

    const stop = useCallback(async () => stopper.current?.(), [])

    return { recording, error, stop }
}
