import { useEffect, useState } from 'react'
import type { ImageCache } from './drawBoard'

export function useImageCache(
    lessonId: number,
    names: string[]
): { cache: ImageCache; version: number } {
    const [cache] = useState<ImageCache>(() => new Map())
    const [version, setVersion] = useState(0)

    useEffect(() => {
        for (const name of names) {
            if (cache.has(name)) continue

            const image = new Image()
            image.onload = () => setVersion((previous) => previous + 1)
            cache.set(name, image)
            window.api.images.read(lessonId, name).then(
                (data) => (image.src = data),
                () => cache.delete(name)
            )
        }
    }, [lessonId, names, cache])

    return { cache, version }
}
