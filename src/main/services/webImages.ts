import { lookup } from 'node:dns/promises'
import { BlockList } from 'node:net'
import type { WebImage } from '../../shared/types'

const agent = 'LessonManager/1.0 (desktop lesson planner)'
const privateAddresses = new BlockList()

for (const [network, prefix] of [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.168.0.0', 16]
] as const) {
    privateAddresses.addSubnet(network, prefix)
}

privateAddresses.addAddress('::1', 'ipv6')
privateAddresses.addSubnet('fc00::', 7, 'ipv6')
privateAddresses.addSubnet('fe80::', 10, 'ipv6')

interface CommonsPage {
    title: string
    index: number
    imageinfo?: { thumburl?: string; mime: string }[]
}

export async function searchWebImages(query: string): Promise<WebImage[]> {
    const url = new URL('https://commons.wikimedia.org/w/api.php')
    url.search = new URLSearchParams({
        action: 'query',
        format: 'json',
        generator: 'search',
        gsrsearch: `filetype:bitmap|drawing ${query}`,
        gsrnamespace: '6',
        gsrlimit: '20',
        prop: 'imageinfo',
        iiprop: 'url|mime',
        iiurlwidth: '960'
    }).toString()

    const response = await fetch(url, { headers: { 'User-Agent': agent } })

    if (!response.ok) throw new Error('Image search is unavailable right now.')

    const body = (await response.json()) as { query?: { pages: Record<string, CommonsPage> } }

    return Object.values(body.query?.pages ?? {})
        .sort((first, second) => first.index - second.index)
        .flatMap((page) => {
            const source = page.imageinfo?.[0]?.thumburl
            return source ? [{ title: page.title.replace(/^File:/, ''), url: source }] : []
        })
}

async function assertPublicAddress(url: URL): Promise<void> {
    if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Enter an image address that starts with http or https.')
    }

    const host = url.hostname.replace(/^\[|\]$/g, '')

    for (const entry of await lookup(host, { all: true })) {
        if (privateAddresses.check(entry.address, entry.family === 6 ? 'ipv6' : 'ipv4')) {
            throw new Error('That address is not on the public web.')
        }
    }
}

export async function downloadWebImage(address: string): Promise<{ data: Buffer; type: string }> {
    let url = new URL(address)

    for (let redirects = 0; redirects < 5; redirects += 1) {
        await assertPublicAddress(url)

        const response = await fetch(url, {
            redirect: 'manual',
            headers: { 'User-Agent': agent }
        })
        const location = response.headers.get('location')

        if (response.status >= 300 && response.status < 400 && location) {
            url = new URL(location, url)
            continue
        }

        if (!response.ok) throw new Error('The website refused the download.')

        if (Number(response.headers.get('content-length')) > 30 * 1024 * 1024) {
            throw new Error('Images must be smaller than 30 MB.')
        }

        return {
            data: Buffer.from(await response.arrayBuffer()),
            type: response.headers.get('content-type') ?? ''
        }
    }

    throw new Error('The address redirected too many times.')
}
