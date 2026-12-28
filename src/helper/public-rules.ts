import { isMap, isScalar, isSeq, parseDocument } from 'yaml'
const template =
  'https://raw.githubusercontent.com/dorian6996/Mihomo-HWID-Subscription/main/template.yaml'

export function readableSource(value: string) {
  const url = value.replace(
    /^https:\/\/github\.com\/([^/]+\/[^/]+)\/raw\/(?:refs\/heads\/)?/,
    'https://raw.githubusercontent.com/$1/',
  )
  if (!url.startsWith('https://raw.githubusercontent.com/')) throw Error()
  if (url.includes('/PentiumB/CDN-RuleSet/'))
    return url.replace('/release/', '/source/').replace(/\.mrs$/, '.lst')
  return url
    .replace('/mrs-parsed-data/main/block/', '/mrs-parsed-data/main/block/yaml/')
    .replace(/\.mrs$/, '.yaml')
}

// Public template only. Never send the controller's Authorization header to a list host.
async function read(url: string, signal: AbortSignal) {
  const res = await fetch(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  })
  if (!res.ok || Number(res.headers.get('content-length')) > 4_000_000) throw Error()
  const text = await res.text()
  if (text.length > 4_000_000) throw Error()
  return text
}

export async function publicRules(name: string, signal: AbortSignal) {
  const doc = parseDocument(await read(template, signal))
  const provider = doc.getIn(['rule-providers', name])
  if (!isMap(provider)) throw Error()
  const inline = provider.get('payload')
  if (isSeq(inline))
    return {
      url: template,
      lines: inline.items.flatMap((item) => (isScalar(item) ? [String(item.value)] : [])),
    }
  const src = provider.get('url')
  if (typeof src !== 'string') throw Error()
  const url = readableSource(src)
  const body = await read(url, signal)
  const lines = body.split(/\r?\n/).flatMap((line) => {
    const item = url.endsWith('.lst') ? line.trim() : line.match(/^\s*-\s+(.+)$/)?.[1]?.trim()
    return item && !item.startsWith('#') ? [item.replace(/^['"]|['"]$/g, '')] : []
  })
  if (!lines.length) throw Error()
  return { url, lines }
}
