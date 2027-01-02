import { createWriteStream } from 'node:fs'
import { mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import yauzl from 'yauzl'
import yazl from 'yazl'

async function addDirectory(zip: yazl.ZipFile, directory: string, prefix: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true })

    if (entries.length === 0 && prefix) zip.addEmptyDirectory(prefix)

    for (const entry of entries) {
        const source = path.join(directory, entry.name)
        const name = prefix ? `${prefix}/${entry.name}` : entry.name

        if (entry.isDirectory()) await addDirectory(zip, source, name)
        else if (entry.isFile() && !entry.name.endsWith('.tmp')) zip.addFile(source, name)
    }
}

export async function zipDirectory(directory: string, destination: string): Promise<void> {
    const zip = new yazl.ZipFile()
    const written = new Promise<void>((resolve, reject) => {
        zip.on('error', reject)
        pipeline(zip.outputStream, createWriteStream(destination)).then(resolve, reject)
    })

    await addDirectory(zip, directory, '')
    zip.end()
    await written
}

export async function unzipToDirectory(source: string, destination: string): Promise<void> {
    await mkdir(destination, { recursive: true })
    const root = path.resolve(destination) + path.sep

    await new Promise<void>((resolve, reject) => {
        yauzl.open(source, { lazyEntries: true }, (openError, zip) => {
            if (openError || !zip) return reject(openError)

            const extract = async (entry: yauzl.Entry): Promise<void> => {
                const target = path.resolve(destination, entry.fileName)

                if (!target.startsWith(root)) throw new Error('The zip contains an unsafe path.')

                if (entry.fileName.endsWith('/')) {
                    await mkdir(target, { recursive: true })
                    return
                }

                await mkdir(path.dirname(target), { recursive: true })
                const stream = await new Promise<NodeJS.ReadableStream>((done, fail) => {
                    zip.openReadStream(entry, (error, result) =>
                        error || !result ? fail(error) : done(result)
                    )
                })
                await pipeline(stream, createWriteStream(target))
            }

            zip.on('error', reject)
            zip.on('end', () => resolve())
            zip.on('entry', (entry: yauzl.Entry) => {
                extract(entry).then(
                    () => zip.readEntry(),
                    (error) => {
                        zip.close()
                        reject(error)
                    }
                )
            })
            zip.readEntry()
        })
    })
}
